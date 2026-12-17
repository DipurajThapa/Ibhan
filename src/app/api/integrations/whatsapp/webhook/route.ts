import { createHash, timingSafeEqual } from "node:crypto";
import { handleChatTurn } from "@/lib/ai/chatAgent";
import { phoneTail10, sqlPhoneTail10 } from "@/lib/api/validation";
import { getDb, inTransaction } from "@/lib/db/client";
import { enqueueCrmSync } from "@/lib/integrations/crmOutbox";
import {
  sendWhatsAppTextReply,
  verifyMetaWhatsAppSignature,
} from "@/lib/integrations/whatsappTemplates";
import { recordSecurityEvent } from "@/lib/security/auditLog";
import { NextResponse } from "next/server";

const OPT_OUT_REGEX =
  /^\s*(?:please\s+)?(stop|unsubscribe|opt\s*out|cancel\s*messages|do\s*not\s*contact)[\s.!?,]*$/i;
const OPT_IN_REGEX = /^\s*(start|unstop|subscribe)[\s.!?,]*$/i;

function constantTimeEquals(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

/** Meta Cloud API Webhook Verification Handshake */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const mode = searchParams.get("hub.mode");
  const token = searchParams.get("hub.verify_token") || "";
  const challenge = searchParams.get("hub.challenge");
  const expected = process.env.WHATSAPP_VERIFY_TOKEN?.trim() || "";

  if (mode === "subscribe" && expected && token && constantTimeEquals(token, expected) && challenge) {
    return new NextResponse(challenge, { status: 200 });
  }
  return NextResponse.json({ ok: false, error: "Verification failed." }, { status: 403 });
}

interface MetaWebhookBody {
  entry?: Array<{
    changes?: Array<{
      value?: {
        contacts?: Array<{ profile?: { name?: string }; wa_id?: string }>;
        messages?: Array<{
          id?: string;
          from?: string;
          type?: string;
          text?: { body?: string };
        }>;
      };
    }>;
  }>;
}

