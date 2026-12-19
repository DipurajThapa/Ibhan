import { randomBytes } from "node:crypto";
import { SITE_CONFIG } from "@/config/site";
import { createActivationToken } from "@/lib/auth/activation";
import { hashPassword } from "@/lib/auth/password";
import { enqueueAutomationJob } from "@/lib/automation/jobRunner";
import { getDb, inTransaction } from "@/lib/db/client";
import { BUSINESS_RULES } from "@/lib/rules/businessRules";
import { recordSecurityEvent } from "@/lib/security/auditLog";

export const ASSIGNABLE_ROLES = ["assigned_agent", "co_owner", "delegate"] as const;
export type AssignableRole = (typeof ASSIGNABLE_ROLES)[number];

/**
 * Finds an owner-portal account by email or creates one with an activation
 * link. Used for co-owners and delegates, who sign in to the owner portal.
 * Returns null when the email belongs to a different role or a disabled account.
 */
export function findOrCreateOwnerUser(input: {
  email: string;
  fullName: string;
  phone: string;
  propertyLabel: string;
}): { userId: number; initialPassword?: string } | null {
  const db = getDb();
  const email = input.email.trim().toLowerCase();
  const existing = db
    .prepare("SELECT id, role, active FROM users WHERE email = ? LIMIT 1")
    .get(email);
  if (existing) {
    if (existing.role !== "owner" || !existing.active) return null;
    return { userId: Number(existing.id) };
  }
  const initialPassword = randomBytes(8).toString("hex");
  const info = db
    .prepare(
      `INSERT INTO users (email, phone, full_name, role, property_reference, password_hash, active, created_at)
       VALUES (?, ?, ?, 'owner', ?, ?, 1, ?)`
    )
    .run(email, input.phone, input.fullName, input.propertyLabel, hashPassword(initialPassword), new Date().toISOString());
  const userId = Number(info.lastInsertRowid);
  if (BUSINESS_RULES.automation.sendAccountActivationEmail && !email.endsWith("@ibhan.local")) {
    const { token } = createActivationToken(userId);
    enqueueAutomationJob({
      idempotencyKey: `owner-activate:${userId}`,
      eventType: "account_activation",
      entityId: `user-${userId}`,
      channel: "email",
      recipient: email,
      payload: {
        subject: `Activate your Ibhan Owner Portal`,
        text: [
          `Hello ${input.fullName},`,
          `You have been given access to ${input.propertyLabel} in the Ibhan Owner Portal.`,
          `Set your own secure password here (valid for 7 days): ${SITE_CONFIG.siteUrl}/activate/${encodeURIComponent(token)}`,
          `Warm regards,`,
          SITE_CONFIG.brandName,
        ].join("\n"),
      },
    });
  }
  return { userId, initialPassword };
}

export const stakeholdersRepository = {
  list(propertyId: number) {
    return getDb()
      .prepare(
        `SELECT ps.id, ps.user_id, ps.stakeholder_role, ps.can_approve_expenses, ps.active,
                u.full_name, u.email
         FROM property_stakeholders ps JOIN users u ON u.id = ps.user_id
         WHERE ps.property_id = ? ORDER BY ps.id ASC`
      )
      .all(propertyId)
      .map((r) => ({
        id: Number(r.id),
        userId: Number(r.user_id),
        role: String(r.stakeholder_role),
        canApproveExpenses: Number(r.can_approve_expenses) === 1,
        active: Number(r.active) === 1,
        fullName: String(r.full_name),
        email: String(r.email),
      }));
  },

  /**
   * Links a person to a property. A property manager must already have a
   * coordinator account. A delegate acting under a power of attorney needs the
   * POA uploaded to this property's vault first, so access rests on a document.
   */
  add(input: {
    propertyId: number;
    role: AssignableRole;
    email: string;
    fullName?: string;
    phone?: string;
    canApproveExpenses?: boolean;
    poaDocumentId?: number;
    adminEmail: string;
  }): { ok: true; userId: number; initialPassword?: string } | { ok: false; status: number; error: string } {
    const db = getDb();
    const property = db.prepare("SELECT id, code, locality FROM properties WHERE id = ?").get(input.propertyId);
    if (!property) return { ok: false, status: 404, error: "Property not found." };
    const email = input.email.trim().toLowerCase();
    if (!email.includes("@")) return { ok: false, status: 400, error: "Enter a valid email address." };

    if (input.role === "delegate") {
      const poa = input.poaDocumentId
        ? db
            .prepare(
              "SELECT id FROM property_documents WHERE id = ? AND property_id = ? AND category = 'power_of_attorney'"
            )
            .get(input.poaDocumentId, input.propertyId)
        : null;
      if (!poa) {
        return {
          ok: false,
          status: 400,
          error: "Upload the power of attorney or authorisation letter to this flat's documents first.",
        };
      }
    }

    const result = inTransaction(() => {
      let userId: number;
      let initialPassword: string | undefined;
      if (input.role === "assigned_agent") {
        const agent = db
          .prepare("SELECT id FROM users WHERE email = ? AND role = 'agent' AND active = 1 LIMIT 1")
          .get(email);
        if (!agent) return { ok: false as const, status: 400, error: "No active coordinator has that email." };
        userId = Number(agent.id);
      } else {
        const fullName = String(input.fullName || "").trim();
        if (fullName.length < 2) return { ok: false as const, status: 400, error: "Enter the person's full name." };
        const found = findOrCreateOwnerUser({
          email,
          fullName,
          phone: String(input.phone || "").trim(),
          propertyLabel: `${String(property.code)} (${String(property.locality)})`,
        });
        if (!found) {
          return { ok: false as const, status: 409, error: "This email belongs to another kind of account or a disabled one." };
        }
        userId = found.userId;
        initialPassword = found.initialPassword;
      }
      const canApprove = input.role === "assigned_agent" ? 0 : input.canApproveExpenses ? 1 : 0;
      db.prepare(
        `INSERT INTO property_stakeholders (property_id, user_id, stakeholder_role, can_approve_expenses, active, created_at)
         VALUES (?, ?, ?, ?, 1, ?)
         ON CONFLICT(property_id, user_id, stakeholder_role)
         DO UPDATE SET active = 1, can_approve_expenses = excluded.can_approve_expenses`
      ).run(input.propertyId, userId, input.role, canApprove, new Date().toISOString());
      return { ok: true as const, userId, initialPassword };
    });

    if (result.ok) {
      recordSecurityEvent({
        eventType: "admin_mutation",
        actor: input.adminEmail,
        target: `property_stakeholder:${input.propertyId}`,
        details: `Linked ${email} as ${input.role}${input.poaDocumentId ? ` (POA document ${input.poaDocumentId})` : ""}`,
      });
    }
    return result;
  },

  deactivate(propertyId: number, stakeholderId: number, adminEmail: string): boolean {
    const info = getDb()
      .prepare(
        `UPDATE property_stakeholders SET active = 0
         WHERE id = ? AND property_id = ? AND stakeholder_role != 'primary_owner'`
      )
      .run(stakeholderId, propertyId);
    if (Number(info.changes)) {
      recordSecurityEvent({
        eventType: "admin_mutation",
        actor: adminEmail,
        target: `property_stakeholder:${propertyId}`,
        details: `Removed stakeholder link ${stakeholderId}`,
      });
    }
    return Number(info.changes) > 0;
  },
};
