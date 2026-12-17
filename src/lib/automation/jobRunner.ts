import { createHash } from "node:crypto";
import { releaseUnusedHold } from "@/lib/repositories/listingAvailability";
import { SITE_CONFIG } from "@/config/site";
import { kolkataTodayStr } from "@/lib/api/validation";
import { getDb } from "@/lib/db/client";
import {
  buildAppointmentReminderEmail,
  sendTransactionalEmail,
} from "@/lib/notifications/email";
import { BUSINESS_RULES } from "@/lib/rules/businessRules";
import { recordSecurityEvent } from "@/lib/security/auditLog";

const MAX_ATTEMPTS = 3;

/** Configurable follow-up timing defaults (hours), sourced from centralized BUSINESS_RULES. */
export const FOLLOW_UP_DEFAULTS = {
  unattendedLeadReminderHours: BUSINESS_RULES.sla.unattendedLeadReminderHours,
  unattendedLeadEscalationHours: BUSINESS_RULES.sla.unattendedLeadEscalationHours,
  pendingApprovalReminderHours: BUSINESS_RULES.sla.pendingApprovalReminderHours,
  pendingAgreementReminderHours: BUSINESS_RULES.sla.pendingAgreementReminderHours,
  maxUnansweredFollowUps: BUSINESS_RULES.sla.maxUnansweredFollowUps,
} as const;

const FOLLOW_UP_EVENT_TYPES = new Set([
  "appointment_approaching",
  "agreement_pending_reminder",
  "lead_unattended_reminder",
  "lead_unattended_escalation",
  "undecided_follow_up",
]);

export interface AutomationJobRecord {
  id: number;
  idempotencyKey: string;
  eventType: string;
  entityId: string;
  channel: string;
  recipient: string;
  attempts: number;
  status: string;
  lastError: string;
  scheduledFor: string;
  createdAt: string;
  updatedAt: string;
}

export function enqueueAutomationJob(input: {
  idempotencyKey: string;
  eventType: string;
  entityId: string;
  channel?: "email" | "in_app";
  recipient: string;
  payload: Record<string, unknown>;
  scheduledFor?: string;
}): boolean {
  const db = getDb();
  const nowIso = new Date().toISOString();

  // Enforce stop condition & max-2 unanswered follow-up cap
  if (FOLLOW_UP_EVENT_TYPES.has(input.eventType)) {
    const priorCount = Number(
      db
        .prepare(
          `SELECT COUNT(*) AS total FROM automation_jobs
           WHERE entity_id = ?
             AND event_type IN ('appointment_approaching', 'agreement_pending_reminder', 'lead_unattended_reminder', 'lead_unattended_escalation', 'undecided_follow_up')
             AND status != 'cancelled'`
        )
        .get(input.entityId.slice(0, 80))?.total || 0
    );
    if (priorCount >= FOLLOW_UP_DEFAULTS.maxUnansweredFollowUps) {
      return false;
    }
  }

  const info = db
    .prepare(
      `INSERT OR IGNORE INTO automation_jobs (
         idempotency_key, event_type, entity_id, channel, recipient, payload_json,
         attempts, status, last_error, scheduled_for, created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, 0, 'pending', '', ?, ?, ?)`
    )
    .run(
      input.idempotencyKey.slice(0, 180),
      input.eventType.slice(0, 80),
      input.entityId.slice(0, 80),
      input.channel || "email",
      input.recipient.trim().slice(0, 180),
      JSON.stringify(input.payload),
      input.scheduledFor || nowIso,
      nowIso,
      nowIso
    );
  return Number(info.changes) > 0;
}

/**
 * Scans upcoming and missed appointments and enqueues idempotent reminder
 * or reschedule follow-up jobs.
 */
