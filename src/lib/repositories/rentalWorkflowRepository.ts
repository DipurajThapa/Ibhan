import { releaseUnusedHold } from "@/lib/repositories/listingAvailability";
import { SITE_CONFIG } from "@/config/site";
import { enqueueAutomationJob } from "@/lib/automation/jobRunner";
import { syncFormsFromLead } from "@/lib/crm/statusSync";
import { getDb, inTransaction } from "@/lib/db/client";
import { enqueueCrmSync } from "@/lib/integrations/crmOutbox";
import { rentalApplicationsRepository } from "@/lib/repositories/rentalApplicationsRepository";
import { recordSecurityEvent } from "@/lib/security/auditLog";

export const RENTAL_PIPELINE_STAGES = [
  "new_enquiry",
  "contacted",
  "qualified",
  "visit_scheduled",
  "visit_completed",
  "negotiation",
  "application_approval",
  "property_reserved",
  "agreement_payment_pending",
  "closed_won",
  "on_hold",
  "nurturing",
  "closed_lost",
  "cancelled",
] as const;
export type RentalPipelineStage = (typeof RENTAL_PIPELINE_STAGES)[number];

export const LOST_LEAD_REASONS = [
  "budget_mismatch",
  "location_mismatch",
  "property_unavailable",
  "not_interested",
  "rented_elsewhere",
  "owner_rejected",
  "agreement_payment_incomplete",
] as const;
export type LostLeadReason = (typeof LOST_LEAD_REASONS)[number];

export interface RentalOfferRecord {
  id: number;
  leadId: number;
  listingId: number;
  offeredBy: "tenant" | "owner";
  proposedRent: number;
  proposedDeposit: number;
  proposedMoveIn: string;
  conditions: string;
  status: "pending" | "countered" | "accepted" | "rejected";
  decidedBy: string;
  decidedAt: string;
  createdAt: string;
}

export interface PropertyReservationRecord {
  id: number;
  listingId: number;
  applicationId: number | null;
  leadId: number | null;
  reservedBy: string;
  expiresAt: string;
  status: "active" | "converted" | "expired" | "cancelled";
  notes: string;
  createdAt: string;
}

export interface HandoverChecklistRecord {
  id: number;
  tenancyId: number;
  propertyId: number;
  inspectionDone: boolean;
  inventoryRecorded: boolean;
  keysHandedOver: boolean;
  meterReading: string;
  documentsVerified: boolean;
  tenantAcknowledged: boolean;
  outstandingActions: string;
  completedAt: string;
}

function mapOffer(row: Record<string, unknown>): RentalOfferRecord {
  return {
    id: Number(row.id),
    leadId: Number(row.lead_id),
    listingId: Number(row.listing_id),
    offeredBy: (String(row.offered_by) === "owner" ? "owner" : "tenant") as "tenant" | "owner",
    proposedRent: Number(row.proposed_rent || 0),
    proposedDeposit: Number(row.proposed_deposit || 0),
    proposedMoveIn: String(row.proposed_move_in || ""),
    conditions: String(row.conditions || ""),
    status: String(row.status) as RentalOfferRecord["status"],
    decidedBy: String(row.decided_by || ""),
    decidedAt: String(row.decided_at || ""),
    createdAt: String(row.created_at),
  };
}

function mapReservation(row: Record<string, unknown>): PropertyReservationRecord {
  return {
    id: Number(row.id),
    listingId: Number(row.listing_id),
    applicationId: row.application_id ? Number(row.application_id) : null,
    leadId: row.lead_id ? Number(row.lead_id) : null,
    reservedBy: String(row.reserved_by),
    expiresAt: String(row.expires_at),
    status: String(row.status) as PropertyReservationRecord["status"],
    notes: String(row.notes || ""),
    createdAt: String(row.created_at),
  };
}

