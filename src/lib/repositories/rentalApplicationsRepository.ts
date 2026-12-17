import { releaseUnusedHold } from "./listingAvailability";
import { randomBytes } from "node:crypto";
import { SITE_CONFIG } from "@/config/site";
import { generateReferenceId, normalizePhone, sqlPhoneTail10 } from "@/lib/api/validation";
import { createActivationToken } from "@/lib/auth/activation";
import { hashPassword } from "@/lib/auth/password";
import { enqueueAutomationJob } from "@/lib/automation/jobRunner";
import { captureAndAutomateLead } from "@/lib/crm/workflowEngine";
import { getDb, inTransaction } from "@/lib/db/client";
import { BUSINESS_RULES } from "@/lib/rules/businessRules";
import { recordSecurityEvent } from "@/lib/security/auditLog";

export interface RentalApplicationRecord {
  id: number;
  referenceId: string;
  listingId: number;
  propertyId: number | null;
  leadId: number | null;
  applicantName: string;
  applicantEmail: string;
  applicantPhone: string;
  occupantCount: number;
  occupation: string;
  desiredMoveIn: string;
  notes: string;
  status: "submitted" | "screening" | "owner_approved" | "rejected" | "withdrawn" | "onboarded";
  ownerDecisionBy: string;
  ownerDecisionAt: string;
  createdAt: string;
  updatedAt: string;
}