export function scheduleAppointmentReminders(): {
  remindersQueued: number;
  missedFlagged: number;
} {
  const db = getDb();
  const now = new Date();
  const todayStr = kolkataTodayStr(now);
  const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const tomorrowStr = kolkataTodayStr(tomorrow);

  let remindersQueued = 0;
  let missedFlagged = 0;

  // Upcoming appointments today or tomorrow (exclude erased or do-not-contact leads)
  const upcoming = db
    .prepare(
      `SELECT a.id, a.reference_id, a.full_name, a.email, a.locality, a.scheduled_date, a.time_slot, a.manage_token
       FROM appointments a
       LEFT JOIN crm_leads l ON l.id = a.lead_id
       WHERE a.status IN ('scheduled', 'confirmed')
         AND a.scheduled_date IN (?, ?)
         AND a.email != ''
         AND a.email NOT LIKE '[erased%'
         AND COALESCE(l.do_not_contact, 0) = 0`
    )
    .all(todayStr, tomorrowStr);

  for (const row of upcoming) {
    const ref = String(row.reference_id);
    const manageUrl = `${SITE_CONFIG.siteUrl}/appointments/manage?token=${encodeURIComponent(
      String(row.manage_token || "")
    )}`;
    const content = buildAppointmentReminderEmail({
      fullName: String(row.full_name),
      scheduledDate: String(row.scheduled_date),
      timeSlot: String(row.time_slot),
      locality: String(row.locality),
      manageUrl,
    });
    const inserted = enqueueAutomationJob({
      idempotencyKey: `apt-reminder:${ref}:${String(row.scheduled_date)}:${String(row.time_slot)}`,
      eventType: "appointment_approaching",
      entityId: ref,
      channel: "email",
      recipient: String(row.email),
      payload: content,
    });
    if (inserted) remindersQueued++;
  }

  // Missed appointments (scheduled date in the past, still 'scheduled')
  const missed = db
    .prepare(
      `SELECT id, reference_id, lead_id, full_name, locality, scheduled_date
       FROM appointments
       WHERE status = 'scheduled' AND scheduled_date < ?`
    )
    .all(todayStr);

  const nowIso = now.toISOString();
  for (const row of missed) {
    const ref = String(row.reference_id);
    const inserted = enqueueAutomationJob({
      idempotencyKey: `apt-missed:${ref}`,
      eventType: "appointment_missed",
      entityId: ref,
      channel: "in_app",
      recipient: "ops",
      payload: {
        fullName: String(row.full_name),
        locality: String(row.locality),
        scheduledDate: String(row.scheduled_date),
      },
    });
    if (inserted) {
      missedFlagged++;
      if (row.lead_id) {
        db.prepare(
          `INSERT INTO crm_follow_up_tasks (
             lead_id, title, task_type, assigned_to, due_at, status, completed_at, created_at
           ) VALUES (?, ?, 'missed_reschedule', 'Joka Operations Desk', ?, 'pending', '', ?)`
        ).run(
          Number(row.lead_id),
          `Follow up to reschedule missed appointment (${ref}) with ${String(row.full_name)}`,
          nowIso,
          nowIso
        );
      }
    }
  }

  return { remindersQueued, missedFlagged };
}

/**
 * Runs configurable rental & CRM lifecycle automations:
 * - Unattended lead agent reminders (2h) and admin escalations (24h)
 * - Expired property reservation flagging and listing release
 * - Pending agreement (48h) and pending approval (24h) reminders
 */
