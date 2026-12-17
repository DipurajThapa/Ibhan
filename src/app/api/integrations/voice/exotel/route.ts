import { createHash, timingSafeEqual } from "node:crypto";
import { redactSensitiveText } from "@/lib/ai/ibhanTools";
import { isValidPhone, normalizePhone, phoneTail10, sqlPhoneTail10 } from "@/lib/api/validation";
import { captureAndAutomateLead } from "@/lib/crm/workflowEngine";
import { getDb, inTransaction } from "@/lib/db/client";
import { enqueueCrmSync } from "@/lib/integrations/crmOutbox";
import { recordSecurityEvent } from "@/lib/security/auditLog";
import { NextResponse } from "next/server";

function verifyExotelSecret(request: Request): boolean {
  const expected = process.env.EXOTEL_WEBHOOK_SECRET?.trim();
  const provided = request.headers.get("x-exotel-secret")?.trim();
  if (!expected || !provided) return false;
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(provided, "utf8");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

interface ExotelCallPayload {
  CallSid?: string;
  From?: string;
  To?: string;
  Direction?: string;
  Status?: string;
  Duration?: number | string;
  CallerName?: string;
  Locality?: string;
  TranscriptSummary?: string;
  Intent?: string;
}

export async function POST(request: Request) {
  if (!verifyExotelSecret(request)) {
    recordSecurityEvent({
      eventType: "webhook_signature_invalid",
      actor: "exotel:voice",
      target: "/api/integrations/voice/exotel",
      details: "Rejected invalid X-Exotel-Secret header",
    });
    return NextResponse.json({ ok: false, error: "Unauthorized." }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as ExotelCallPayload | null;
  if (!body?.CallSid || !body?.From) {
    return NextResponse.json({ ok: false, error: "Missing CallSid or From." }, { status: 400 });
  }

  const callSid = String(body.CallSid).trim();
  const fromPhone = normalizePhone(String(body.From));
  if (!isValidPhone(fromPhone)) {
    return NextResponse.json({ ok: false, error: "Invalid caller phone number." }, { status: 400 });
  }

  const toPhone = String(body.To || "").trim();
  const direction = String(body.Direction || "Incoming").trim();
  const status = String(body.Status || "Completed").trim();
  const durationSec = Math.max(0, Number(body.Duration || 0));
  const safeSummary = redactSensitiveText(
    String(body.TranscriptSummary || `${direction} call (${status}, ${durationSec}s)`).trim()
  ).slice(0, 2000);
  const nowIso = new Date().toISOString();
  const eventId = `exotel:${callSid}`;
  const tail = phoneTail10(fromPhone);

  // Single transaction ensures inbound_webhook_events only commits if lead + outbox succeed
  const outcome = inTransaction(() => {
    const db = getDb();
    const ins = db
      .prepare(
        `INSERT OR IGNORE INTO inbound_webhook_events (source, event_id, event_type, payload_hash, status, created_at)
         VALUES ('exotel', ?, 'call_log', ?, 'processed', ?)`
      )
      .run(eventId, createHash("sha256").update(safeSummary).digest("hex"), nowIso);

    if (!ins.changes) {
      return { deduplicated: true as const, leadRef: null };
    }

    let lead =
      tail && tail.length >= 10
        ? (db
            .prepare(
              `SELECT id, reference_id FROM crm_leads
               WHERE ${sqlPhoneTail10("phone")} = ?
               ORDER BY id DESC LIMIT 1`
            )
            .get(tail) as { id?: number; reference_id?: string } | undefined)
        : undefined;

    if (!lead?.id) {
      const captured = captureAndAutomateLead({
        leadType: body.Intent === "rental" ? "rental_enquiry" : "quick_callback",
        sourcePage: "ai_voice_exotel",
        fullName: redactSensitiveText(String(body.CallerName || "Phone Caller")).trim(),
        phone: fromPhone,
        locality: String(body.Locality || "Joka Residential Areas").trim(),
        notes: safeSummary,
        metadata: { callSid, direction, status, durationSec: String(durationSec) },
      });
      lead = db
        .prepare("SELECT id, reference_id FROM crm_leads WHERE reference_id = ? LIMIT 1")
        .get(captured.referenceId) as { id?: number; reference_id?: string } | undefined;
    }

    if (lead?.id) {
      db.prepare(
        `INSERT INTO crm_lead_activities (lead_id, actor, activity_type, summary, details_json, created_at)
         VALUES (?, 'exotel:voice', 'voice_call_logged', ?, ?, ?)`
      ).run(
        lead.id,
        `${direction} voice call (${status}, ${durationSec}s) — ${safeSummary.slice(0, 140)}`,
        JSON.stringify({ callSid, status, durationSec }),
        nowIso
      );
    }

    enqueueCrmSync({
      idempotencyKey: `call-log:${callSid}`,
      entityType: "crm_call_log",
      entityRef: lead?.reference_id || callSid,
      operation: "create",
      payload: {
        callSid,
        from: fromPhone,
        to: toPhone,
        direction,
        status,
        durationSec,
        summary: safeSummary,
        leadRef: lead?.reference_id || "",
      },
    });

    return { deduplicated: false as const, leadRef: lead?.reference_id || null };
  });

  if (outcome.deduplicated) {
    return NextResponse.json({ ok: true, deduplicated: true });
  }

  return NextResponse.json({
    ok: true,
    callSid,
    leadRef: outcome.leadRef,
    summaryRedacted: safeSummary,
  });
}