function mapHandover(row: Record<string, unknown>): HandoverChecklistRecord {
  return {
    id: Number(row.id),
    tenancyId: Number(row.tenancy_id),
    propertyId: Number(row.property_id),
    inspectionDone: Number(row.inspection_done) === 1,
    inventoryRecorded: Number(row.inventory_recorded) === 1,
    keysHandedOver: Number(row.keys_handed_over) === 1,
    meterReading: String(row.meter_reading || ""),
    documentsVerified: Number(row.documents_verified) === 1,
    tenantAcknowledged: Number(row.tenant_acknowledged) === 1,
    outstandingActions: String(row.outstanding_actions || ""),
    completedAt: String(row.completed_at || ""),
  };
}

export const rentalWorkflowRepository = {
  /** Stage 05: Record structured property visit attendance & feedback. */
  recordVisitOutcome(input: {
    appointmentId: number;
    attended: boolean;
    interestLevel: "high" | "medium" | "low" | "not_interested";
    feedback: string;
    objections?: string;
    alternativeRequirements?: string;
    expectedDecisionDate?: string;
    nextAction: string;
    followUpDate?: string;
    actorEmail: string;
  }): { ok: true } | { ok: false; error: string } {
    const db = getDb();
    const apt = db
      .prepare("SELECT * FROM appointments WHERE id = ? LIMIT 1")
      .get(input.appointmentId);
    if (!apt) return { ok: false, error: "Appointment not found." };

    const nowIso = new Date().toISOString();
    const visitStatus = input.attended ? "completed" : "cancelled";
    const feedbackPayload = {
      attended: input.attended,
      interestLevel: input.interestLevel,
      feedback: input.feedback.trim().slice(0, 1000),
      objections: (input.objections || "").trim().slice(0, 500),
      alternativeRequirements: (input.alternativeRequirements || "").trim().slice(0, 500),
      expectedDecisionDate: (input.expectedDecisionDate || "").trim().slice(0, 40),
      nextAction: input.nextAction.trim().slice(0, 300),
      followUpDate: (input.followUpDate || "").trim().slice(0, 40),
    };

    db.prepare(
      `UPDATE appointments
       SET status = ?, attended = ?, visit_feedback_json = ?, updated_at = ?
       WHERE id = ?`
    ).run(visitStatus, input.attended ? 1 : 0, JSON.stringify(feedbackPayload), nowIso, input.appointmentId);

    if (apt.lead_id) {
      const leadId = Number(apt.lead_id);
      const nextRentalStage: RentalPipelineStage = input.attended
        ? input.interestLevel === "not_interested"
          ? "nurturing"
          : "visit_completed"
        : "nurturing";

      db.prepare(
        "UPDATE crm_leads SET rental_stage = ?, next_action = ?, updated_at = ? WHERE id = ?"
      ).run(nextRentalStage, feedbackPayload.nextAction, nowIso, leadId);

      db.prepare(
        `INSERT INTO crm_lead_activities (lead_id, actor, activity_type, summary, details_json, created_at)
         VALUES (?, ?, 'visit_outcome_recorded', ?, ?, ?)`
      ).run(
        leadId,
        input.actorEmail,
        input.attended
          ? `Visit attended (interest: ${input.interestLevel}). Next: ${feedbackPayload.nextAction}`
          : `Visit missed. Next: ${feedbackPayload.nextAction}`,
        JSON.stringify(feedbackPayload),
        nowIso
      );

      if (feedbackPayload.nextAction) {
        const dueAt = feedbackPayload.followUpDate
          ? `${feedbackPayload.followUpDate}T06:00:00.000Z`
          : new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
        db.prepare(
          `INSERT INTO crm_follow_up_tasks (
             lead_id, title, task_type, assigned_to, due_at, status, completed_at, created_at
           ) VALUES (?, ?, 'visit_follow_up', ?, ?, 'pending', '', ?)`
        ).run(leadId, feedbackPayload.nextAction, input.actorEmail, dueAt, nowIso);
      }
    }

    return { ok: true };
  },

  /** Stage 06: Create rental offer or counteroffer (never auto-accepted). */
  createOffer(input: {
    leadId: number;
    listingId: number;
    offeredBy: "tenant" | "owner";
    proposedRent: number;
    proposedDeposit?: number;
    proposedMoveIn?: string;
    conditions?: string;
    actorEmail: string;
  }): RentalOfferRecord {
    const db = getDb();
    const nowIso = new Date().toISOString();
    const info = db
      .prepare(
        `INSERT INTO rental_offers (
           lead_id, listing_id, offered_by, proposed_rent, proposed_deposit,
           proposed_move_in, conditions, status, decided_by, decided_at, created_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', '', '', ?)`
      )
      .run(
        input.leadId,
        input.listingId,
        input.offeredBy,
        Math.max(1000, Math.round(Number(input.proposedRent))),
        Math.max(0, Math.round(Number(input.proposedDeposit || 0))),
        (input.proposedMoveIn || "").trim().slice(0, 40),
        (input.conditions || "").trim().slice(0, 600),
        nowIso
      );

    db.prepare("UPDATE crm_leads SET rental_stage = 'negotiation', updated_at = ? WHERE id = ?").run(
      nowIso,
      input.leadId
    );
    db.prepare(
      `INSERT INTO crm_lead_activities (lead_id, actor, activity_type, summary, details_json, created_at)
       VALUES (?, ?, 'rental_offer_recorded', ?, ?, ?)`
    ).run(
      input.leadId,
      input.actorEmail,
      `Recorded ${input.offeredBy} offer of Rs. ${Math.round(input.proposedRent).toLocaleString("en-IN")}/month`,
      JSON.stringify({ listingId: String(input.listingId) }),
      nowIso
    );

    const row = db
      .prepare("SELECT * FROM rental_offers WHERE id = ? LIMIT 1")
      .get(Number(info.lastInsertRowid));
    return mapOffer(row!);
  },

  decideOffer(
    offerId: number,
    decision: "accepted" | "rejected" | "countered",
    actorEmail: string
  ): RentalOfferRecord | null {
    const db = getDb();
    const existing = db
      .prepare("SELECT * FROM rental_offers WHERE id = ? LIMIT 1")
      .get(offerId);
    if (!existing) return null;
    const nowIso = new Date().toISOString();
    db.prepare(
      "UPDATE rental_offers SET status = ?, decided_by = ?, decided_at = ? WHERE id = ?"
    ).run(decision, actorEmail, nowIso, offerId);

    db.prepare(
      `INSERT INTO crm_lead_activities (lead_id, actor, activity_type, summary, details_json, created_at)
       VALUES (?, ?, 'rental_offer_decided', ?, ?, ?)`
    ).run(
      Number(existing.lead_id),
      actorEmail,
      `Rental offer #${offerId} marked ${decision}`,
      JSON.stringify({ decision }),
      nowIso
    );

    const updated = db.prepare("SELECT * FROM rental_offers WHERE id = ? LIMIT 1").get(offerId);
    return updated ? mapOffer(updated) : null;
  },

  listOffersForListing(listingId: number): RentalOfferRecord[] {
    const db = getDb();
    return db
      .prepare("SELECT * FROM rental_offers WHERE listing_id = ? ORDER BY id DESC")
      .all(listingId)
      .map(mapOffer);
  },

  /** Stage 07a: Record tenant document/background verification outcome. */
  recordApplicationVerification(
    applicationId: number,
    status: "verified" | "failed",
    notes: string,
    actorEmail: string
  ): boolean {
    const db = getDb();
    const nowIso = new Date().toISOString();
    const info = db
      .prepare(
        `UPDATE rental_applications
         SET verification_status = ?, verification_notes = ?, updated_at = ?
         WHERE id = ?`
      )
      .run(status, notes.trim().slice(0, 400), nowIso, applicationId);
    if (Number(info.changes) === 0) return false;
    recordSecurityEvent({
      eventType: "admin_mutation",
      actor: actorEmail,
      target: `rental_application:${applicationId}`,
      details: `Tenant verification marked ${status}`,
    });
    return true;
  },

  /** Stage 07b: Reserve property for a defined period (blocks conflicting reservations). */
  reserveProperty(input: {
    listingId: number;
    applicationId?: number | null;
    leadId?: number | null;
    hoursValid?: number;
    reservedBy: string;
    notes?: string;
  }): { ok: true; reservation: PropertyReservationRecord } | { ok: false; conflict?: boolean; error: string } {
    const db = getDb();
    const now = new Date();
    const nowIso = now.toISOString();
    const hours = Math.max(1, Math.min(168, Number(input.hoursValid || 48)));
    const expiresAt = new Date(now.getTime() + hours * 60 * 60 * 1000).toISOString();

    const outcome = inTransaction(() => {
      const clash = db
        .prepare(
          `SELECT id FROM property_reservations
           WHERE listing_id = ? AND status = 'active' AND expires_at > ?
           LIMIT 1`
        )
        .get(input.listingId, nowIso);
      const available = db.prepare(`SELECT 1 FROM rental_listings l
        WHERE l.id = ? AND l.verified = 1 AND l.status IN ('published','hold_pending_approval')
        AND NOT EXISTS (SELECT 1 FROM rental_applications WHERE listing_id = l.id
          AND status IN ('owner_approved','onboarded') AND id IS NOT ?)`).get(input.listingId, input.applicationId ?? null);
      const matching = !input.applicationId || db.prepare(`SELECT 1 FROM rental_applications
        WHERE id = ? AND listing_id = ? AND lead_id = ? AND status IN ('submitted','screening','owner_approved')`)
        .get(input.applicationId, input.listingId, input.leadId ?? null);
      if (clash || !available || !matching) return { conflict: true as const };

      const info = db
        .prepare(
          `INSERT INTO property_reservations (
             listing_id, application_id, lead_id, reserved_by, expires_at, status, notes, created_at, updated_at
           ) VALUES (?, ?, ?, ?, ?, 'active', ?, ?, ?)`
        )
        .run(
          input.listingId,
          input.applicationId ?? null,
          input.leadId ?? null,
          input.reservedBy,
          expiresAt,
          (input.notes || "").trim().slice(0, 300),
          nowIso,
          nowIso
        );

      db.prepare(
        "UPDATE rental_listings SET status = 'hold_pending_approval', updated_at = ? WHERE id = ?"
      ).run(nowIso, input.listingId);

      if (input.leadId) {
        db.prepare(
          "UPDATE crm_leads SET rental_stage = 'property_reserved', listing_id = ?, updated_at = ? WHERE id = ?"
        ).run(input.listingId, nowIso, input.leadId);
      }

      return { conflict: false as const, id: Number(info.lastInsertRowid) };
    });

    if (outcome.conflict) {
      return {
        ok: false,
        conflict: true,
        error: "This property is unavailable or the application does not match.",
      };
    }

    const row = db
      .prepare("SELECT * FROM property_reservations WHERE id = ? LIMIT 1")
      .get(outcome.id);
    return { ok: true, reservation: mapReservation(row!) };
  },

  releaseReservation(
    reservationId: number,
    nextStatus: "cancelled" | "expired",
    actorEmail: string
  ): boolean {
    const db = getDb();
    const row = db
      .prepare("SELECT * FROM property_reservations WHERE id = ? LIMIT 1")
      .get(reservationId);
    if (!row) return false;
    const nowIso = new Date().toISOString();
    inTransaction(() => {
      db.prepare(
        "UPDATE property_reservations SET status = ?, updated_at = ? WHERE id = ?"
      ).run(nextStatus, nowIso, reservationId);
      releaseUnusedHold(Number(row.listing_id), nowIso);
    });
    recordSecurityEvent({
      eventType: "admin_mutation",
      actor: actorEmail,
      target: `reservation:${reservationId}`,
      details: `Reservation marked ${nextStatus} and listing reopened`,
    });
    return true;
  },

  /**
   * Stage 09: Strict Deal Closure Gate.
   * Requires: owner-approved + verified application, signed leave_and_license agreement,
   * verified payment, and confirmed startDate.
   */
  closeRentalDeal(input: {
    applicationId: number;
    leadId: number;
    startDate: string;
    endDate?: string;
    adminEmail: string;
  }):
    | {
        ok: true;
        tenancyId: number;
        propertyId: number;
        handover: HandoverChecklistRecord;
        revenueSummary: { ibhanRevenueInr: number; ownerFundsInr: number };
        redirectedLeadsCount: number;
        initialPassword?: string;
      }
    | { ok: false; error: string } {
    const db = getDb();
    const app = db
      .prepare("SELECT * FROM rental_applications WHERE id = ? LIMIT 1")
      .get(input.applicationId);
    if (!app) return { ok: false, error: "Rental application not found." };
    if (Number(app.lead_id) !== input.leadId) {
      return { ok: false, error: "The selected application belongs to a different lead." };
    }
    if (String(app.status) !== "owner_approved") {
      return { ok: false, error: "Owner approval must be recorded before closing the deal." };
    }
    if (String(app.verification_status || "pending") !== "verified") {
      return { ok: false, error: "Tenant verification must be marked verified before closing." };
    }

    const signedAgreement = db
      .prepare(
        `SELECT id, monthly_fee, security_deposit FROM agreements
         WHERE (application_id = ? OR (application_id IS NULL AND lead_id = ?))
           AND template_type = 'leave_and_license'
           AND status = 'signed'
         ORDER BY id DESC LIMIT 1`
      )
      .get(input.applicationId, input.leadId) as
      | { id: number; monthly_fee?: number; security_deposit?: number }
      | undefined;
    if (!signedAgreement) {
      return { ok: false, error: "Signed Leave and License agreement is required before deal closure." };
    }

    const verifiedPayments = db
      .prepare(
        `SELECT agreement_id, amount_inr, recipient_type, purpose FROM payments
         WHERE lead_id = ? AND status = 'verified'`
      )
      .all(input.leadId);
    const pendingDeposit = db
      .prepare(
        `SELECT id, amount_inr FROM payments
         WHERE lead_id = ? AND purpose = 'security_deposit' AND status != 'verified'
         LIMIT 1`
      )
      .get(input.leadId) as { id?: number; amount_inr?: number } | undefined;
    let verifiedDepositForAgreement = 0;
    const hasVerifiedRentalSettlement = verifiedPayments.some((p) => {
      if (p.agreement_id !== signedAgreement.id) return false;
      const purpose = String(p.purpose || "");
      const okPurpose =
        purpose === "security_deposit" ||
        purpose === "initial_rent" ||
        purpose === "first_month_rent";
      if (okPurpose && purpose === "security_deposit") {
        verifiedDepositForAgreement += Number(p.amount_inr || 0);
      }
      return okPurpose;
    });
    if (pendingDeposit) {
      return {
        ok: false,
        error: `Security deposit payment (₹${Number(pendingDeposit.amount_inr || 0).toLocaleString("en-IN")}) is still unverified. Confirm it against the bank statement before closing.`,
      };
    }
    if (!hasVerifiedRentalSettlement) {
      return {
        ok: false,
        error: "A verified security deposit or first-month rent payment is required before deal closure (an onboarding fee alone cannot close a tenancy).",
      };
    }
    const requiredDeposit = Number(signedAgreement.security_deposit || 0);
    if (
      requiredDeposit > 0 &&
      verifiedDepositForAgreement > 0 &&
      verifiedDepositForAgreement < requiredDeposit
    ) {
      return {
        ok: false,
        error: `Verified security deposit (₹${verifiedDepositForAgreement.toLocaleString("en-IN")}) is less than the signed agreement deposit requirement (₹${requiredDeposit.toLocaleString("en-IN")}).`,
      };
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.startDate.trim())) {
      return { ok: false, error: "Enter a valid rental commencement date (YYYY-MM-DD)." };
    }

    let ibhanRevenueInr = 0;
    let ownerFundsInr = 0;
    for (const p of verifiedPayments) {
      const amt = Number(p.amount_inr || 0);
      if (String(p.recipient_type) === "owner") ownerFundsInr += amt;
      else ibhanRevenueInr += amt;
    }

    const onboarded = rentalApplicationsRepository.onboardApprovedTenant(
      input.applicationId,
      input.adminEmail,
      {
        startDate: input.startDate.trim(),
        endDate: input.endDate?.trim(),
      }
    );
    if (!onboarded.ok) return onboarded;

    const nowIso = new Date().toISOString();
    const listingId = Number(app.listing_id);

    // Update winning lead to Closed Won & stop prospecting follow-ups
    db.prepare(
      "UPDATE crm_leads SET stage = 'won', rental_stage = 'closed_won', next_action = 'Complete property handover', updated_at = ? WHERE id = ?"
    ).run(nowIso, input.leadId);

    const winningLeadRow = db
      .prepare("SELECT reference_id FROM crm_leads WHERE id = ? LIMIT 1")
      .get(input.leadId) as { reference_id?: string } | undefined;
    const winningLeadRef = String(winningLeadRow?.reference_id || "");
    if (winningLeadRef) {
      syncFormsFromLead(winningLeadRef, { stage: "won" }, nowIso);
      enqueueCrmSync({
        idempotencyKey: `lead-won-rental:${winningLeadRef}`,
        entityType: "crm_lead",
        entityRef: winningLeadRef,
        operation: "update",
        payload: {
          referenceId: winningLeadRef,
          partialUpdate: true,
          stage: "won",
        },
      });
    }

    db.prepare(
      "UPDATE crm_follow_up_tasks SET status = 'skipped' WHERE lead_id = ? AND status = 'pending'"
    ).run(input.leadId);

    db.prepare(
      "UPDATE property_reservations SET status = 'converted', updated_at = ? WHERE listing_id = ? AND status = 'active'"
    ).run(nowIso, listingId);

    // Redirect/close other open leads for the same rented listing
    const otherLeads = db
      .prepare(
        "SELECT id FROM crm_leads WHERE listing_id = ? AND id != ? AND stage NOT IN ('won', 'lost')"
      )
      .all(listingId, input.leadId);
    for (const other of otherLeads) {
      const otherId = Number(other.id);
      db.prepare(
        "UPDATE crm_leads SET rental_stage = 'nurturing', lost_reason = 'property_unavailable', next_action = 'Share alternative Joka rental flats', updated_at = ? WHERE id = ?"
      ).run(nowIso, otherId);
      db.prepare(
        `INSERT INTO crm_lead_activities (lead_id, actor, activity_type, summary, details_json, created_at)
         VALUES (?, 'system:closure', 'listing_rented_redirect', 'Target flat rented; lead moved to alternative-property follow-up', '{}', ?)`
      ).run(otherId, nowIso);
    }

    // Stage 10: Create Handover Checklist
    db.prepare(
      `INSERT OR IGNORE INTO handover_checklists (
         tenancy_id, property_id, created_at, updated_at
       ) VALUES (?, ?, ?, ?)`
    ).run(onboarded.tenancyId, onboarded.propertyId, nowIso, nowIso);

    const handoverRow = db
      .prepare("SELECT * FROM handover_checklists WHERE tenancy_id = ? LIMIT 1")
      .get(onboarded.tenancyId);

    // Queue closure confirmation email to tenant
    if (app.applicant_email) {
      enqueueAutomationJob({
        idempotencyKey: `deal-closed:${onboarded.tenancyId}`,
        eventType: "deal_closed",
        entityId: String(onboarded.tenancyId),
        channel: "email",
        recipient: String(app.applicant_email),
        payload: {
          subject: `Welcome to your new Joka home (Tenancy #${onboarded.tenancyId})`,
          text: [
            `Hello ${String(app.applicant_name)},`,
            `Your rental agreement and verified payments are complete, and your move-in starts on ${input.startDate.trim()}.`,
            `Our local coordinator will meet you for key handover, room inspection photos, and the electricity meter reading.`,
            `You can sign in to the Ibhan Resident Portal at ${SITE_CONFIG.siteUrl}/tenant-support once our team activates your move-in access.`,
            `Warm regards,`,
            SITE_CONFIG.brandName,
          ].join("\n"),
        },
      });
    }

    return {
      ok: true,
      tenancyId: onboarded.tenancyId,
      propertyId: onboarded.propertyId,
      handover: mapHandover(handoverRow!),
      revenueSummary: { ibhanRevenueInr, ownerFundsInr },
      redirectedLeadsCount: otherLeads.length,
      initialPassword: onboarded.initialPassword,
    };
  },

  /** Stage 10: Update property handover checklist; schedules 3-day feedback email on completion. */
  updateHandover(
    tenancyId: number,
    patch: {
      inspectionDone?: boolean;
      inventoryRecorded?: boolean;
      keysHandedOver?: boolean;
      meterReading?: string;
      documentsVerified?: boolean;
      tenantAcknowledged?: boolean;
      outstandingActions?: string;
    }
  ): HandoverChecklistRecord | null {
    const db = getDb();
    const existing = db
      .prepare("SELECT * FROM handover_checklists WHERE tenancy_id = ? LIMIT 1")
      .get(tenancyId);
    if (!existing) return null;

    const inspectionDone = patch.inspectionDone ?? Number(existing.inspection_done) === 1;
    const inventoryRecorded = patch.inventoryRecorded ?? Number(existing.inventory_recorded) === 1;
    const keysHandedOver = patch.keysHandedOver ?? Number(existing.keys_handed_over) === 1;
    const documentsVerified = patch.documentsVerified ?? Number(existing.documents_verified) === 1;
    const tenantAcknowledged = patch.tenantAcknowledged ?? Number(existing.tenant_acknowledged) === 1;
    const meterReading = (patch.meterReading ?? String(existing.meter_reading || "")).trim();
    const outstandingActions = (
      patch.outstandingActions ?? String(existing.outstanding_actions || "")
    ).trim();

    const allComplete =
      inspectionDone &&
      inventoryRecorded &&
      keysHandedOver &&
      documentsVerified &&
      tenantAcknowledged;
    const nowIso = new Date().toISOString();
    const completedAt = allComplete
      ? String(existing.completed_at || nowIso)
      : "";

    db.prepare(
      `UPDATE handover_checklists SET
         inspection_done = ?, inventory_recorded = ?, keys_handed_over = ?,
         meter_reading = ?, documents_verified = ?, tenant_acknowledged = ?,
         outstanding_actions = ?, completed_at = ?, updated_at = ?
       WHERE tenancy_id = ?`
    ).run(
      inspectionDone ? 1 : 0,
      inventoryRecorded ? 1 : 0,
      keysHandedOver ? 1 : 0,
      meterReading.slice(0, 80),
      documentsVerified ? 1 : 0,
      tenantAcknowledged ? 1 : 0,
      outstandingActions.slice(0, 500),
      completedAt,
      nowIso,
      tenancyId
    );

    // Schedule 3-day post-handover customer feedback request
    if (allComplete && !existing.completed_at) {
      const tenant = db
        .prepare(
          `SELECT u.email, u.full_name FROM tenancies t
           JOIN users u ON u.id = t.tenant_user_id
           WHERE t.id = ? LIMIT 1`
        )
        .get(tenancyId);
      if (tenant?.email) {
        const threeDaysLater = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString();
        enqueueAutomationJob({
          idempotencyKey: `handover-feedback:${tenancyId}`,
          eventType: "handover_completed",
          entityId: String(tenancyId),
          channel: "email",
          recipient: String(tenant.email),
          scheduledFor: threeDaysLater,
          payload: {
            subject: `How is your move-in going?`,
            text: [
              `Hello ${String(tenant.full_name)},`,
              `Now that you have settled in for a few days, we want to check that everything in the flat works as expected.`,
              `If any tap, lock, or appliance needs attention, log it directly in your Resident Portal: ${SITE_CONFIG.siteUrl}/tenant-support`,
              `Warm regards,`,
              SITE_CONFIG.brandName,
            ].join("\n"),
          },
        });
      }
    }

    const updated = db
      .prepare("SELECT * FROM handover_checklists WHERE tenancy_id = ? LIMIT 1")
      .get(tenancyId);
    return updated ? mapHandover(updated) : null;
  },

  /** Stage 11: Close lost lead with structured reason, release reservations, stop follow-ups. */
  closeLostLead(input: {
    leadId: number;
    reason: LostLeadReason;
    retainForNurturing?: boolean;
    actorEmail: string;
  }): { ok: true; stoppedTasks: number; releasedReservations: number } | { ok: false; error: string } {
    if (!LOST_LEAD_REASONS.includes(input.reason)) {
      return { ok: false, error: "Choose a valid lost lead reason." };
    }
    const db = getDb();
    const lead = db
      .prepare("SELECT id, reference_id, stage, whatsapp_consent FROM crm_leads WHERE id = ? LIMIT 1")
      .get(input.leadId);
    if (!lead) return { ok: false, error: "Lead not found." };

    const nowIso = new Date().toISOString();
    if (lead.stage === "won") return { ok: false, error: "A won lead cannot be marked lost." };
    const canNurture = Boolean(input.retainForNurturing && Number(lead.whatsapp_consent) === 1);
    const nextRentalStage: RentalPipelineStage = canNurture ? "nurturing" : "closed_lost";
    const leadRef = String(lead.reference_id || "");

    const counts = inTransaction(() => {
      db.prepare(
        `UPDATE crm_leads
         SET stage = 'lost', rental_stage = ?, lost_reason = ?, next_action = 'Closed', updated_at = ?
         WHERE id = ?`
      ).run(nextRentalStage, input.reason, nowIso, input.leadId);

      if (leadRef) {
        syncFormsFromLead(leadRef, { stage: "lost" }, nowIso);
        enqueueCrmSync({
          idempotencyKey: `lead-lost:${leadRef}:${Date.now()}`,
          entityType: "crm_lead",
          entityRef: leadRef,
          operation: "update",
          payload: {
            referenceId: leadRef,
            partialUpdate: true,
            stage: "lost",
            lostReason: input.reason,
          },
        });
      }

      const taskInfo = db
        .prepare(
          "UPDATE crm_follow_up_tasks SET status = 'skipped' WHERE lead_id = ? AND status = 'pending'"
        )
        .run(input.leadId);

      // Cancel any pending automated emails for this lead
      db.prepare(
        `UPDATE automation_jobs
         SET status = 'cancelled', updated_at = ?
         WHERE entity_id = (SELECT reference_id FROM crm_leads WHERE id = ?)
           AND status IN ('pending', 'retrying')`
      ).run(nowIso, input.leadId);

      // Withdraw any open applications by this lead and void un-signed agreements
      const openApps = db
        .prepare(
          `SELECT id, listing_id, status FROM rental_applications
           WHERE lead_id = ? AND status IN ('submitted', 'screening', 'owner_approved')`
        )
        .all(input.leadId) as Array<{ id: number; listing_id: number; status: string }>;
      if (openApps.length > 0) {
        db.prepare(
          `UPDATE rental_applications
           SET status = 'withdrawn', updated_at = ?
           WHERE lead_id = ? AND status IN ('submitted', 'screening', 'owner_approved')`
        ).run(nowIso, input.leadId);
        for (const appRow of openApps) {
          if (appRow.status === "owner_approved") {
            releaseUnusedHold(Number(appRow.listing_id), nowIso);
          }
        }
      }

      db.prepare(
        `UPDATE agreements
         SET status = 'voided', updated_at = ?
         WHERE lead_id = ? AND status = 'issued'`
      ).run(nowIso, input.leadId);

      // Release any active property reservations held by this lead
      const activeRes = db
        .prepare(
          "SELECT id, listing_id FROM property_reservations WHERE lead_id = ? AND status = 'active'"
        )
        .all(input.leadId);
      for (const r of activeRes) {
        db.prepare(
          "UPDATE property_reservations SET status = 'cancelled', updated_at = ? WHERE id = ?"
        ).run(nowIso, Number(r.id));
        releaseUnusedHold(Number(r.listing_id), nowIso);
      }

      db.prepare(
        `INSERT INTO crm_lead_activities (lead_id, actor, activity_type, summary, details_json, created_at)
         VALUES (?, ?, 'lead_closed_lost', ?, ?, ?)`
      ).run(
        input.leadId,
        input.actorEmail,
        `Closed lead (${input.reason}). Follow-ups stopped${canNurture ? "; retained for future matching with consent" : ""}.`,
        JSON.stringify({ reason: input.reason, canNurture: String(canNurture) }),
        nowIso
      );

      return {
        stoppedTasks: Number(taskInfo.changes || 0),
        releasedReservations: activeRes.length,
      };
    });

    return { ok: true, ...counts };
  },
};
