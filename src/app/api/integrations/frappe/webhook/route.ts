import { createHash } from "node:crypto";
import { phoneTail10, sqlPhoneTail10 } from "@/lib/api/validation";
import { syncFormsFromLead } from "@/lib/crm/statusSync";
import { LEAD_STAGES, type LeadStage } from "@/lib/crm/types";
import { getDb, inTransaction } from "@/lib/db/client";
import { getFrappeConfig, verifyFrappeWebhookSignature } from "@/lib/integrations/frappeClient";
import { recordSecurityEvent } from "@/lib/security/auditLog";
import { NextResponse } from "next/server";

const ALLOWED_FRAPPE_STAGE_MAP: Record<string, LeadStage> = {
  new: "new",
  "new lead": "new",
  open: "new",
  contacted: "contacted",
  replied: "contacted",
  qualified: "qualified",
  "inspection scheduled": "inspection_scheduled",
  "visit scheduled": "inspection_scheduled",
  "proposal sent": "proposal_sent",
  "proposal/quotation": "proposal_sent",
  lost: "lost",
  junk: "lost",
  "closed / lost": "lost",
};

interface FrappeWebhookPayload {
  doctype?: string;
  name?: string;
  modified?: string;
  modified_by?: string;
  custom_ibhan_ref_id?: string;
  status?: string;
  lead_owner?: string;
  deal_owner?: string;
  lost_reason?: string;
  custom_do_not_contact?: number | boolean;
  custom_whatsapp_consent?: number | boolean;
  custom_ai_paused_until?: string;
}