function mapRow(row: Record<string, unknown>): RentalApplicationRecord {
  return {
    id: Number(row.id),
    referenceId: String(row.reference_id),
    listingId: Number(row.listing_id),
    propertyId: row.property_id ? Number(row.property_id) : null,
    leadId: row.lead_id ? Number(row.lead_id) : null,
    applicantName: String(row.applicant_name),
    applicantEmail: String(row.applicant_email || ""),
    applicantPhone: String(row.applicant_phone),
    occupantCount: Number(row.occupant_count || 1),
    occupation: String(row.occupation || ""),
    desiredMoveIn: String(row.desired_move_in || ""),
    notes: String(row.notes || ""),
    status: String(row.status) as RentalApplicationRecord["status"],
    ownerDecisionBy: String(row.owner_decision_by || ""),
    ownerDecisionAt: String(row.owner_decision_at || ""),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export const rentalApplicationsRepository = {
  submitApplication(input: {
    listingSlug: string;
    applicantName: string;
    applicantEmail?: string;
    applicantPhone: string;
    occupantCount?: number;
    occupation?: string;
    desiredMoveIn?: string;
    notes?: string;
    attribution?: Record<string, string>;
  }): { ok: true; application: RentalApplicationRecord } | { ok: false; error: string } {
    const db = getDb();
    const listing = db
      .prepare(
        `SELECT id, property_id, title, locality, status, verified
         FROM rental_listings
         WHERE slug = ? LIMIT 1`
      )
      .get(input.listingSlug.trim());

    if (!listing || Number(listing.verified) !== 1 || String(listing.status) !== "published") {
      return {
        ok: false,
        error: "This rental flat is no longer accepting new applications.",
      };
    }

    const nowIso = new Date().toISOString();
    const referenceId = generateReferenceId("IBH-APP");
    const cleanPhone = normalizePhone(input.applicantPhone);
    const cleanEmail = (input.applicantEmail || "").trim().toLowerCase();
    const phoneDigits = cleanPhone.replace(/\D/g, "");
    const phoneTail = phoneDigits.length >= 10 ? phoneDigits.slice(-10) : phoneDigits;

     // Duplicate application prevention: block duplicate active application for same flat & applicant
     const duplicateApp = db
       .prepare(
         `SELECT reference_id
          FROM rental_applications
          WHERE listing_id = ?
            AND status IN ('submitted', 'owner_approved')
            AND (
              (? != '' AND LOWER(TRIM(applicant_email)) = ?)
              OR (? != '' AND ${sqlPhoneTail10("applicant_phone")} = ?)
            )
          ORDER BY id DESC LIMIT 1`
       )
       .get(Number(listing.id), cleanEmail, cleanEmail, phoneTail, phoneTail) as
      | { reference_id?: string }
      | undefined;
    if (duplicateApp?.reference_id) {
      return {
        ok: false,
        error: "An application is already pending. Please contact the Joka coordinator for help.",
      };
    }

    const cleanNotes = (input.notes || "").trim().slice(0, 4000);
    const cleanOccupation = (input.occupation || "").trim().slice(0, 200);
    const cleanMoveIn = (input.desiredMoveIn || "").trim().slice(0, 40);
    const occupantCount = Math.max(1, Math.min(12, Math.round(Number(input.occupantCount || 1))));

    const summaryPrefix = `Rental application ${referenceId} for ${String(listing.title)} (${occupantCount} occupant(s), ${cleanOccupation || "applicant"})`;
    const fullLeadNotes = cleanNotes ? `${summaryPrefix}\n\nApplicant notes: ${cleanNotes}` : summaryPrefix;

    let appId = 0;
    captureAndAutomateLead(
      {
        leadType: "rental_enquiry",
        persona: "prospective_tenant",
        sourcePage: `/rentals/${input.listingSlug.trim()}`,
        fullName: input.applicantName.trim(),
        phone: cleanPhone,
        email: cleanEmail,
        locality: String(listing.locality),
        notes: fullLeadNotes,
        metadata: {
          ...(input.attribution || {}),
          applicationRef: referenceId,
          listingSlug: input.listingSlug.trim(),
          desiredMoveIn: cleanMoveIn,
          occupantCount,
          occupation: cleanOccupation,
        },
      },
      {
        save() {
          const info = db
            .prepare(
              `INSERT INTO rental_applications (
                 reference_id, listing_id, property_id, applicant_name, applicant_email,
                 applicant_phone, occupant_count, occupation, desired_move_in, notes,
                 status, owner_decision_by, owner_decision_at, created_at, updated_at
               ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'submitted', '', '', ?, ?)`
            )
            .run(
              referenceId,
              Number(listing.id),
              listing.property_id ? Number(listing.property_id) : null,
              input.applicantName.trim().slice(0, 120),
              cleanEmail.slice(0, 160),
              cleanPhone,
              occupantCount,
              cleanOccupation,
              cleanMoveIn,
              cleanNotes,
              nowIso,
              nowIso
            );

          appId = Number(info.lastInsertRowid);
        },
        link(leadReference) {
          const lead = db.prepare("SELECT id FROM crm_leads WHERE reference_id = ?").get(leadReference);
          if (!lead) throw new Error("Rental lead was not saved.");
          db.prepare("UPDATE rental_applications SET lead_id = ? WHERE id = ?").run(lead.id, appId);
          db.prepare(
            "UPDATE crm_leads SET listing_id = ?, rental_stage = 'application_approval', updated_at = ? WHERE id = ?"
          ).run(listing.id, nowIso, lead.id);
        },
      }
    );

    return { ok: true, application: this.getById(appId)! };
  },

  getById(id: number): RentalApplicationRecord | null {
    const db = getDb();
    const row = db
      .prepare("SELECT * FROM rental_applications WHERE id = ? LIMIT 1")
      .get(id);
    return row ? mapRow(row) : null;
  },

  listAll(): RentalApplicationRecord[] {
    const db = getDb();
    return db
      .prepare("SELECT * FROM rental_applications ORDER BY id DESC LIMIT 100")
      .all()
      .map(mapRow);
  },

  /**
   * Owner (or Admin on behalf of owner) approves an applicant.
   * Immediately puts the listing into 'hold_pending_approval' to prevent conflicting commitments.
   */
  approveApplication(
    id: number,
    actorEmail: string
  ): { ok: true; application: RentalApplicationRecord } | { ok: false; error: string } {
    const existing = this.getById(id);
    if (!existing) return { ok: false, error: "Application not found." };
    if (existing.status === "owner_approved") {
      return { ok: true, application: existing };
    }

    const db = getDb();
    const nowIso = new Date().toISOString();
    const approved = inTransaction(() => {
      const available = db.prepare(`
        SELECT 1 FROM rental_applications a JOIN rental_listings l ON l.id = a.listing_id
        WHERE a.id = ? AND a.status IN ('submitted','screening')
          AND l.verified = 1 AND l.status IN ('published','hold_pending_approval')
          AND NOT EXISTS (SELECT 1 FROM rental_applications b WHERE b.listing_id = l.id
                          AND b.status IN ('owner_approved','onboarded'))
          AND NOT EXISTS (SELECT 1 FROM property_reservations r WHERE r.listing_id = l.id
                          AND r.status = 'active' AND r.expires_at > ?
                          AND (r.lead_id IS NOT a.lead_id OR (r.application_id IS NOT NULL AND r.application_id != a.id)))
      `).get(id, nowIso);
      if (!available) return false;
      db.prepare(
        `UPDATE rental_applications
         SET status = 'owner_approved', owner_decision_by = ?, owner_decision_at = ?, updated_at = ?
         WHERE id = ?`
      ).run(actorEmail, nowIso, nowIso, id);

      db.prepare(
        "UPDATE rental_listings SET status = 'hold_pending_approval', updated_at = ? WHERE id = ?"
      ).run(nowIso, existing.listingId);
      return true;
    });
    if (!approved) return { ok: false, error: "This application or listing is no longer available for approval." };

    if (existing.applicantEmail) {
      enqueueAutomationJob({
        idempotencyKey: `app-approved:${existing.referenceId}`,
        eventType: "rental_application_approved",
        entityId: existing.referenceId,
        channel: "email",
        recipient: existing.applicantEmail,
        payload: {
          subject: `Your rental application is approved (${existing.referenceId})`,
          text: [
            `Hello ${existing.applicantName},`,
            `Good news. The flat owner has approved your rental application (${existing.referenceId}).`,
            `Our Joka team is preparing your Leave and License agreement and move-in checklist now.`,
            `Warm regards,`,
            SITE_CONFIG.brandName,
          ].join("\n"),
        },
      });
    }

    return { ok: true, application: this.getById(id)! };
  },

  rejectApplication(id: number, actorEmail: string): RentalApplicationRecord | null {
    const existing = this.getById(id);
    if (!existing) return null;
    const db = getDb();
    const nowIso = new Date().toISOString();
    return inTransaction(() => {
      const result = db.prepare(
        `UPDATE rental_applications
         SET status = 'rejected', owner_decision_by = ?, owner_decision_at = ?, updated_at = ?
         WHERE id = ? AND status IN ('submitted','screening','owner_approved')`
      ).run(actorEmail, nowIso, nowIso, id);
      if (!result.changes) return null;
      if (existing.status === "owner_approved") releaseUnusedHold(existing.listingId, nowIso);
      return this.getById(id);
    });
  },

  withdrawApplication(
    id: number,
    actorEmail: string,
    notes = ""
  ): RentalApplicationRecord | null {
    const existing = this.getById(id);
    if (!existing) return null;
    const db = getDb();
    const nowIso = new Date().toISOString();
    return inTransaction(() => {
      const updatedNotes = notes.trim()
        ? `${existing.notes ? `${existing.notes}\n` : ""}Withdrawn (${actorEmail}): ${notes.trim()}`.slice(0, 4000)
        : existing.notes;
      const result = db
        .prepare(
          `UPDATE rental_applications
           SET status = 'withdrawn', notes = ?, updated_at = ?
           WHERE id = ? AND status IN ('submitted', 'screening', 'owner_approved')`
        )
        .run(updatedNotes, nowIso, id);
      if (!result.changes) return null;

      if (existing.status === "owner_approved") {
        releaseUnusedHold(existing.listingId, nowIso);
      }
      db.prepare(
        `UPDATE agreements
         SET status = 'voided', updated_at = ?
         WHERE (application_id = ? OR (? IS NOT NULL AND lead_id = ?))
           AND template_type = 'leave_and_license'
           AND status = 'issued'`
      ).run(nowIso, id, existing.leadId, existing.leadId);

      db.prepare(
        `UPDATE automation_jobs
         SET status = 'cancelled', updated_at = ?
         WHERE entity_id = ? AND status IN ('pending', 'retrying')`
      ).run(nowIso, existing.referenceId);

      return this.getById(id);
    });
  },

  /**
   * Caller owns the transaction so close, handover and onboarding commit together.
   * Onboards an owner-approved tenant:
   * - Creates/reuses tenant user account + Resident Portal login
   * - Creates active tenancy record linked to property
   * - Marks application 'onboarded' and listing 'rented'
   */
  onboardApprovedTenant(
    id: number,
    adminEmail: string,
    leaseDates?: {
      startDate?: string;
      endDate?: string;
      overrideReason?: string;
    }
  ):
    | {
        ok: true;
        tenantUserId: number;
        tenancyId: number;
        propertyId: number;
        initialPassword?: string;
      }
    | { ok: false; error: string } {
    const existing = this.getById(id);
    if (!existing) return { ok: false, error: "Application not found." };
    if (existing.status === "onboarded") {
      return {
        ok: false,
        error: "Tenant is already onboarded for this application.",
      };
    }
    if (existing.status !== "owner_approved") {
      return {
        ok: false,
        error: "Only an owner-approved application can be onboarded into a tenancy.",
      };
    }

    const db = getDb();
    const rawApp = db
      .prepare("SELECT verification_status, lead_id FROM rental_applications WHERE id = ? LIMIT 1")
      .get(id) as { verification_status?: string; lead_id?: number | null } | undefined;
    const resolvedLeadId = rawApp?.lead_id ? Number(rawApp.lead_id) : null;

    // Unified prerequisite gate: both /onboard and /close enforce verification,
    // signed Leave & License agreement, and verified deposit unless an audited override is given.
    const cleanOverride = (leaseDates?.overrideReason || "").trim();
    const verifiedOk = String(rawApp?.verification_status || "pending") === "verified";
    const signedAgreement = resolvedLeadId
      ? db
        .prepare(
          `SELECT id FROM agreements
           WHERE lead_id = ? AND template_type = 'leave_and_license' AND status = 'signed'
           ORDER BY id DESC LIMIT 1`
        )
        .get(resolvedLeadId)
      : null;
    const verifiedSettlement = resolvedLeadId
      ? db
        .prepare(
          `SELECT id FROM payments
           WHERE lead_id = ? AND agreement_id = ? AND purpose IN ('security_deposit', 'initial_rent', 'first_month_rent') AND status = 'verified'
           LIMIT 1`
        )
        .get(resolvedLeadId, signedAgreement?.id ?? null)
      : null;
    const pendingDeposit = resolvedLeadId
      ? db
        .prepare(
          `SELECT id FROM payments
           WHERE lead_id = ? AND purpose = 'security_deposit' AND status != 'verified'
           LIMIT 1`
        )
        .get(resolvedLeadId)
      : null;

    if (!verifiedOk || !signedAgreement || !verifiedSettlement || pendingDeposit) {
      if (cleanOverride.length < 8) {
        return {
          ok: false,
          error:
            "Onboarding requires verified tenant documents, a signed Leave & License agreement, and a verified security deposit (or an audited override reason of at least 8 characters).",
        };
      }
      recordSecurityEvent({
        eventType: "admin_mutation",
        actor: adminEmail,
        target: `application:${id}:override`,
        details: `Audited onboarding gate override: ${cleanOverride.slice(0, 200)}`,
      });
    }

    const listing = db
      .prepare("SELECT * FROM rental_listings WHERE id = ? LIMIT 1")
      .get(existing.listingId);
    if (!listing) return { ok: false, error: "Linked rental listing not found." };

    const available = db.prepare(`
      SELECT 1 FROM rental_applications a JOIN rental_listings l ON l.id = a.listing_id
      WHERE a.id = ? AND a.status = 'owner_approved' AND l.status = 'hold_pending_approval'
        AND NOT EXISTS (SELECT 1 FROM tenancies t WHERE t.property_id = COALESCE(a.property_id,l.property_id)
                        AND t.status IN ('active','scheduled'))
    `).get(id);
    if (!available) return { ok: false, error: "This property or application is already committed or unavailable." };
    const now = new Date();
    const nowIso = now.toISOString();
    const email =
      existing.applicantEmail || `tenant.${existing.id}@ibhan.local`;

    const startDate = leaseDates?.startDate || nowIso.slice(0, 10);
    const todayIso = nowIso.slice(0, 10);
    const tenancyStatus = startDate > todayIso ? "scheduled" : "active";
    const validDate = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value)
      && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
    if (!validDate(startDate)) return { ok: false, error: "Enter a valid lease start date." };
    const end = new Date(Date.parse(startDate) + 330 * 24 * 60 * 60 * 1000);
    const endDate = leaseDates?.endDate || end.toISOString().slice(0, 10);

    if (!validDate(endDate) || endDate <= startDate) return { ok: false, error: "Enter an end date after the start date." };

    let tenantUserId: number;
    let initialPassword: string | undefined;
    const foundUser = db
      .prepare("SELECT id, role, active FROM users WHERE email = ? LIMIT 1")
      .get(email);
    if (foundUser && (foundUser.role !== "tenant" || !foundUser.active)) {
      return { ok: false, error: "This email belongs to an inactive account or another role." };
    }
    if (foundUser?.id) {
      tenantUserId = Number(foundUser.id);
    } else {
      initialPassword = randomBytes(8).toString("hex");
      const uInfo = db
        .prepare(
          `INSERT INTO users (
             email, phone, full_name, role, property_reference, password_hash, active, created_at
           ) VALUES (?, ?, ?, 'tenant', ?, ?, 1, ?)`
        )
        .run(
          email,
          existing.applicantPhone,
          existing.applicantName,
          `${String(listing.title)}, ${String(listing.locality)}`,
          hashPassword(initialPassword),
          nowIso
        );
      tenantUserId = Number(uInfo.lastInsertRowid);
      if (BUSINESS_RULES.automation.sendAccountActivationEmail && !email.endsWith("@ibhan.local")) {
        const { token } = createActivationToken(tenantUserId);
        const activateUrl = `${SITE_CONFIG.siteUrl}/activate/${encodeURIComponent(token)}`;
        enqueueAutomationJob({
          idempotencyKey: `tenant-activate:${tenantUserId}:${existing.referenceId}`,
          eventType: "account_activation",
          entityId: existing.referenceId,
          channel: "email",
          recipient: email,
          payload: {
            subject: `Activate your Ibhan Resident Support Portal`,
            text: [
              `Hello ${existing.applicantName},`,
              `Welcome to ${String(listing.title)} (${String(listing.locality)}).`,
              `Set your own secure password for the Resident Support Portal (valid for 7 days): ${activateUrl}`,
              `Warm regards,`,
              SITE_CONFIG.brandName,
            ].join("\n"),
          },
        });
      }
    }

    let propertyId = existing.propertyId || (listing.property_id ? Number(listing.property_id) : 0);
    if (!propertyId) {
      const code = `RENT-${String(listing.id).padStart(4, "0")}-${randomBytes(2).toString("hex").toUpperCase()}`;
      const pInfo = db
        .prepare(
          `INSERT INTO properties (
             code, society, locality, unit_number, configuration,
             service_package, visit_frequency, status, created_at, updated_at
           ) VALUES (?, ?, ?, '', ?, 'rental_management', 'quarterly', 'active', ?, ?)`
        )
        .run(
          code,
          String(listing.society),
          String(listing.locality),
          String(listing.configuration),
          nowIso,
          nowIso
        );
      propertyId = Number(pInfo.lastInsertRowid);
      db.prepare("UPDATE rental_listings SET property_id = ? WHERE id = ?").run(
        propertyId,
        existing.listingId
      );
    }

    // A signed agreement freezes the terms even if an offer changes later.
    const terms = resolvedLeadId ? db.prepare(`
      SELECT monthly_fee, security_deposit FROM agreements
      WHERE lead_id = ? AND template_type = 'leave_and_license' AND status = 'signed'
      ORDER BY id DESC LIMIT 1
    `).get(resolvedLeadId) : null;
    const acceptedOffer = resolvedLeadId
      ? (db
          .prepare(
            `SELECT proposed_rent, proposed_deposit
             FROM rental_offers
             WHERE listing_id = ? AND lead_id = ? AND status = 'accepted'
             ORDER BY id DESC LIMIT 1`
          )
          .get(existing.listingId, resolvedLeadId) as
          | { proposed_rent?: number; proposed_deposit?: number }
          | undefined)
      : undefined;
    const agreedRent =
      acceptedOffer && Number(acceptedOffer.proposed_rent || 0) > 0
        ? Number(acceptedOffer.proposed_rent)
        : Number(listing.monthly_rent || 0);
    const agreedDeposit =
      acceptedOffer && Number(acceptedOffer.proposed_deposit || 0) > 0
        ? Number(acceptedOffer.proposed_deposit)
        : Number(listing.security_deposit || 0);

    const tInfo = db
      .prepare(
        `INSERT INTO tenancies (
           property_id, tenant_user_id, monthly_rent, security_deposit,
           start_date, end_date, status, created_at, updated_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        propertyId,
        tenantUserId,
        Number(terms?.monthly_fee ?? agreedRent),
        Number(terms?.security_deposit ?? agreedDeposit),
        startDate,
        endDate,
        tenancyStatus,
        nowIso,
        nowIso
      );

    if (resolvedLeadId) {
      db.prepare(
        "UPDATE crm_leads SET stage = 'won', rental_stage = 'closed_won', next_action = 'Complete property handover', updated_at = ? WHERE id = ?"
      ).run(nowIso, resolvedLeadId);
      db.prepare(
        "UPDATE crm_follow_up_tasks SET status = 'completed' WHERE lead_id = ? AND status = 'pending'"
      ).run(resolvedLeadId);
    }

    db.prepare(
      `INSERT OR IGNORE INTO property_stakeholders (
         property_id, user_id, stakeholder_role, can_approve_expenses, active, created_at
       ) VALUES (?, ?, 'active_tenant', 0, 1, ?)`
    ).run(propertyId, tenantUserId, nowIso);

    db.prepare(
      "UPDATE rental_applications SET status = 'onboarded', property_id = ?, updated_at = ? WHERE id = ?"
    ).run(propertyId, nowIso, id);

    db.prepare(
      "UPDATE rental_listings SET status = 'rented', updated_at = ? WHERE id = ?"
    ).run(nowIso, existing.listingId);

    recordSecurityEvent({
      eventType: "admin_mutation",
      actor: adminEmail,
      target: `tenancy:${Number(tInfo.lastInsertRowid)}`,
      details: `Onboarded tenant ${existing.applicantName} for listing #${existing.listingId}`,
    });

    return {
      ok: true,
      tenantUserId,
      tenancyId: Number(tInfo.lastInsertRowid),
      propertyId,
      initialPassword,
    };
  },
};