export function runRentalLifecycleAutomations(): {
  expiredReservationsReleased: number;
  escalationsCreated: number;
  agreementRemindersQueued: number;
} {
  const db = getDb();
  const now = new Date();
  const nowIso = now.toISOString();
  let expiredReservationsReleased = 0;
  let escalationsCreated = 0;
  let agreementRemindersQueued = 0;

  // A lease starts on the local calendar date. Expiry still requires a confirmed exit.
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kolkata" }).format(now);
  db.prepare(`UPDATE tenancies SET status = 'active', updated_at = ?
              WHERE status = 'scheduled' AND start_date <= ? AND end_date >= ?`).run(nowIso, today, today);

  // Queue idempotent 60-day and 30-day lease renewal reminders (never auto-ends tenancy by date)
  const in60Days = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kolkata" }).format(
    new Date(now.getTime() + 60 * 86_400_000)
  );
  const in30Days = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kolkata" }).format(
    new Date(now.getTime() + 30 * 86_400_000)
  );
  const expiringTenancies = db
    .prepare(
      `SELECT t.id, t.property_id, t.end_date, u.email, u.full_name, p.society
       FROM tenancies t
       JOIN properties p ON p.id = t.property_id
       JOIN users u ON u.id = t.tenant_user_id
       WHERE t.status = 'active' AND t.end_date >= ? AND t.end_date <= ?`
    )
    .all(today, in60Days) as Array<{
    id: number;
    property_id: number;
    end_date: string;
    email: string;
    full_name: string;
    society: string;
  }>;
  for (const ten of expiringTenancies) {
    const bucket = ten.end_date <= in30Days ? "30d" : "60d";
    if (ten.email) {
      enqueueAutomationJob({
        idempotencyKey: `lease-renewal:${ten.id}:${bucket}`,
        eventType: "agreement_nearing_expiry",
        entityId: String(ten.id),
        channel: "email",
        recipient: ten.email,
        payload: {
          subject: `Upcoming lease renewal notice (${ten.society}, ends ${ten.end_date})`,
          text: [
            `Hello ${ten.full_name},`,
            `Your current tenancy for ${ten.society} runs until ${ten.end_date}.`,
            `Let our Joka desk know whether you plan to renew or schedule a move-out inspection.`,
            `Warm regards,`,
            SITE_CONFIG.brandName,
          ].join("\n"),
        },
      });
    }
  }

  // 1. Flag and release expired active reservations
  const expired = db
    .prepare(
      `SELECT id, listing_id, lead_id FROM property_reservations
       WHERE status = 'active' AND expires_at <= ?`
    )
    .all(nowIso);
  for (const res of expired) {
    db.prepare(
      "UPDATE property_reservations SET status = 'expired', updated_at = ? WHERE id = ?"
    ).run(nowIso, Number(res.id));
    releaseUnusedHold(Number(res.listing_id), nowIso);
    if (res.lead_id) {
      db.prepare(
        `INSERT INTO crm_lead_activities (lead_id, actor, activity_type, summary, details_json, created_at)
         VALUES (?, 'system:automation', 'reservation_expired', 'Property reservation expired', '{}', ?)`
      ).run(Number(res.lead_id), nowIso);
    }
    expiredReservationsReleased++;
  }

  // 2. Unattended leads escalation (skip when delegated to Frappe CRM to prevent duplicate alerts)
  const crmDelegated = process.env.CRM_AUTOMATION_DELEGATED?.trim().toLowerCase() === "true";
  const escCutoff = new Date(
    now.getTime() - FOLLOW_UP_DEFAULTS.unattendedLeadEscalationHours * 60 * 60 * 1000
  ).toISOString();
  const unattended = crmDelegated
    ? []
    : db
        .prepare(
          `SELECT id, reference_id, full_name, locality FROM crm_leads
           WHERE stage = 'new' AND do_not_contact = 0 AND created_at <= ?`
        )
        .all(escCutoff);
  for (const lead of unattended) {
    const ref = String(lead.reference_id);
    const queued = enqueueAutomationJob({
      idempotencyKey: `lead-escalate:${ref}`,
      eventType: "lead_unattended_escalation",
      entityId: ref,
      channel: "in_app",
      recipient: "admin",
      payload: {
        fullName: String(lead.full_name),
        locality: String(lead.locality),
      },
    });
    if (queued) {
      db.prepare(
        `INSERT INTO crm_follow_up_tasks (
           lead_id, title, task_type, assigned_to, due_at, status, completed_at, created_at
         ) VALUES (?, ?, 'admin_escalation', 'Admin Operations Desk', ?, 'pending', '', ?)`
      ).run(
        Number(lead.id),
        `Escalation: unattended lead ${ref} (${String(lead.full_name)}) requires immediate contact`,
        nowIso,
        nowIso
      );
      escalationsCreated++;
    }
  }

  // 3. Pending agreement reminders (issued > 48h ago and still unsigned, excluding erased/DNC contacts)
  const agrCutoff = new Date(
    now.getTime() - FOLLOW_UP_DEFAULTS.pendingAgreementReminderHours * 60 * 60 * 1000
  ).toISOString();
  const pendingAgreements = db
    .prepare(
      `SELECT a.reference_id, a.customer_name, a.customer_email, a.sign_token
       FROM agreements a
       LEFT JOIN crm_leads l ON l.id = a.lead_id
       WHERE a.status = 'issued'
         AND a.created_at <= ?
         AND a.customer_email != ''
         AND a.customer_email NOT LIKE '[erased%'
         AND COALESCE(l.do_not_contact, 0) = 0`
    )
    .all(agrCutoff);
  for (const agr of pendingAgreements) {
    const ref = String(agr.reference_id);
    const signUrl = `${SITE_CONFIG.siteUrl}/agreements/sign/${encodeURIComponent(String(agr.sign_token))}`;
    const queued = enqueueAutomationJob({
      idempotencyKey: `agr-reminder:${ref}`,
      eventType: "agreement_pending_reminder",
      entityId: ref,
      channel: "email",
      recipient: String(agr.customer_email),
      payload: {
        subject: `Reminder: Your Ibhan agreement is waiting for your review (${ref})`,
        text: [
          `Hello ${String(agr.customer_name)},`,
          `Your agreement (${ref}) is still open for your review and digital acceptance.`,
          `Review and sign when ready: ${signUrl}`,
          `Reply or call us if you have any questions before signing.`,
          `Warm regards,`,
          SITE_CONFIG.brandName,
        ].join("\n"),
      },
    });
    if (queued) agreementRemindersQueued++;
  }

  return {
    expiredReservationsReleased,
    escalationsCreated,
    agreementRemindersQueued,
  };
}

