import { randomBytes } from "node:crypto";
import { SITE_CONFIG } from "@/config/site";
import { createActivationToken } from "@/lib/auth/activation";
import { hashPassword } from "@/lib/auth/password";
import { enqueueAutomationJob } from "@/lib/automation/jobRunner";
import { syncFormsFromLead } from "@/lib/crm/statusSync";
import { getDb, inTransaction } from "@/lib/db/client";
import { enqueueCrmSync } from "@/lib/integrations/crmOutbox";
import { BUSINESS_RULES } from "@/lib/rules/businessRules";
import { recordSecurityEvent } from "@/lib/security/auditLog";
import { ownerConsentsRepository } from "@/lib/repositories/ownerConsentsRepository";
import { findOrCreateOwnerUser } from "@/lib/repositories/stakeholdersRepository";

export interface OnboardingTaskRecord {
  id: number;
  propertyId: number;
  leadId: number | null;
  title: string;
  status: "pending" | "completed";
  completedBy: string;
  completedAt: string;
  createdAt: string;
  taskKey: string;
  requiredEvidence: EvidenceKind;
  evidenceCategory: string;
  evidenceDocumentId: number | null;
  evidenceNote: string;
}

export type EvidenceKind = "document" | "photo" | "note";

/**
 * Each item names the proof that closes it. A document or photo must already be
 * in this flat's vault under the stated category; a note must say what was done.
 * These stand in for physical checks, so a click alone never closes them.
 */
export const DEFAULT_ONBOARDING_TASKS: ReadonlyArray<{
  key: string;
  title: string;
  evidence: EvidenceKind;
  category?: string;
}> = [
  { key: "ownership_proof", title: "Verify proof of ownership (sale deed, mutation record or tax bill)", evidence: "document", category: "ownership_proof" },
  { key: "owner_id", title: "Verify photo ID for every title holder", evidence: "document", category: "owner_id" },
  { key: "bank_mandate", title: "Record the owner's bank or NRO account for rent (cancelled cheque or bank letter)", evidence: "document", category: "bank_mandate" },
  { key: "keys", title: "Collect flat keys and issue signed key custody receipt", evidence: "document", category: "key_custody_receipt" },
  { key: "society_letter", title: "Receive owner gate authorisation letter for the society office", evidence: "document", category: "society_authorisation" },
  { key: "baseline_inspection", title: "Complete baseline room-by-room photo inspection and meter reading", evidence: "photo", category: "inspection_photo" },
  { key: "welcome_pack", title: "Send Owner Welcome Pack and monthly visit schedule", evidence: "note" },
];

const MIN_NOTE_LENGTH = 10;

interface FlatToCreate {
  society: string;
  unitNumber: string;
  floor: string;
  configuration: string;
  carpetAreaSqft: number;
  rental: boolean;
  leadFlatId: number | null;
}

