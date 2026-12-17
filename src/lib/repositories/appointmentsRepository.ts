import { randomBytes } from "node:crypto";
import { buildWhatsAppUrl, SITE_CONFIG } from "@/config/site";
import { enqueueAutomationJob } from "@/lib/automation/jobRunner";
import {
  generateReferenceId,
  kolkataTodayStr,
  normalizePhone,
  phoneTail10,
  sqlPhoneTail10,
} from "@/lib/api/validation";
import { getDb, inTransaction } from "@/lib/db/client";
import { captureAndAutomateLead } from "@/lib/crm/workflowEngine";
import { enqueueCrmSync } from "@/lib/integrations/crmOutbox";
import { buildAppointmentConfirmEmail } from "@/lib/notifications/email";
import { agentsRepository } from "@/lib/repositories/agentsRepository";
import { BUSINESS_RULES } from "@/lib/rules/businessRules";

export const APPOINTMENT_TYPES = [
  "owner_consultation",
  "property_visit",
  "site_walkthrough",
] as const;
export type AppointmentType = (typeof APPOINTMENT_TYPES)[number];

export const APPOINTMENT_STATUSES = [
  "scheduled",
  "confirmed",
  "completed",
  "cancelled",
] as const;
export type AppointmentStatus = (typeof APPOINTMENT_STATUSES)[number];

export const REMINDER_STATUSES = ["pending", "sent", "skipped"] as const;
export type ReminderStatus = (typeof REMINDER_STATUSES)[number];

export const STANDARD_TIME_SLOTS = [
  "10:00–11:00 IST",
  "11:30–12:30 IST",
  "14:30–15:30 IST",
  "16:00–17:00 IST",
  "17:30–18:30 IST",
] as const;