export async function processPendingJobs(limit = 20): Promise<{
  processed: number;
  completed: number;
  failed: number;
}> {
  const db = getDb();
  const nowIso = new Date().toISOString();
  // An interrupted delivery is ambiguous. Flag it for reconciliation before resending.
  db.prepare(`UPDATE automation_jobs SET status = 'failed', last_error = 'Delivery interrupted. Check provider before retry.'
              WHERE status = 'processing' AND updated_at < ?`).run(new Date(Date.now() - 300_000).toISOString());
  const rows = db
    .prepare(
      `SELECT id, event_type, entity_id, channel, recipient, payload_json, attempts
       FROM automation_jobs
       WHERE status IN ('pending', 'retrying')
         AND scheduled_for <= ?
         AND attempts < ?
       ORDER BY scheduled_for ASC, id ASC
       LIMIT ?`
    )
    .all(nowIso, MAX_ATTEMPTS, limit);

  let completed = 0;
  let failed = 0;

  for (const row of rows) {
    const id = Number(row.id);
    const attempts = Number(row.attempts || 0) + 1;
    const claimed = db.prepare(`UPDATE automation_jobs SET status = 'processing', updated_at = ?
      WHERE id = ? AND status IN ('pending','retrying') AND attempts = ?`)
      .run(new Date().toISOString(), id, attempts - 1);
    if (!claimed.changes) continue;
    const channel = String(row.channel);
    const recipient = String(row.recipient || "");
    const eventType = String(row.event_type);
    const entityId = String(row.entity_id);

    let payload: Record<string, string> = {};
    try {
      payload = JSON.parse(String(row.payload_json || "{}")) as Record<string, string>;
    } catch {
      payload = {};
    }

    if (channel === "email" && recipient) {
      // Final DPDP & opt-out guard before dispatching any email
      const cleanRecipient = recipient.trim().toLowerCase();
      const recipientHash = cleanRecipient
        ? createHash("sha256").update(cleanRecipient, "utf8").digest("hex")
        : "";
      const dncMatch =
        cleanRecipient.startsWith("[erased") ||
        Boolean(
          recipientHash &&
            db
              .prepare("SELECT 1 FROM erased_recipients WHERE email_hash = ? LIMIT 1")
              .get(recipientHash)
        ) ||
        Boolean(
          db
            .prepare(
              `SELECT 1 FROM crm_leads
               WHERE (LOWER(TRIM(email)) = ? OR reference_id = ?)
                 AND do_not_contact = 1
               LIMIT 1`
            )
            .get(cleanRecipient, entityId)
        );
      if (dncMatch) {
        db.prepare(
          "UPDATE automation_jobs SET status = 'cancelled', last_error = 'Suppressed by DPDP erasure / do_not_contact', updated_at = ? WHERE id = ?"
        ).run(new Date().toISOString(), id);
        completed++;
        continue;
      }

      const result = await sendTransactionalEmail({
        to: recipient,
        subject: payload.subject || `Update from ${SITE_CONFIG.brandName}`,
        text: payload.text || "",
      });

      if (result.deliveryState === "provider_accepted") {
        db.prepare(
          "UPDATE automation_jobs SET attempts = ?, status = 'completed', last_error = '', updated_at = ? WHERE id = ?"
        ).run(attempts, new Date().toISOString(), id);
        if (eventType === "appointment_approaching") {
          db.prepare(
            "UPDATE appointments SET reminder_status = 'sent', updated_at = ? WHERE reference_id = ?"
          ).run(new Date().toISOString(), entityId);
        }
        completed++;
      } else if (result.deliveryState === "simulated") {
        // Never mark a simulated local email as actually sent to the customer
        db.prepare(
          "UPDATE automation_jobs SET attempts = ?, status = 'simulated', last_error = ?, updated_at = ? WHERE id = ?"
        ).run(
          attempts,
          "Email provider (RESEND_API_KEY) not configured; manual follow-up required.",
          new Date().toISOString(),
          id
        );
        if (eventType === "appointment_approaching") {
          db.prepare(
            "UPDATE appointments SET reminder_status = 'simulated', updated_at = ? WHERE reference_id = ?"
          ).run(new Date().toISOString(), entityId);
        }
        completed++;
      } else {
        const nextStatus = attempts >= MAX_ATTEMPTS ? "failed" : "retrying";
        const nextScheduledFor =
          nextStatus === "retrying"
            ? new Date(Date.now() + attempts * 5 * 60_000).toISOString()
            : new Date().toISOString();
        db.prepare(
          "UPDATE automation_jobs SET attempts = ?, status = ?, scheduled_for = ?, last_error = ?, updated_at = ? WHERE id = ?"
        ).run(
          attempts,
          nextStatus,
          nextScheduledFor,
          (result.error || "Send failed").slice(0, 400),
          new Date().toISOString(),
          id
        );
        if (nextStatus === "failed") {
          recordSecurityEvent({
            eventType: "webhook_failed",
            actor: "system:automation",
            target: `${eventType}:${entityId}`,
            details: `Email job #${id} failed after ${attempts} attempts: ${result.error || "unknown"}`,
          });
        }
        failed++;
      }
    } else {
      db.prepare(
        "UPDATE automation_jobs SET attempts = ?, status = 'completed', updated_at = ? WHERE id = ?"
      ).run(attempts, new Date().toISOString(), id);
      completed++;
    }
  }

  return { processed: completed + failed, completed, failed };
}

export function listRecentAutomationJobs(limit = 25): AutomationJobRecord[] {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT id, idempotency_key, event_type, entity_id, channel, recipient,
              attempts, status, last_error, scheduled_for, created_at, updated_at
       FROM automation_jobs
       ORDER BY id DESC
       LIMIT ?`
    )
    .all(limit);

  return rows.map((row) => ({
    id: Number(row.id),
    idempotencyKey: String(row.idempotency_key),
    eventType: String(row.event_type),
    entityId: String(row.entity_id),
    channel: String(row.channel),
    recipient: String(row.recipient),
    attempts: Number(row.attempts || 0),
    status: String(row.status),
    lastError: String(row.last_error || ""),
    scheduledFor: String(row.scheduled_for),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  }));
}