export const onboardingRepository = {
  /**
   * Converts a qualified lead into an active Owner user + Property + Onboarding Checklist
   * without duplicate data entry.
   * HARD GATE: requires a signed agreement AND a verified payment, unless an admin
   * provides an explicit overrideReason (recorded in security_audit_logs).
   */
  convertLeadToOwner(input: {
    leadId: number;
    unitNumber?: string;
    servicePackage?: string;
    visitFrequency?: string;
    adminEmail: string;
    overrideReason?: string;
  }):
    | {
        ok: true;
        propertyId: number;
        propertyIds: number[];
        ownerUserId: number;
        initialPassword?: string;
        tasks: OnboardingTaskRecord[];
      }
    | { ok: false; error: string } {
    const db = getDb();
    const lead = db
      .prepare("SELECT * FROM crm_leads WHERE id = ? LIMIT 1")
      .get(input.leadId);
    if (!lead) {
      return { ok: false, error: "Lead not found." };
    }

    if (lead.converted_property_id && lead.converted_user_id) {
      const propId = Number(lead.converted_property_id);
      const ownerId = Number(lead.converted_user_id);
      const cleanUnit = (input.unitNumber || "").trim().slice(0, 60);
      if (cleanUnit) {
        db.prepare(
          "UPDATE properties SET unit_number = ?, updated_at = ? WHERE id = ? AND unit_number = ''"
        ).run(cleanUnit, new Date().toISOString(), propId);
      }
      // If user was auto-converted and hasn't activated yet, allow explicit /convert call to hand back an initial password
      let initialPassword: string | undefined;
      const userRow = db
        .prepare("SELECT password_set_by_staff FROM users WHERE id = ? LIMIT 1")
        .get(ownerId) as { password_set_by_staff?: number } | undefined;
      if (userRow && Number(userRow.password_set_by_staff || 0) === 0) {
        initialPassword = randomBytes(8).toString("hex");
        db.prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(
          hashPassword(initialPassword),
          ownerId
        );
      }
      const propIds = db
        .prepare(
          `SELECT DISTINCT property_id FROM onboarding_tasks WHERE lead_id = ?
           UNION SELECT ? ORDER BY 1`
        )
        .all(input.leadId, propId)
        .map((r) => Number(r.property_id));
      return {
        ok: true,
        propertyId: propId,
        propertyIds: propIds,
        ownerUserId: ownerId,
        initialPassword,
        tasks: propIds.flatMap((id) => this.listTasksByProperty(id)),
      };
    }

    const signedAgreement = db
      .prepare("SELECT id, reference_id, repair_approval_limit_inr FROM agreements WHERE lead_id = ? AND template_type = 'property_management' AND status = 'signed' ORDER BY id DESC LIMIT 1")
      .get(input.leadId);
    const verifiedPayment = db
      .prepare("SELECT id FROM payments WHERE lead_id = ? AND agreement_id = ? AND purpose = 'onboarding_fee' AND status = 'verified' LIMIT 1")
      .get(input.leadId, signedAgreement?.id ?? null);

    const override = (input.overrideReason || "").trim();
    if ((!signedAgreement || !verifiedPayment) && !override) {
      return {
        ok: false,
        error:
          "Onboarding is locked until the agreement is signed and payment is verified on the bank statement (or record an authorised admin exception reason).",
      };
    }

    const result = inTransaction(() => {
      const nowIso = new Date().toISOString();
      const email =
        String(lead.email || "").trim().toLowerCase() ||
        `owner.${input.leadId}@ibhan.local`;

      let ownerUserId: number;
      let initialPassword: string | undefined;

      const existingUser = db
        .prepare("SELECT id, role, active FROM users WHERE email = ? LIMIT 1")
        .get(email);
      if (existingUser && (existingUser.role !== "owner" || !existingUser.active)) {
        return null;
      }
      if (existingUser?.id) {
        ownerUserId = Number(existingUser.id);
      } else {
        initialPassword = randomBytes(8).toString("hex");
        const uInfo = db
          .prepare(
            `INSERT INTO users (
               email, phone, full_name, role, property_reference, password_hash, active, created_at
             ) VALUES (?, ?, ?, 'owner', ?, ?, 1, ?)`
          )
          .run(
            email,
            String(lead.phone),
            String(lead.full_name),
            String(lead.locality),
            hashPassword(initialPassword),
            nowIso
          );
        ownerUserId = Number(uInfo.lastInsertRowid);
      }

      // Flats come from the signed mandate's schedule, else from the lead's flat list,
      // else (older leads) one flat described by the lead itself.
      const scheduled = signedAgreement
        ? db
            .prepare(
              `SELECT ap.lead_flat_id, ap.scope, ap.carpet_area_sqft, lf.society, lf.unit_number, lf.floor, lf.configuration
               FROM agreement_properties ap LEFT JOIN lead_flats lf ON lf.id = ap.lead_flat_id
               WHERE ap.agreement_id = ? ORDER BY ap.id ASC`
            )
            .all(signedAgreement.id)
        : db
            .prepare(
              `SELECT id AS lead_flat_id, scope, carpet_area_sqft, society, unit_number, floor, configuration
               FROM lead_flats WHERE lead_id = ? ORDER BY id ASC`
            )
            .all(input.leadId);
      const flats: FlatToCreate[] = scheduled.length
        ? scheduled.map((r) => ({
            society: String(r.society || String(lead.locality).split(",")[0].trim()),
            unitNumber: String(r.unit_number || ""),
            floor: String(r.floor || ""),
            configuration: String(r.configuration || ""),
            carpetAreaSqft: Number(r.carpet_area_sqft || 0),
            rental: String(r.scope) !== "care",
            leadFlatId: r.lead_flat_id ? Number(r.lead_flat_id) : null,
          }))
        : [
            {
              society: String(lead.locality).split(",")[0].trim(),
              unitNumber: (input.unitNumber || "").trim().slice(0, 60),
              floor: "",
              configuration: String(lead.configuration || "").slice(0, 60),
              carpetAreaSqft: 0,
              rental: false,
              leadFlatId: null,
            },
          ];

      const coOwners = signedAgreement
        ? db
            .prepare("SELECT full_name, email, phone FROM agreement_signers WHERE agreement_id = ? AND signed_at != ''")
            .all(signedAgreement.id)
        : [];
      const coOwnerIds: number[] = [];
      for (const c of coOwners) {
        const found = findOrCreateOwnerUser({
          email: String(c.email),
          fullName: String(c.full_name),
          phone: String(c.phone || ""),
          propertyLabel: String(lead.locality),
        });
        if (found) coOwnerIds.push(found.userId);
      }

      const agreementRef = signedAgreement
        ? String(db.prepare("SELECT reference_id FROM agreements WHERE id = ?").get(signedAgreement.id)?.reference_id || "")
        : "";
      const insertStakeholder = db.prepare(
        `INSERT OR IGNORE INTO property_stakeholders (
           property_id, user_id, stakeholder_role, can_approve_expenses, active, created_at
         ) VALUES (?, ?, ?, ?, 1, ?)`
      );
      const insertTask = db.prepare(
        `INSERT INTO onboarding_tasks (
           property_id, lead_id, title, status, completed_by, completed_at, created_at,
           task_key, required_evidence, evidence_category
         ) VALUES (?, ?, ?, 'pending', '', '', ?, ?, ?, ?)`
      );
      const propertyIds: number[] = [];
      for (const flat of flats) {
        const code = `PROP-${String(input.leadId).padStart(4, "0")}-${randomBytes(2).toString("hex").toUpperCase()}`;
        const pInfo = db
          .prepare(
            `INSERT INTO properties (
               code, society, locality, unit_number, configuration,
               service_package, visit_frequency, status, created_at, updated_at,
               floor, carpet_area_sqft, rental_scope
             ) VALUES (?, ?, ?, ?, ?, ?, ?, 'onboarding', ?, ?, ?, ?, ?)`
          )
          .run(
            code,
            flat.society,
            String(lead.locality),
            flat.unitNumber,
            flat.configuration,
            (input.servicePackage || (flat.rental ? "rental_management" : "vacant_care")).slice(0, 60),
            (input.visitFrequency || "monthly").slice(0, 40),
            nowIso,
            nowIso,
            flat.floor,
            flat.carpetAreaSqft,
            flat.rental ? 1 : 0
          );
        const propertyId = Number(pInfo.lastInsertRowid);
        propertyIds.push(propertyId);

        insertStakeholder.run(propertyId, ownerUserId, "primary_owner", 1, nowIso);
        const repairLimit = Number(signedAgreement?.repair_approval_limit_inr || 0);
        if (repairLimit > 0) {
          db.prepare(
            "UPDATE properties SET repair_approval_limit_inr = ?, repair_limit_agreement_ref = ? WHERE id = ?"
          ).run(repairLimit, String(signedAgreement?.reference_id || ""), propertyId);
        }
        for (const coOwnerId of coOwnerIds) insertStakeholder.run(propertyId, coOwnerId, "co_owner", 1, nowIso);
        if (lead.assigned_agent_id) {
          insertStakeholder.run(propertyId, Number(lead.assigned_agent_id), "assigned_agent", 0, nowIso);
        }
        if (flat.leadFlatId) {
          db.prepare("UPDATE lead_flats SET property_id = ? WHERE id = ?").run(propertyId, flat.leadFlatId);
        }
        // The signed mandate is the owner's authority to rent the flats it marks for rental.
        if (flat.rental && signedAgreement) {
          ownerConsentsRepository.recordRentalAuthority({
            source: "mandate",
            agreementReference: agreementRef,
            ownerUserId,
            ownerName: String(lead.full_name),
            propertyId,
            recordedBy: input.adminEmail,
          });
        }
        for (const task of DEFAULT_ONBOARDING_TASKS) {
          insertTask.run(propertyId, input.leadId, task.title, nowIso, task.key, task.evidence, task.category ?? "");
        }
      }
      const propertyId = propertyIds[0];
      const code = String(db.prepare("SELECT code FROM properties WHERE id = ?").get(propertyId)?.code || "");

      db.prepare(
        `UPDATE crm_leads
         SET stage = 'won', converted_user_id = ?, converted_property_id = ?, updated_at = ?
         WHERE id = ?`
      ).run(ownerUserId, propertyId, nowIso, input.leadId);

      const leadRef = String(lead.reference_id || "");
      if (leadRef) {
        syncFormsFromLead(leadRef, { stage: "won" }, nowIso);
        enqueueCrmSync({
          idempotencyKey: `lead-won-owner:${leadRef}`,
          entityType: "crm_lead",
          entityRef: leadRef,
          operation: "update",
          payload: {
            referenceId: leadRef,
            partialUpdate: true,
            stage: "won",
          },
        });
      }

      db.prepare(
        "UPDATE agreements SET property_id = ?, updated_at = ? WHERE lead_id = ? AND property_id IS NULL"
      ).run(propertyId, nowIso, input.leadId);
      db.prepare(
        "UPDATE payments SET property_id = ?, updated_at = ? WHERE lead_id = ? AND property_id IS NULL"
      ).run(propertyId, nowIso, input.leadId);


      db.prepare(
        `INSERT INTO crm_lead_activities (lead_id, actor, activity_type, summary, details_json, created_at)
         VALUES (?, ?, 'owner_onboarded', ?, ?, ?)`
      ).run(
        input.leadId,
        input.adminEmail,
        `Converted lead to Owner account #${ownerUserId} and ${propertyIds.length} propert${propertyIds.length === 1 ? "y" : "ies"} (${code}${propertyIds.length > 1 ? ", ..." : ""})${override ? ` (admin exception: ${override})` : ""}`,
        JSON.stringify({ propertyId: String(propertyId), propertyIds, ownerUserId: String(ownerUserId) }),
        nowIso
      );

      if (override) {
        recordSecurityEvent({
          eventType: "admin_mutation",
          actor: input.adminEmail,
          target: `onboarding_override:lead_${input.leadId}`,
          details: `Onboarding gate bypassed with reason: ${override.slice(0, 250)}`,
        });
      }

      if (initialPassword && BUSINESS_RULES.automation.sendAccountActivationEmail && !email.endsWith("@ibhan.local")) {
        const { token } = createActivationToken(ownerUserId);
        const activateUrl = `${SITE_CONFIG.siteUrl}/activate/${encodeURIComponent(token)}`;
        enqueueAutomationJob({
          idempotencyKey: `owner-activate:${ownerUserId}:${propertyId}`,
          eventType: "account_activation",
          entityId: String(lead.reference_id || `lead-${input.leadId}`),
          channel: "email",
          recipient: email,
          payload: {
            subject: `Activate your Ibhan Owner Portal (${code})`,
            text: [
              `Hello ${String(lead.full_name)},`,
              `Your property (${code}, ${String(lead.locality)}) is now onboarded with Ibhan Property Management.`,
              `Set your own secure password here (valid for 7 days): ${activateUrl}`,
              `Warm regards,`,
              SITE_CONFIG.brandName,
            ].join("\n"),
          },
        });
      }

      return { propertyId, propertyIds, ownerUserId, initialPassword };
    });

    if (!result) return { ok: false, error: "This email belongs to an inactive account or a different role." };
    return {
      ok: true,
      propertyId: result.propertyId,
      propertyIds: result.propertyIds,
      ownerUserId: result.ownerUserId,
      initialPassword: result.initialPassword,
      tasks: result.propertyIds.flatMap((id) => this.listTasksByProperty(id)),
    };
  },

  listTasksByProperty(propertyId: number): OnboardingTaskRecord[] {
    const db = getDb();
    return db
      .prepare("SELECT * FROM onboarding_tasks WHERE property_id = ? ORDER BY id ASC")
      .all(propertyId)
      .map((row) => ({
        id: Number(row.id),
        propertyId: Number(row.property_id),
        leadId: row.lead_id ? Number(row.lead_id) : null,
        title: String(row.title),
        status: String(row.status) as "pending" | "completed",
        completedBy: String(row.completed_by || ""),
        completedAt: String(row.completed_at || ""),
        createdAt: String(row.created_at),
        taskKey: String(row.task_key || ""),
        requiredEvidence: (String(row.required_evidence || "note") as EvidenceKind),
        evidenceCategory: String(row.evidence_category || ""),
        evidenceDocumentId: row.evidence_document_id ? Number(row.evidence_document_id) : null,
        evidenceNote: String(row.evidence_note || ""),
      }));
  },

  completeTask(
    taskId: number,
    adminEmail: string,
    evidence: { documentId?: number; note?: string } = {}
  ):
    | { ok: true; task: OnboardingTaskRecord; propertyActivated: boolean }
    | { ok: false; status: number; error: string } {
    const db = getDb();
    const row = db
      .prepare("SELECT * FROM onboarding_tasks WHERE id = ? LIMIT 1")
      .get(taskId);
    if (!row) return { ok: false, status: 404, error: "Onboarding task not found." };
    const propertyId = Number(row.property_id);
    if (String(row.status) === "completed") {
      return { ok: false, status: 409, error: "This item is already complete." };
    }

    const kind = String(row.required_evidence || "note") as EvidenceKind;
    const category = String(row.evidence_category || "");
    const note = String(evidence.note || "").trim().slice(0, 500);
    let documentId: number | null = null;
    if (kind === "document" || kind === "photo") {
      const doc = evidence.documentId
        ? db
            .prepare(
              `SELECT id FROM property_documents
               WHERE id = ? AND property_id = ? AND (? = '' OR category = ?)`
            )
            .get(Number(evidence.documentId), propertyId, category, category)
        : null;
      if (!doc) {
        return {
          ok: false,
          status: 400,
          error: `Upload the ${category.replace(/_/g, " ") || "supporting document"} for this flat first, then attach it to this item.`,
        };
      }
      documentId = Number(doc.id);
    } else if (note.length < MIN_NOTE_LENGTH) {
      return { ok: false, status: 400, error: "Write a short note on what was done (at least 10 characters)." };
    }

    const nowIso = new Date().toISOString();
    db.prepare(
      `UPDATE onboarding_tasks
       SET status = 'completed', completed_by = ?, completed_at = ?, evidence_document_id = ?, evidence_note = ?
       WHERE id = ? AND status != 'completed'`
    ).run(adminEmail, nowIso, documentId, note, taskId);

    const remaining = Number(
      db
        .prepare(
          "SELECT COUNT(*) AS total FROM onboarding_tasks WHERE property_id = ? AND status != 'completed'"
        )
        .get(propertyId)?.total || 0
    );

    let propertyActivated = false;
    if (remaining === 0) {
      db.prepare(
        "UPDATE properties SET status = 'active', updated_at = ? WHERE id = ?"
      ).run(nowIso, propertyId);
      propertyActivated = true;
    }

    const updated = this.listTasksByProperty(propertyId).find((t) => t.id === taskId)!;
    return { ok: true, task: updated, propertyActivated };
  },
};