export interface AppointmentRecord {
  id: number;
  referenceId: string;
  leadId: number | null;
  agentId: number | null;
  manageToken: string;
  appointmentType: AppointmentType;
  listingSlug: string;
  fullName: string;
  phone: string;
  email: string;
  locality: string;
  scheduledDate: string;
  timeSlot: string;
  status: AppointmentStatus;
  reminderStatus: ReminderStatus;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface BookAppointmentInput {
  appointmentType: AppointmentType;
  listingSlug?: string;
  leadReferenceId?: string;
  fullName: string;
  phone: string;
  email?: string;
  locality: string;
  scheduledDate: string;
  timeSlot: string;
  notes?: string;
  sourcePage?: string;
  attribution?: Record<string, string>;
}

function mapRow(row: Record<string, unknown>): AppointmentRecord {
  return {
    id: Number(row.id),
    referenceId: String(row.reference_id),
    leadId: row.lead_id ? Number(row.lead_id) : null,
    agentId: row.agent_id ? Number(row.agent_id) : null,
    manageToken: String(row.manage_token || ""),
    appointmentType: String(row.appointment_type) as AppointmentType,
    listingSlug: String(row.listing_slug || ""),
    fullName: String(row.full_name),
    phone: String(row.phone),
    email: String(row.email || ""),
    locality: String(row.locality),
    scheduledDate: String(row.scheduled_date),
    timeSlot: String(row.time_slot),
    status: String(row.status) as AppointmentStatus,
    reminderStatus: String(row.reminder_status || "pending") as ReminderStatus,
    notes: String(row.notes || ""),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export function isValidBookingDate(dateStr: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const parsed = new Date(`${dateStr}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return false;
  // Monday (1) to Saturday (6); Sundays (0) are closed
  if (parsed.getUTCDay() === 0) return false;
  const todayStr = kolkataTodayStr();
  return dateStr >= todayStr;
}

export const appointmentsRepository = {
  getSlotsForDate(dateStr: string): Array<{ slot: string; available: boolean }> {
    if (!isValidBookingDate(dateStr)) {
      return STANDARD_TIME_SLOTS.map((slot) => ({ slot, available: false }));
    }
    const db = getDb();
    const bookedRows = db
      .prepare(
        `SELECT time_slot FROM appointments
         WHERE scheduled_date = ? AND status IN ('scheduled', 'confirmed')`
      )
      .all(dateStr);
    const booked = new Set(bookedRows.map((r) => String(r.time_slot)));
    return STANDARD_TIME_SLOTS.map((slot) => ({
      slot,
      available: !booked.has(slot),
    }));
  },

  bookAppointment(input: BookAppointmentInput): {
    ok: true;
    appointment: AppointmentRecord;
    whatsappUrl: string;
  } | { ok: false; conflict?: boolean; error: string } {
    const cleanDate = input.scheduledDate.trim();
    const cleanSlot = input.timeSlot.trim();

    if (!isValidBookingDate(cleanDate)) {
      return {
        ok: false,
        error: "Please pick a Monday–Saturday date from today onwards.",
      };
    }

    if (!STANDARD_TIME_SLOTS.includes(cleanSlot as (typeof STANDARD_TIME_SLOTS)[number])) {
      return { ok: false, error: "Please choose one of the available time slots." };
    }

    const db = getDb();

    // Verify target rental listing is still actively available before accepting a visit
    if (input.listingSlug?.trim()) {
      const listingRow = db
        .prepare("SELECT id, status, verified FROM rental_listings WHERE slug = ? LIMIT 1")
        .get(input.listingSlug.trim()) as
        | { id?: number; status?: string; verified?: number }
        | undefined;
      if (
        !listingRow ||
        Number(listingRow.verified) !== 1 ||
        String(listingRow.status) !== "published"
      ) {
        return {
          ok: false,
          conflict: true,
          error:
            "This flat is no longer available for visits. Please choose another verified flat on /rentals.",
        };
      }
    }

    const cleanPhone = normalizePhone(input.phone);
    const cleanEmail = (input.email || "").trim().toLowerCase();
    const tail = phoneTail10(cleanPhone);

    // Resolve an existing matching lead before acquiring slot lock (only if phone/email match)
    let existingLeadId: number | null = null;
    if (input.leadReferenceId) {
      const byRef = db
        .prepare("SELECT id, phone, email FROM crm_leads WHERE reference_id = ? LIMIT 1")
        .get(input.leadReferenceId.trim()) as
        | { id?: number; phone?: string; email?: string }
        | undefined;
      if (byRef?.id) {
        const refTail = phoneTail10(String(byRef.phone || ""));
        const refEmail = String(byRef.email || "").trim().toLowerCase();
        if (
          (tail && refTail && refTail === tail) ||
          (cleanEmail && refEmail && refEmail === cleanEmail)
        ) {
          existingLeadId = Number(byRef.id);
        }
      }
    }

    if (!existingLeadId && (tail || cleanEmail)) {
      const matched = db
        .prepare(
          `SELECT id FROM crm_leads
           WHERE (? != '' AND LOWER(TRIM(email)) = ?)
              OR (? != '' AND ${sqlPhoneTail10("phone")} = ?)
           ORDER BY id DESC LIMIT 1`
        )
        .get(cleanEmail, cleanEmail, tail, tail) as { id?: number } | undefined;
      if (matched?.id) existingLeadId = Number(matched.id);
    }

    const nowIso = new Date().toISOString();
    const referenceId = generateReferenceId("IBH-APT");
    const manageToken = randomBytes(24).toString("hex");
    const assignedAgent = agentsRepository.selectAgentForLead(
      input.locality,
      input.appointmentType
    );

    // Atomic listing check + slot clash check + appointment insert inside ONE transaction
    const txOutcome = inTransaction(() => {
      if (input.listingSlug?.trim()) {
        const listingRow = db
          .prepare("SELECT id, status, verified FROM rental_listings WHERE slug = ? LIMIT 1")
          .get(input.listingSlug.trim()) as
          | { id?: number; status?: string; verified?: number }
          | undefined;
        if (
          !listingRow ||
          Number(listingRow.verified) !== 1 ||
          String(listingRow.status) !== "published"
        ) {
          return { ok: false as const, reason: "unavailable" as const };
        }
      }

      const clash = db
        .prepare(
          `SELECT id FROM appointments
           WHERE scheduled_date = ? AND time_slot = ? AND status IN ('scheduled', 'confirmed')
           LIMIT 1`
        )
        .get(cleanDate, cleanSlot);
      if (clash) {
        return { ok: false as const, reason: "slot_taken" as const };
      }

      let linkedLeadId = existingLeadId;
      if (linkedLeadId && cleanEmail) {
        db.prepare(
          "UPDATE crm_leads SET email = CASE WHEN email = '' THEN ? ELSE email END, updated_at = ? WHERE id = ?"
        ).run(cleanEmail, nowIso, linkedLeadId);
        if (tail && tail.length >= 10) {
          db.prepare(
            "UPDATE crm_contacts SET email = CASE WHEN email = '' THEN ? ELSE email END, updated_at = ? WHERE phone_tail = ?"
          ).run(cleanEmail, nowIso, tail);
        }
      }
      if (!linkedLeadId) {
        const created = captureAndAutomateLead({
          leadType:
            input.appointmentType === "property_visit"
              ? "property_visit"
              : "owner_consultation",
          persona:
            input.appointmentType === "property_visit"
              ? "prospective_tenant"
              : undefined,
          sourcePage: input.sourcePage || "appointment_booking",
          fullName: input.fullName,
          phone: cleanPhone,
          email: cleanEmail,
          locality: input.locality,
          notes: input.notes,
          metadata: {
            ...(input.attribution || {}),
            scheduledDate: cleanDate,
            timeSlot: cleanSlot,
            ...(input.listingSlug ? { listingSlug: input.listingSlug } : {}),
          },
        });
        const row = db
          .prepare("SELECT id FROM crm_leads WHERE reference_id = ? LIMIT 1")
          .get(created.referenceId);
        if (row?.id) linkedLeadId = Number(row.id);
      }

      const info = db
        .prepare(
          `INSERT INTO appointments (
            reference_id, lead_id, agent_id, manage_token, appointment_type, listing_slug, full_name, phone,
            email, locality, scheduled_date, time_slot, status, reminder_status,
            notes, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'scheduled', 'pending', ?, ?, ?)`
        )
        .run(
          referenceId,
          linkedLeadId,
          assignedAgent?.id ?? null,
          manageToken,
          input.appointmentType,
          (input.listingSlug || "").trim().slice(0, 100),
          input.fullName.trim().slice(0, 120),
          cleanPhone,
          cleanEmail.slice(0, 160),
          input.locality.trim().slice(0, 160),
          cleanDate,
          cleanSlot,
          (input.notes || "").trim().slice(0, 1000),
          nowIso,
          nowIso
        );

      return { ok: true as const, id: Number(info.lastInsertRowid), linkedLeadId };
    });

    if (!txOutcome.ok) {
      return {
        ok: false,
        conflict: true,
        error:
          txOutcome.reason === "unavailable"
            ? "This flat is no longer available for visits. Please choose another verified flat on /rentals."
            : "That slot was just booked. Please pick another available time.",
      };
    }

    const linkedLeadId = txOutcome.linkedLeadId;
    const savedId = txOutcome.id;

    if (cleanEmail) {
      const manageUrl = `${SITE_CONFIG.siteUrl}/appointments/manage?token=${encodeURIComponent(manageToken)}`;
      const emailPayload = buildAppointmentConfirmEmail({
        fullName: input.fullName.trim(),
        referenceId,
        scheduledDate: cleanDate,
        timeSlot: cleanSlot,
        locality: input.locality.trim(),
        agentName: assignedAgent?.fullName || "Ibhan Joka Operations Team",
        manageUrl,
      });
      enqueueAutomationJob({
        idempotencyKey: `apt-confirm:${referenceId}`,
        eventType: "appointment_booked",
        entityId: referenceId,
        channel: "email",
        recipient: cleanEmail,
        payload: emailPayload,
      });
    }

    // Log booking activity & create reminder task on the linked CRM lead
    if (linkedLeadId) {
      const label =
        input.appointmentType === "property_visit"
          ? "Property visit"
          : input.appointmentType === "site_walkthrough"
            ? "Site walkthrough"
            : "Owner consultation";
      db.prepare(
        `INSERT INTO crm_lead_activities (lead_id, actor, activity_type, summary, details_json, created_at)
         VALUES (?, 'system:booking', 'appointment_booked', ?, ?, ?)`
      ).run(
        linkedLeadId,
        `${label} booked for ${cleanDate} (${cleanSlot}) · Ref ${referenceId}`,
        JSON.stringify({ referenceId, scheduledDate: cleanDate, timeSlot: cleanSlot }),
        nowIso
      );

      const reminderDueIso = new Date(
        Math.max(Date.now(), Date.parse(`${cleanDate}T04:00:00.000Z`))
      ).toISOString();

      db.prepare(
        `INSERT INTO crm_follow_up_tasks (lead_id, title, task_type, assigned_to, due_at, status, completed_at, created_at)
         VALUES (?, ?, 'appointment_reminder', 'Joka Operations Desk', ?, 'pending', '', ?)`
      ).run(
        linkedLeadId,
        `Send confirmation & reminder for ${label.toLowerCase()} with ${input.fullName} on ${cleanDate} (${cleanSlot})`,
        reminderDueIso,
        nowIso
      );

      const shouldAdvanceStage =
        input.appointmentType === "site_walkthrough" ||
        input.appointmentType === "property_visit" ||
        (input.appointmentType === "owner_consultation" &&
          BUSINESS_RULES.automation.advanceStageOnOwnerConsultation);

      if (shouldAdvanceStage) {
        const matchedListing = input.listingSlug?.trim()
          ? db
              .prepare("SELECT id FROM rental_listings WHERE slug = ? LIMIT 1")
              .get(input.listingSlug.trim())
          : undefined;
        db.prepare(
          `UPDATE crm_leads
           SET stage = CASE WHEN stage IN ('new', 'contacted', 'qualified') THEN 'inspection_scheduled' ELSE stage END,
               rental_stage = CASE
                 WHEN ? = 'property_visit'
                  AND stage NOT IN ('won', 'lost')
                  AND rental_stage NOT IN ('closed_won', 'closed_lost', 'cancelled')
                 THEN 'visit_scheduled'
                 ELSE rental_stage
               END,
               listing_id = COALESCE(?, listing_id),
               updated_at = ?
           WHERE id = ?`
        ).run(
          input.appointmentType,
          matchedListing?.id ? Number(matchedListing.id) : null,
          nowIso,
          linkedLeadId
        );

        const leadRow = db
          .prepare("SELECT reference_id, stage FROM crm_leads WHERE id = ? LIMIT 1")
          .get(linkedLeadId) as { reference_id?: string; stage?: string } | undefined;
        if (leadRow?.reference_id && leadRow.stage === "inspection_scheduled") {
          enqueueCrmSync({
            idempotencyKey: `lead-apt:${leadRow.reference_id}:${referenceId}`,
            entityType: "crm_lead",
            entityRef: leadRow.reference_id,
            operation: "update",
            payload: {
              referenceId: leadRow.reference_id,
              partialUpdate: true,
              stage: "inspection_scheduled",
            },
          });
        }
      }
    }

    const saved = db
      .prepare("SELECT * FROM appointments WHERE id = ? LIMIT 1")
      .get(savedId);

    const whatsappUrl = buildWhatsAppUrl(
      `Hello Ibhan Property Management. I booked a ${input.appointmentType.replace(/_/g, " ")} for ${cleanDate} (${cleanSlot}) — ${input.locality}. Reference: ${referenceId}.`
    );

    return {
      ok: true,
      appointment: mapRow(saved!),
      whatsappUrl,
    };
  },

  listAll(): AppointmentRecord[] {
    const db = getDb();
    const rows = db
      .prepare(
        `SELECT * FROM appointments
         ORDER BY scheduled_date ASC, time_slot ASC, id DESC`
      )
      .all();
    return rows.map(mapRow);
  },

  getByManageToken(token: string): AppointmentRecord | null {
    if (!token.trim()) return null;
    const db = getDb();
    const row = db
      .prepare("SELECT * FROM appointments WHERE manage_token = ? LIMIT 1")
      .get(token.trim());
    return row ? mapRow(row) : null;
  },

  rescheduleByToken(
    token: string,
    newDate: string,
    newSlot: string
  ): { ok: true; appointment: AppointmentRecord } | { ok: false; conflict?: boolean; error: string } {
    const existing = this.getByManageToken(token);
    if (!existing) return { ok: false, error: "Appointment link was not found." };
    if (existing.status === "cancelled" || existing.status === "completed") {
      return { ok: false, error: "This appointment can no longer be rescheduled." };
    }
    if (!isValidBookingDate(newDate)) {
      return { ok: false, error: "Please choose a Monday to Saturday date from today onwards." };
    }
    if (!STANDARD_TIME_SLOTS.includes(newSlot as (typeof STANDARD_TIME_SLOTS)[number])) {
      return { ok: false, error: "Please select one of the available time slots." };
    }
    const db = getDb();
    const clash = db
      .prepare(
        `SELECT id FROM appointments
         WHERE scheduled_date = ? AND time_slot = ? AND status IN ('scheduled', 'confirmed') AND id != ?
         LIMIT 1`
      )
      .get(newDate, newSlot, existing.id);
    if (clash) {
      return {
        ok: false,
        conflict: true,
        error: "That slot is already taken. Please pick another time.",
      };
    }

    const nowIso = new Date().toISOString();
    db.prepare(
      `UPDATE appointments
       SET scheduled_date = ?, time_slot = ?, status = 'scheduled', reminder_status = 'pending', updated_at = ?
       WHERE id = ?`
    ).run(newDate, newSlot, nowIso, existing.id);
    db.prepare(`UPDATE automation_jobs SET status = 'cancelled', updated_at = ?
      WHERE entity_id = ? AND event_type IN ('appointment_booked','appointment_approaching')
        AND status IN ('pending','retrying')`).run(nowIso, existing.referenceId);

    if (existing.leadId) {
      db.prepare(
        `INSERT INTO crm_lead_activities (lead_id, actor, activity_type, summary, details_json, created_at)
         VALUES (?, 'customer:self-service', 'appointment_rescheduled', ?, ?, ?)`
      ).run(
        existing.leadId,
        `Rescheduled ${existing.referenceId} to ${newDate} (${newSlot})`,
        JSON.stringify({ newDate, newSlot }),
        nowIso
      );
    }

    return { ok: true, appointment: this.getByManageToken(token)! };
  },

  cancelByToken(token: string): { ok: true; appointment: AppointmentRecord } | { ok: false; error: string } {
    const existing = this.getByManageToken(token);
    if (!existing) return { ok: false, error: "Appointment link was not found." };
    if (existing.status === "completed") return { ok: false, error: "This visit is already complete." };
    if (existing.status === "cancelled") return { ok: true, appointment: existing };
    const db = getDb();
    const nowIso = new Date().toISOString();
    db.prepare(
      "UPDATE appointments SET status = 'cancelled', updated_at = ? WHERE id = ?"
    ).run(nowIso, existing.id);
    db.prepare(`UPDATE automation_jobs SET status = 'cancelled', updated_at = ?
      WHERE entity_id = ? AND event_type IN ('appointment_booked','appointment_approaching')
        AND status IN ('pending','retrying')`).run(nowIso, existing.referenceId);

    if (existing.leadId) {
      db.prepare(
        `INSERT INTO crm_lead_activities (lead_id, actor, activity_type, summary, details_json, created_at)
         VALUES (?, 'customer:self-service', 'appointment_cancelled', ?, '{}', ?)`
      ).run(existing.leadId, `Customer cancelled appointment ${existing.referenceId}`, nowIso);
    }
    return { ok: true, appointment: this.getByManageToken(token)! };
  },

  updateStatus(
    id: number,
    patch: { status?: AppointmentStatus; reminderStatus?: ReminderStatus }
  ): AppointmentRecord | null {
    const db = getDb();
    const existing = db
      .prepare("SELECT * FROM appointments WHERE id = ? LIMIT 1")
      .get(id);
    if (!existing) return null;

    const status =
      patch.status && APPOINTMENT_STATUSES.includes(patch.status)
        ? patch.status
        : (String(existing.status) as AppointmentStatus);
    const reminderStatus =
      patch.reminderStatus && REMINDER_STATUSES.includes(patch.reminderStatus)
        ? patch.reminderStatus
        : (String(existing.reminder_status || "pending") as ReminderStatus);

    db.prepare(
      "UPDATE appointments SET status = ?, reminder_status = ?, updated_at = ? WHERE id = ?"
    ).run(status, reminderStatus, new Date().toISOString(), id);

    const updated = db
      .prepare("SELECT * FROM appointments WHERE id = ? LIMIT 1")
      .get(id);
    return updated ? mapRow(updated) : null;
  },
};
