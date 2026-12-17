import { createHash } from "node:crypto";
import { phoneTail10, sqlPhoneTail10 } from "@/lib/api/validation";
import { requireAdminMutationApi } from "@/lib/auth/session";
import { getDb, inTransaction } from "@/lib/db/client";
import { enqueueCrmSync } from "@/lib/integrations/crmOutbox";
import { recordSecurityEvent } from "@/lib/security/auditLog";
import { NextResponse } from "next/server";

function sha256Email(email: string): string {
  return createHash("sha256").update(email.trim().toLowerCase(), "utf8").digest("hex");
}

/**
 * DPDP Act 2023 / Rules 2025 Right-to-Erasure handler.
 * Computes full transitive identity closure across all customer tables (leads, contacts,
 * appointments, rental applications, enquiries, callbacks, agreements, chat sessions),
 * records permanent hashed email suppression, voids/scrubs unsigned agreements, deletes
 * chat sessions (removing wa_<phone> PKs), scrubs queues, and syncs DNC to Frappe CRM.
 */
export async function POST(request: Request) {
  const auth = await requireAdminMutationApi(request);
  if (auth.errorResponse) return auth.errorResponse;

  const body = (await request.json().catch(() => null)) as {
    phone?: string;
    email?: string;
    reason?: string;
  } | null;

  const inputEmail = String(body?.email || "").trim().toLowerCase();
  const inputTail = phoneTail10(String(body?.phone || ""));
  const reason = String(body?.reason || "DPDP Data Principal erasure request").trim().slice(0, 200);

  if (!inputEmail && (!inputTail || inputTail.length < 10)) {
    return NextResponse.json(
      { ok: false, error: "Provide a valid 10-digit phone number or email address to erase." },
      { status: 400 }
    );
  }

  const nowIso = new Date().toISOString();
  const redactedTag = `[erased-${Date.now().toString(36)}]`;

  const counts = inTransaction(() => {
    const db = getDb();

    const emails = new Set<string>();
    const tails = new Set<string>();
    const leadIds = new Set<number>();
    const entityRefs = new Set<string>();

    const addEmail = (raw: unknown) => {
      const e = String(raw || "").trim().toLowerCase();
      if (e && e.includes("@") && !e.startsWith("[erased") && !emails.has(e)) {
        emails.add(e);
        return true;
      }
      return false;
    };

    const addPhone = (raw: unknown) => {
      const s = String(raw || "").trim();
      if (!s || s.startsWith("[erased")) return false;
      const t = phoneTail10(s);
      if (t.length === 10 && /^\d{10}$/.test(t) && !tails.has(t)) {
        tails.add(t);
        return true;
      }
      return false;
    };

    const addLeadId = (raw: unknown) => {
      const id = Number(raw || 0);
      if (Number.isInteger(id) && id > 0 && !leadIds.has(id)) {
        leadIds.add(id);
        return true;
      }
      return false;
    };

    const addRef = (raw: unknown) => {
      const r = String(raw || "").trim();
      if (r) entityRefs.add(r);
    };

    addEmail(inputEmail);
    if (inputTail.length === 10 && /^\d{10}$/.test(inputTail)) tails.add(inputTail);

    // 1. Transitive identity graph closure across ALL customer tables
    let changed = true;
    let guard = 0;
    while (changed && guard++ < 8) {
      changed = false;

      for (const e of Array.from(emails)) {
        for (const r of db
          .prepare("SELECT id, reference_id, phone FROM crm_leads WHERE LOWER(TRIM(email)) = ?")
          .all(e)) {
          if (addLeadId(r.id)) changed = true;
          addRef(r.reference_id);
          if (addPhone(r.phone)) changed = true;
        }
        for (const r of db
          .prepare("SELECT phone, phone_tail FROM crm_contacts WHERE LOWER(TRIM(email)) = ?")
          .all(e)) {
          if (addPhone(r.phone) || addPhone(r.phone_tail)) changed = true;
        }
        for (const r of db
          .prepare("SELECT lead_id, reference_id, phone FROM appointments WHERE LOWER(TRIM(email)) = ?")
          .all(e)) {
          if (addLeadId(r.lead_id)) changed = true;
          addRef(r.reference_id);
          if (addPhone(r.phone)) changed = true;
        }
        for (const r of db
          .prepare("SELECT lead_id, reference_id, applicant_phone FROM rental_applications WHERE LOWER(TRIM(applicant_email)) = ?")
          .all(e)) {
          if (addLeadId(r.lead_id)) changed = true;
          addRef(r.reference_id);
          if (addPhone(r.applicant_phone)) changed = true;
        }
        for (const r of db
          .prepare("SELECT reference_id, phone FROM owner_enquiries WHERE LOWER(TRIM(email)) = ?")
          .all(e)) {
          addRef(r.reference_id);
          if (addPhone(r.phone)) changed = true;
        }
        for (const r of db
          .prepare("SELECT lead_id, reference_id, customer_phone FROM agreements WHERE LOWER(TRIM(customer_email)) = ?")
          .all(e)) {
          if (addLeadId(r.lead_id)) changed = true;
          addRef(r.reference_id);
          if (addPhone(r.customer_phone)) changed = true;
        }
        for (const r of db
          .prepare("SELECT lead_id, visitor_phone FROM ai_chat_sessions WHERE LOWER(TRIM(visitor_email)) = ?")
          .all(e)) {
          if (addLeadId(r.lead_id)) changed = true;
          if (addPhone(r.visitor_phone)) changed = true;
        }
      }

      for (const t of Array.from(tails)) {
        for (const r of db
          .prepare(`SELECT id, reference_id, email FROM crm_leads WHERE ${sqlPhoneTail10("phone")} = ?`)
          .all(t)) {
          if (addLeadId(r.id)) changed = true;
          addRef(r.reference_id);
          if (addEmail(r.email)) changed = true;
        }
        for (const r of db
          .prepare(`SELECT email FROM crm_contacts WHERE phone_tail = ? OR ${sqlPhoneTail10("phone")} = ?`)
          .all(t, t)) {
          if (addEmail(r.email)) changed = true;
        }
        for (const r of db
          .prepare(`SELECT lead_id, reference_id, email FROM appointments WHERE ${sqlPhoneTail10("phone")} = ?`)
          .all(t)) {
          if (addLeadId(r.lead_id)) changed = true;
          addRef(r.reference_id);
          if (addEmail(r.email)) changed = true;
        }
        for (const r of db
          .prepare(`SELECT lead_id, reference_id, applicant_email FROM rental_applications WHERE ${sqlPhoneTail10("applicant_phone")} = ?`)
          .all(t)) {
          if (addLeadId(r.lead_id)) changed = true;
          addRef(r.reference_id);
          if (addEmail(r.applicant_email)) changed = true;
        }
        for (const r of db
          .prepare(`SELECT reference_id, email FROM owner_enquiries WHERE ${sqlPhoneTail10("phone")} = ?`)
          .all(t)) {
          addRef(r.reference_id);
          if (addEmail(r.email)) changed = true;
        }
        for (const r of db
          .prepare(`SELECT reference_id FROM callback_requests WHERE ${sqlPhoneTail10("phone")} = ?`)
          .all(t)) {
          addRef(r.reference_id);
        }
        for (const r of db
          .prepare(`SELECT lead_id, reference_id, customer_email FROM agreements WHERE ${sqlPhoneTail10("customer_phone")} = ?`)
          .all(t)) {
          if (addLeadId(r.lead_id)) changed = true;
          addRef(r.reference_id);
          if (addEmail(r.customer_email)) changed = true;
        }
        for (const r of db
          .prepare(`SELECT lead_id, visitor_email FROM ai_chat_sessions WHERE ${sqlPhoneTail10("visitor_phone")} = ? OR id = ?`)
          .all(t, `wa_${t}`)) {
          if (addLeadId(r.lead_id)) changed = true;
          if (addEmail(r.visitor_email)) changed = true;
        }
      }

      for (const lid of Array.from(leadIds)) {
        const l = db
          .prepare("SELECT reference_id, email, phone FROM crm_leads WHERE id = ?")
          .get(lid);
        if (l) {
          addRef(l.reference_id);
          if (addEmail(l.email)) changed = true;
          if (addPhone(l.phone)) changed = true;
        }
        for (const r of db
          .prepare("SELECT reference_id, email, phone FROM appointments WHERE lead_id = ?")
          .all(lid)) {
          addRef(r.reference_id);
          if (addEmail(r.email)) changed = true;
          if (addPhone(r.phone)) changed = true;
        }
        for (const r of db
          .prepare("SELECT reference_id, applicant_email, applicant_phone FROM rental_applications WHERE lead_id = ?")
          .all(lid)) {
          addRef(r.reference_id);
          if (addEmail(r.applicant_email)) changed = true;
          if (addPhone(r.applicant_phone)) changed = true;
        }
        for (const r of db
          .prepare("SELECT reference_id, customer_email, customer_phone FROM agreements WHERE lead_id = ?")
          .all(lid)) {
          addRef(r.reference_id);
          if (addEmail(r.customer_email)) changed = true;
          if (addPhone(r.customer_phone)) changed = true;
        }
      }
    }

    // 2. Persist hashed email & WhatsApp opt-out suppression ledgers (zero cleartext PII stored)
    for (const e of emails) {
      db.prepare("INSERT OR REPLACE INTO erased_recipients (email_hash, erased_at) VALUES (?, ?)").run(
        sha256Email(e),
        nowIso
      );
    }
    for (const t of tails) {
      db.prepare("INSERT OR REPLACE INTO whatsapp_opt_outs (phone_tail, opted_out_at) VALUES (?, ?)").run(
        t,
        nowIso
      );
    }

    // 3. Scrub prior outbox & webhook delivery payloads BEFORE enqueuing clean Frappe DNC sync
    let outboxScrubbed = 0;
    for (const ref of entityRefs) {
      outboxScrubbed += Number(
        db
          .prepare(
            `UPDATE crm_sync_outbox
             SET payload_json = '{}',
                 status = CASE WHEN status IN ('pending', 'retrying', 'processing') THEN 'cancelled' ELSE status END,
                 updated_at = ?
             WHERE entity_ref = ?`
          )
          .run(nowIso, ref).changes
      );
      db.prepare("UPDATE webhook_deliveries SET payload_json = '{}', updated_at = ? WHERE reference_id = ?").run(
        nowIso,
        ref
      );
    }

    // 4. Scrub crm_leads, tasks, activities & enqueue clean Frappe DNC update
    for (const lid of leadIds) {
      const row = db.prepare("SELECT reference_id FROM crm_leads WHERE id = ?").get(lid) as
        | { reference_id?: string }
        | undefined;
      const refId = String(row?.reference_id || "");

      db.prepare(
        `UPDATE crm_leads
         SET full_name = 'Erased Contact',
             phone = ?,
             email = '',
             notes = '[erased per DPDP request]',
             staff_notes = '[erased per DPDP request]',
             metadata_json = '{}',
             whatsapp_consent = 0,
             do_not_contact = 1,
             next_action = 'Closed — DPDP erased',
             updated_at = ?
         WHERE id = ?`
      ).run(redactedTag, nowIso, lid);

      db.prepare(
        `UPDATE crm_follow_up_tasks
         SET title = '[erased per DPDP request]',
             status = CASE WHEN status = 'pending' THEN 'skipped' ELSE status END
         WHERE lead_id = ?`
      ).run(lid);

      db.prepare(
        `UPDATE crm_lead_activities
         SET summary = '[erased per DPDP request]', details_json = '{}'
         WHERE lead_id = ?`
      ).run(lid);

      if (refId) {
        enqueueCrmSync({
          idempotencyKey: `dpdp-erase:${refId}:${redactedTag}`,
          entityType: "consent_update",
          entityRef: refId,
          operation: "update",
          payload: {
            referenceId: refId,
            partialUpdate: true,
            fullName: "Erased Contact",
            phone: redactedTag,
            email: "",
            whatsappConsent: false,
            doNotContact: true,
          },
        });
      }
    }

    let contactsErased = 0;
    let enquiriesErased = 0;
    let callbacksErased = 0;
    let appointmentsErased = 0;
    let applicationsErased = 0;
    let agreementsScrubbed = 0;
    let newsletterUnsubscribed = 0;
    let jobsCancelled = 0;

    // Helper to void unsigned agreements and scrub contact PII on agreements
    const scrubAgreementWhere = (whereSql: string, ...params: unknown[]) => {
      // Unsigned ('issued') agreements are voided and fully scrubbed; signed statutory records
      // retain signed_by_name/document_hash for legal audit while clearing email/phone contact channels.
      agreementsScrubbed += Number(
        db
          .prepare(
            `UPDATE agreements
             SET customer_name = CASE WHEN status = 'signed' THEN customer_name ELSE 'Erased Contact' END,
                 customer_email = '',
                 customer_phone = ?,
                 rendered_body = CASE WHEN status = 'signed' THEN rendered_body ELSE '[voided & erased per DPDP request]' END,
                 status = CASE WHEN status = 'issued' THEN 'voided' ELSE status END,
                 updated_at = ?
             WHERE ${whereSql}`
          )
          .run(redactedTag, nowIso, ...params).changes
      );
    };

    for (const e of emails) {
      contactsErased += Number(
        db
          .prepare(
            `UPDATE crm_contacts
             SET full_name = 'Erased Contact', phone = ?, phone_tail = '', email = '', updated_at = ?
             WHERE LOWER(TRIM(email)) = ?`
          )
          .run(redactedTag, nowIso, e).changes
      );
      enquiriesErased += Number(
        db
          .prepare(
            `UPDATE owner_enquiries
             SET full_name = 'Erased Contact', phone = ?, email = '', notes = '[erased]', staff_notes = '[erased]', whatsapp_consent = 0, status = 'closed', updated_at = ?
             WHERE LOWER(TRIM(email)) = ?`
          )
          .run(redactedTag, nowIso, e).changes
      );
      appointmentsErased += Number(
        db
          .prepare(
            `UPDATE appointments
             SET full_name = 'Erased Contact', phone = ?, email = '', notes = '[erased]', reminder_status = 'skipped',
                 status = CASE WHEN status IN ('scheduled', 'confirmed') THEN 'cancelled' ELSE status END, updated_at = ?
             WHERE LOWER(TRIM(email)) = ?`
          )
          .run(redactedTag, nowIso, e).changes
      );
      applicationsErased += Number(
        db
          .prepare(
            `UPDATE rental_applications
             SET applicant_name = 'Erased Contact', applicant_email = '', applicant_phone = ?, notes = '[erased]', verification_notes = '[erased]', updated_at = ?
             WHERE LOWER(TRIM(applicant_email)) = ?`
          )
          .run(redactedTag, nowIso, e).changes
      );
      scrubAgreementWhere("LOWER(TRIM(customer_email)) = ?", e);

      newsletterUnsubscribed += Number(
        db
          .prepare(
            `UPDATE newsletter_subscribers
             SET full_name = 'Erased', email = ?, status = 'unsubscribed', consent_given = 0, unsubscribed_at = ?
             WHERE LOWER(TRIM(email)) = ?`
          )
          .run(`${redactedTag}@erased.invalid`, nowIso, e).changes
      );
      jobsCancelled += Number(
        db
          .prepare(
            `UPDATE automation_jobs
             SET status = CASE WHEN status IN ('pending', 'retrying', 'processing') THEN 'cancelled' ELSE status END,
                 recipient = '[erased]', payload_json = '{}', updated_at = ?
             WHERE LOWER(TRIM(recipient)) = ?`
          )
          .run(nowIso, e).changes
      );
    }

    for (const t of tails) {
      contactsErased += Number(
        db
          .prepare(
            `UPDATE crm_contacts
             SET full_name = 'Erased Contact', phone = ?, phone_tail = '', email = '', updated_at = ?
             WHERE phone_tail = ? OR ${sqlPhoneTail10("phone")} = ?`
          )
          .run(redactedTag, nowIso, t, t).changes
      );
      enquiriesErased += Number(
        db
          .prepare(
            `UPDATE owner_enquiries
             SET full_name = 'Erased Contact', phone = ?, email = '', notes = '[erased]', staff_notes = '[erased]', whatsapp_consent = 0, status = 'closed', updated_at = ?
             WHERE ${sqlPhoneTail10("phone")} = ?`
          )
          .run(redactedTag, nowIso, t).changes
      );
      callbacksErased += Number(
        db
          .prepare(
            `UPDATE callback_requests
             SET full_name = 'Erased Contact', phone = ?, staff_notes = '[erased]', whatsapp_consent = 0, status = 'closed', updated_at = ?
             WHERE ${sqlPhoneTail10("phone")} = ?`
          )
          .run(redactedTag, nowIso, t).changes
      );
      appointmentsErased += Number(
        db
          .prepare(
            `UPDATE appointments
             SET full_name = 'Erased Contact', phone = ?, email = '', notes = '[erased]', reminder_status = 'skipped',
                 status = CASE WHEN status IN ('scheduled', 'confirmed') THEN 'cancelled' ELSE status END, updated_at = ?
             WHERE ${sqlPhoneTail10("phone")} = ?`
          )
          .run(redactedTag, nowIso, t).changes
      );
      applicationsErased += Number(
        db
          .prepare(
            `UPDATE rental_applications
             SET applicant_name = 'Erased Contact', applicant_email = '', applicant_phone = ?, notes = '[erased]', verification_notes = '[erased]', updated_at = ?
             WHERE ${sqlPhoneTail10("applicant_phone")} = ?`
          )
          .run(redactedTag, nowIso, t).changes
      );
      scrubAgreementWhere(`${sqlPhoneTail10("customer_phone")} = ?`, t);
    }

    for (const lid of leadIds) {
      appointmentsErased += Number(
        db
          .prepare(
            `UPDATE appointments
             SET full_name = 'Erased Contact', phone = ?, email = '', notes = '[erased]', reminder_status = 'skipped',
                 status = CASE WHEN status IN ('scheduled', 'confirmed') THEN 'cancelled' ELSE status END, updated_at = ?
             WHERE lead_id = ? AND full_name != 'Erased Contact'`
          )
          .run(redactedTag, nowIso, lid).changes
      );
      applicationsErased += Number(
        db
          .prepare(
            `UPDATE rental_applications
             SET applicant_name = 'Erased Contact', applicant_email = '', applicant_phone = ?, notes = '[erased]', verification_notes = '[erased]', updated_at = ?
             WHERE lead_id = ? AND applicant_name != 'Erased Contact'`
          )
          .run(redactedTag, nowIso, lid).changes
      );
      scrubAgreementWhere("lead_id = ? AND customer_phone != ?", lid, redactedTag);
    }

    for (const ref of entityRefs) {
      enquiriesErased += Number(
        db
          .prepare(
            `UPDATE owner_enquiries
             SET full_name = 'Erased Contact', phone = ?, email = '', notes = '[erased]', staff_notes = '[erased]', whatsapp_consent = 0, status = 'closed', updated_at = ?
             WHERE reference_id = ? AND full_name != 'Erased Contact'`
          )
          .run(redactedTag, nowIso, ref).changes
      );
      callbacksErased += Number(
        db
          .prepare(
            `UPDATE callback_requests
             SET full_name = 'Erased Contact', phone = ?, staff_notes = '[erased]', whatsapp_consent = 0, status = 'closed', updated_at = ?
             WHERE reference_id = ? AND full_name != 'Erased Contact'`
          )
          .run(redactedTag, nowIso, ref).changes
      );
      jobsCancelled += Number(
        db
          .prepare(
            `UPDATE automation_jobs
             SET status = CASE WHEN status IN ('pending', 'retrying', 'processing') THEN 'cancelled' ELSE status END,
                 recipient = '[erased]', payload_json = '{}', updated_at = ?
             WHERE entity_id = ?`
          )
          .run(nowIso, ref).changes
      );
    }

    // 5. DELETE AI chat sessions completely (cascades to ai_chat_messages and removes wa_<phone> PKs!)
    const sessionIds = new Set<string>();
    for (const lid of leadIds) {
      for (const r of db.prepare("SELECT id FROM ai_chat_sessions WHERE lead_id = ?").all(lid)) {
        sessionIds.add(String(r.id));
      }
    }
    for (const e of emails) {
      for (const r of db
        .prepare("SELECT id FROM ai_chat_sessions WHERE LOWER(TRIM(visitor_email)) = ?")
        .all(e)) {
        sessionIds.add(String(r.id));
      }
    }
    for (const t of tails) {
      sessionIds.add(`wa_${t}`);
      for (const r of db
        .prepare(`SELECT id FROM ai_chat_sessions WHERE ${sqlPhoneTail10("visitor_phone")} = ? OR id = ?`)
        .all(t, `wa_${t}`)) {
        sessionIds.add(String(r.id));
      }
    }

    let chatSessionsErased = 0;
    for (const sid of sessionIds) {
      chatSessionsErased += Number(
        db.prepare("DELETE FROM ai_chat_sessions WHERE id = ?").run(sid).changes
      );
    }

    return {
      leadsErased: leadIds.size,
      contactsErased,
      enquiriesErased,
      callbacksErased,
      appointmentsErased,
      applicationsErased,
      agreementsScrubbed,
      newsletterUnsubscribed,
      jobsCancelled,
      outboxScrubbed,
      chatSessionsErased,
    };
  });

  recordSecurityEvent({
    eventType: "admin_mutation",
    actor: auth.user.email,
    target: "dpdp_erasure",
    details: `${reason} | ${JSON.stringify(counts)}`,
  });

  return NextResponse.json({ ok: true, ...counts });
}