export async function POST(request: Request) {
  const rawBody = await request.text();
  const sig = request.headers.get("x-hub-signature-256");

  if (!verifyMetaWhatsAppSignature(rawBody, sig)) {
    recordSecurityEvent({
      eventType: "webhook_signature_invalid",
      actor: "meta:whatsapp",
      target: "/api/integrations/whatsapp/webhook",
      details: "Rejected invalid Meta X-Hub-Signature-256",
    });
    return NextResponse.json({ ok: false, error: "Invalid signature." }, { status: 401 });
  }

  let body: MetaWebhookBody;
  try {
    body = JSON.parse(rawBody) as MetaWebhookBody;
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON." }, { status: 400 });
  }

  const results: Array<{ messageId: string; status: string }> = [];

  for (const entry of body.entry || []) {
    for (const change of entry.changes || []) {
      const value = change.value;
      const contactName = value?.contacts?.[0]?.profile?.name || "WhatsApp User";

      for (const msg of value?.messages || []) {
        const msgId = String(msg.id || "").trim();
        const from = String(msg.from || "").trim();
        const text = String(msg.text?.body || "").trim();
        if (!msgId || !from || msg.type !== "text" || !text) continue;

        const eventId = `wa:${msgId}`;
        const nowIso = new Date().toISOString();
        const tail = phoneTail10(from);

        // Deduplicate message delivery
        const isNew = inTransaction(() => {
          const db = getDb();
          const ins = db
            .prepare(
              `INSERT OR IGNORE INTO inbound_webhook_events (source, event_id, event_type, payload_hash, status, created_at)
               VALUES ('whatsapp', ?, 'message', ?, 'processed', ?)`
            )
            .run(eventId, createHash("sha256").update(text).digest("hex"), nowIso);
          return Number(ins.changes) > 0;
        });

        if (!isNew) {
          results.push({ messageId: msgId, status: "deduplicated" });
          continue;
        }

        // Instant DPDP consent withdrawal on STOP / UNSUBSCRIBE (including trailing punctuation)
        if (OPT_OUT_REGEX.test(text)) {
          inTransaction(() => {
            const db = getDb();
            if (tail && tail.length >= 10) {
              db.prepare(
                "INSERT OR REPLACE INTO whatsapp_opt_outs (phone_tail, opted_out_at) VALUES (?, ?)"
              ).run(tail, nowIso);

              db.prepare(
                `UPDATE owner_enquiries SET whatsapp_consent = 0, updated_at = ? WHERE ${sqlPhoneTail10("phone")} = ?`
              ).run(nowIso, tail);

              db.prepare(
                `UPDATE callback_requests SET whatsapp_consent = 0, updated_at = ? WHERE ${sqlPhoneTail10("phone")} = ?`
              ).run(nowIso, tail);

              const matchingLeads = db
                .prepare(
                  `SELECT id, reference_id, email
                   FROM crm_leads
                   WHERE ${sqlPhoneTail10("phone")} = ?`
                )
                .all(tail) as Array<{
                id: number;
                reference_id: string;
                email: string;
              }>;

              for (const lead of matchingLeads) {
                db.prepare(
                  `UPDATE crm_leads
                   SET whatsapp_consent = 0, do_not_contact = 1, updated_at = ?
                   WHERE id = ?`
                ).run(nowIso, lead.id);

                db.prepare(
                  `UPDATE automation_jobs
                   SET status = 'cancelled', updated_at = ?
                   WHERE (entity_id = ? OR (? != '' AND LOWER(TRIM(recipient)) = LOWER(TRIM(?))))
                     AND status IN ('pending', 'retrying')`
                ).run(nowIso, lead.reference_id, lead.email, lead.email);

                enqueueCrmSync({
                  idempotencyKey: `wa-optout:${lead.reference_id}:${msgId}`,
                  entityType: "consent_update",
                  entityRef: lead.reference_id,
                  operation: "update",
                  payload: {
                    referenceId: lead.reference_id,
                    partialUpdate: true,
                    whatsappConsent: false,
                    doNotContact: true,
                  },
                });
              }
            }
          });

          results.push({ messageId: msgId, status: "opted_out" });
          continue;
        }

        // Explicit re-opt-in via START / UNSTOP
        if (OPT_IN_REGEX.test(text) && tail && tail.length >= 10) {
          inTransaction(() => {
            const db = getDb();
            db.prepare("DELETE FROM whatsapp_opt_outs WHERE phone_tail = ?").run(tail);
            db.prepare(
              `UPDATE crm_leads
               SET whatsapp_consent = 1, do_not_contact = 0, updated_at = ?
               WHERE ${sqlPhoneTail10("phone")} = ?`
            ).run(nowIso, tail);
          });
        }

        const db = getDb();
        // Check global WhatsApp opt-out ledger AND any do_not_contact flag across ALL matching leads
        const globalOptOut =
          tail && tail.length >= 10
            ? db
                .prepare("SELECT 1 FROM whatsapp_opt_outs WHERE phone_tail = ? LIMIT 1")
                .get(tail)
            : undefined;

        const leadAgg =
          tail && tail.length >= 10
            ? (db
                .prepare(
                  `SELECT MAX(do_not_contact) AS any_dnc, MAX(ai_paused_until) AS latest_pause
                   FROM crm_leads
                   WHERE ${sqlPhoneTail10("phone")} = ?`
                )
                .get(tail) as { any_dnc?: number | null; latest_pause?: string | null } | undefined)
            : undefined;

        const waSessionId = `wa_${tail || from.replace(/\D/g, "").slice(-10)}`;
        const sessionRow = db
          .prepare("SELECT ai_paused_until FROM ai_chat_sessions WHERE id = ? LIMIT 1")
          .get(waSessionId) as { ai_paused_until?: string } | undefined;

        if (globalOptOut || Number(leadAgg?.any_dnc || 0) === 1) {
          results.push({ messageId: msgId, status: "blocked_do_not_contact" });
          continue;
        }

        if (
          (leadAgg?.latest_pause && Date.parse(leadAgg.latest_pause) > Date.now()) ||
          (sessionRow?.ai_paused_until && Date.parse(sessionRow.ai_paused_until) > Date.now())
        ) {
          results.push({ messageId: msgId, status: "human_takeover_active" });
          continue;
        }

        const turn = await handleChatTurn({
          sessionId: waSessionId,
          channel: "whatsapp",
          message: text,
          visitorPhone: from,
          visitorName: contactName,
        });

        if (turn.mode === "human_paused") {
          results.push({ messageId: msgId, status: "human_takeover_active" });
          continue;
        }

        const sendResult = await sendWhatsAppTextReply({
          toPhone: from,
          text: turn.reply,
          consentVerified: true,
          doNotContact: false,
        });

        results.push({
          messageId: msgId,
          status:
            sendResult.mode === "blocked_no_consent"
              ? "blocked_no_consent"
              : `replied:${turn.mode}`,
        });
      }
    }
  }

  return NextResponse.json({ ok: true, processed: results.length, results });
}
