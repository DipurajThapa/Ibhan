import { randomBytes } from "node:crypto";
import { hashPassword } from "@/lib/auth/password";
import { getDb, inTransaction } from "@/lib/db/client";
import { recordSecurityEvent } from "@/lib/security/auditLog";

export interface OnboardingTaskRecord {
  id: number;
  propertyId: number;
  leadId: number | null;
  title: string;
  status: "pending" | "completed";
  completedBy: string;
  completedAt: string;
  createdAt: string;
}

const DEFAULT_ONBOARDING_TASKS = [
  "Collect flat keys and issue signed key custody receipt",
  "Receive owner gate authorisation letter for the society office",
  "Complete baseline room-by-room photo inspection and meter reading",
  "Send Owner Welcome Pack and monthly visit schedule",
] as const;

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
      const existingTasks = this.listTasksByProperty(Number(lead.converted_property_id));
      return {
        ok: true,
        propertyId: Number(lead.converted_property_id),
        ownerUserId: Number(lead.converted_user_id),
        tasks: existingTasks,
      };
    }

    const signedAgreement = db
      .prepare("SELECT id FROM agreements WHERE lead_id = ? AND template_type = 'property_management' AND status = 'signed' ORDER BY id DESC LIMIT 1")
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

      const code = `PROP-${String(input.leadId).padStart(4, "0")}-${randomBytes(2).toString("hex").toUpperCase()}`;
      const pInfo = db
        .prepare(
          `INSERT INTO properties (
             code, society, locality, unit_number, configuration,
             service_package, visit_frequency, status, created_at, updated_at
           ) VALUES (?, ?, ?, ?, ?, ?, ?, 'onboarding', ?, ?)`
        )
        .run(
          code,
          String(lead.locality).split(",")[0].trim(),
          String(lead.locality),
          (input.unitNumber || "").trim().slice(0, 60),
          String(lead.configuration || "").slice(0, 60),
          (input.servicePackage || "vacant_care").slice(0, 60),
          (input.visitFrequency || "monthly").slice(0, 40),
          nowIso,
          nowIso
        );
      const propertyId = Number(pInfo.lastInsertRowid);

      db.prepare(
        `INSERT OR IGNORE INTO property_stakeholders (
           property_id, user_id, stakeholder_role, can_approve_expenses, active, created_at
         ) VALUES (?, ?, 'primary_owner', 1, 1, ?)`
      ).run(propertyId, ownerUserId, nowIso);

      if (lead.assigned_agent_id) {
        db.prepare(
          `INSERT OR IGNORE INTO property_stakeholders (
             property_id, user_id, stakeholder_role, can_approve_expenses, active, created_at
           ) VALUES (?, ?, 'assigned_agent', 0, 1, ?)`
        ).run(propertyId, Number(lead.assigned_agent_id), nowIso);
      }

      db.prepare(
        `UPDATE crm_leads
         SET stage = 'won', converted_user_id = ?, converted_property_id = ?, updated_at = ?
         WHERE id = ?`
      ).run(ownerUserId, propertyId, nowIso, input.leadId);

      db.prepare(
        "UPDATE agreements SET property_id = ?, updated_at = ? WHERE lead_id = ? AND property_id IS NULL"
      ).run(propertyId, nowIso, input.leadId);
      db.prepare(
        "UPDATE payments SET property_id = ?, updated_at = ? WHERE lead_id = ? AND property_id IS NULL"
      ).run(propertyId, nowIso, input.leadId);

      const insertTask = db.prepare(
        `INSERT INTO onboarding_tasks (
           property_id, lead_id, title, status, completed_by, completed_at, created_at
         ) VALUES (?, ?, ?, 'pending', '', '', ?)`
      );
      for (const title of DEFAULT_ONBOARDING_TASKS) {
        insertTask.run(propertyId, input.leadId, title, nowIso);
      }

      db.prepare(
        `INSERT INTO crm_lead_activities (lead_id, actor, activity_type, summary, details_json, created_at)
         VALUES (?, ?, 'owner_onboarded', ?, ?, ?)`
      ).run(
        input.leadId,
        input.adminEmail,
        `Converted lead to Owner account #${ownerUserId} and Property ${code}${override ? ` (admin exception: ${override})` : ""}`,
        JSON.stringify({ propertyId: String(propertyId), ownerUserId: String(ownerUserId) }),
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

      return { propertyId, ownerUserId, initialPassword };
    });

    if (!result) return { ok: false, error: "This email belongs to an inactive account or a different role." };
    return {
      ok: true,
      propertyId: result.propertyId,
      ownerUserId: result.ownerUserId,
      initialPassword: result.initialPassword,
      tasks: this.listTasksByProperty(result.propertyId),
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
      }));
  },

  completeTask(
    taskId: number,
    adminEmail: string
  ): { task: OnboardingTaskRecord; propertyActivated: boolean } | null {
    const db = getDb();
    const row = db
      .prepare("SELECT * FROM onboarding_tasks WHERE id = ? LIMIT 1")
      .get(taskId);
    if (!row) return null;

    const nowIso = new Date().toISOString();
    const propertyId = Number(row.property_id);
    db.prepare(
      "UPDATE onboarding_tasks SET status = 'completed', completed_by = ?, completed_at = ? WHERE id = ?"
    ).run(adminEmail, nowIso, taskId);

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
    return { task: updated, propertyActivated };
  },
};