export async function POST(request: Request) {
  const rawBody = await request.text();
  const signature = request.headers.get("x-frappe-webhook-signature");

  if (!verifyFrappeWebhookSignature(rawBody, signature)) {
    recordSecurityEvent({
      eventType: "webhook_signature_invalid",
      actor: "frappe:webhook",
      target: "/api/integrations/frappe/webhook",
      details: "Rejected unsigned or invalid Frappe webhook signature",
    });
    return NextResponse.json({ ok: false, error: "Invalid webhook signature." }, { status: 401 });
  }

  let payload: FrappeWebhookPayload;
  try {
    payload = JSON.parse(rawBody) as FrappeWebhookPayload;
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON body." }, { status: 400 });
  }

  // Loop prevention: ignore echoes written by Ibhan's own integration user
  const cfg = getFrappeConfig();
  if (
    payload.modified_by &&
    payload.modified_by.trim().toLowerCase() === cfg.syncUser.toLowerCase()
  ) {
    return NextResponse.json({ ok: true, ignored: true, reason: "sync_loop_prevented" });
  }

  const refId = String(payload.custom_ibhan_ref_id || "").trim();
  const doctype = String(payload.doctype || "CRM Lead").trim();
  const remoteName = String(payload.name || "").trim();
  const modified = String(payload.modified || "").trim();

  if (!refId || !remoteName) {
    return NextResponse.json({ ok: true, ignored: true, reason: "missing_reference_id" });
  }

  const eventId = `frappe:${doctype}:${remoteName}:${modified || createHash("sha256").update(rawBody).digest("hex").slice(0, 16)}`;
  const payloadHash = createHash("sha256").update(rawBody).digest("hex");
  const nowIso = new Date().toISOString();

  const outcome = inTransaction(() => {
    const db = getDb();

    // Replay deduplication
    const insertedEvent = db
      .prepare(
        `INSERT OR IGNORE INTO inbound_webhook_events (source, event_id, event_type, payload_hash, status, created_at)
         VALUES ('frappe', ?, ?, ?, 'processed', ?)`
      )
      .run(eventId.slice(0, 200), doctype.slice(0, 80), payloadHash, nowIso);

    if (!insertedEvent.changes) {
      return { deduplicated: true, updated: false };
    }

    const lead = db
      .prepare("SELECT id, stage, phone, email FROM crm_leads WHERE reference_id = ? LIMIT 1")
      .get(refId) as { id?: number; stage?: string; phone?: string; email?: string } | undefined;

    if (!lead?.id) {
      return { deduplicated: false, updated: false, notFound: true };
    }

    // Security boundary: Frappe CRM can NEVER mark a lead 'won' directly
    const normalizedStatus = String(payload.status || "").trim().toLowerCase();
    const mappedStage = ALLOWED_FRAPPE_STAGE_MAP[normalizedStatus];
    const nextStage: LeadStage =
      mappedStage && LEAD_STAGES.includes(mappedStage) && lead.stage !== "won"
        ? mappedStage
        : ((lead.stage || "new") as LeadStage);

    const owner = String(payload.lead_owner || payload.deal_owner || "").trim();
    const lostReason = String(payload.lost_reason || "").trim().slice(0, 120);
    const dnc = payload.custom_do_not_contact ? 1 : 0;
    const aiPausedUntil = String(payload.custom_ai_paused_until || "").trim().slice(0, 40);

    db.prepare(
      `UPDATE crm_leads
       SET stage = ?,
           next_action = CASE WHEN ? = 'lost' THEN 'Closed — no further action' ELSE next_action END,
           assigned_coordinator = CASE WHEN ? != '' THEN ? ELSE assigned_coordinator END,
           lost_reason = CASE WHEN ? != '' THEN ? ELSE lost_reason END,
           frappe_lead_id = CASE WHEN ? = 'CRM Lead' THEN ? ELSE frappe_lead_id END,
           frappe_deal_id = CASE WHEN ? = 'CRM Deal' THEN ? ELSE frappe_deal_id END,
           do_not_contact = CASE WHEN ? = 1 THEN 1 ELSE do_not_contact END,
           whatsapp_consent = CASE WHEN ? = 1 THEN 0 ELSE whatsapp_consent END,
           ai_paused_until = CASE WHEN ? != '' THEN ? ELSE ai_paused_until END,
           frappe_synced_at = ?,
           updated_at = ?
       WHERE id = ?`
    ).run(
      nextStage,
      nextStage,
      owner,
      owner,
      lostReason,
      lostReason,
      doctype,
      remoteName,
      doctype,
      remoteName,
      dnc,
      dnc,
      aiPausedUntil,
      aiPausedUntil,
      nowIso,
      nowIso,
      lead.id
    );

    // Keep legacy owner_enquiries / callback_requests synchronized
    if (nextStage !== lead.stage) {
      syncFormsFromLead(refId, { stage: nextStage }, nowIso);
    }

    // When Frappe marks a lead Lost, stop pending tasks & automated emails
    if (nextStage === "lost" && lead.stage !== "lost") {
      db.prepare(
        "UPDATE crm_follow_up_tasks SET status = 'skipped' WHERE lead_id = ? AND status = 'pending'"
      ).run(lead.id);

      db.prepare(
        `UPDATE automation_jobs
         SET status = 'cancelled', updated_at = ?
         WHERE entity_id = ? AND status IN ('pending', 'retrying')`
      ).run(nowIso, refId);
    }

    // Propagate Do-Not-Contact across all records for this phone/email
    if (dnc === 1) {
      const tail = phoneTail10(String(lead.phone || ""));
      const cleanEmail = String(lead.email || "").trim().toLowerCase();
      if (tail && tail.length >= 10 && !String(lead.phone).startsWith("[erased")) {
        db.prepare(
          "INSERT OR REPLACE INTO whatsapp_opt_outs (phone_tail, opted_out_at) VALUES (?, ?)"
        ).run(tail, nowIso);
        db.prepare(
          `UPDATE crm_leads SET do_not_contact = 1, whatsapp_consent = 0, updated_at = ?
           WHERE ${sqlPhoneTail10("phone")} = ?`
        ).run(nowIso, tail);
      }
      if (cleanEmail) {
        db.prepare(
          `UPDATE crm_leads SET do_not_contact = 1, whatsapp_consent = 0, updated_at = ?
           WHERE LOWER(TRIM(email)) = ?`
        ).run(nowIso, cleanEmail);
        db.prepare(
          `UPDATE automation_jobs SET status = 'cancelled', updated_at = ?
           WHERE LOWER(TRIM(recipient)) = ? AND status IN ('pending', 'retrying')`
        ).run(nowIso, cleanEmail);
      }
      db.prepare(
        `UPDATE automation_jobs SET status = 'cancelled', updated_at = ?
         WHERE entity_id = ? AND status IN ('pending', 'retrying')`
      ).run(nowIso, refId);
    }

    db.prepare(
      `INSERT INTO crm_lead_activities (lead_id, actor, activity_type, summary, details_json, created_at)
       VALUES (?, 'frappe:webhook', 'frappe_sync_received', ?, ?, ?)`
    ).run(
      lead.id,
      `Synced ${doctype} (${remoteName}) update from Frappe CRM -> stage: ${nextStage}`,
      JSON.stringify({ doctype, remoteName, nextStage, dnc }),
      nowIso
    );

    return { deduplicated: false, updated: true, nextStage };
  });

  return NextResponse.json({ ok: true, ...outcome });
}
