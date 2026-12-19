import type { AuthUser } from "@/lib/auth/session";
import { getDb } from "@/lib/db/client";
import { recordSecurityEvent } from "@/lib/security/auditLog";
import { NextResponse } from "next/server";

const membership = `((? = 'owner' AND stakeholder_role IN ('primary_owner','co_owner','delegate'))
  OR (? = 'agent' AND stakeholder_role = 'assigned_agent')
  OR (? = 'tenant' AND stakeholder_role = 'active_tenant'))`;

/**
 * Checks whether an authenticated user is permitted to access a specific property.
 * - admin: full access
 * - owner / agent / tenant: ONLY properties linked via an active property_stakeholders row
 */
export function canAccessProperty(user: AuthUser, propertyId: number): boolean {
  if (user.role === "admin") return true;
  if (!Number.isInteger(propertyId) || propertyId <= 0) return false;
  const db = getDb();
  const row = db
    .prepare(
      `SELECT 1 FROM property_stakeholders
       WHERE property_id = ? AND user_id = ? AND active = 1 AND ${membership}
       LIMIT 1`
    )
    .get(propertyId, user.id, user.role, user.role, user.role);
  return Boolean(row);
}

export function assertPropertyAccess(
  user: AuthUser,
  propertyId: number,
  target = "property_api"
): NextResponse | null {
  if (canAccessProperty(user, propertyId)) return null;
  recordSecurityEvent({
    eventType: "rbac_denied",
    actor: user.email,
    target: `${target}:${propertyId}`,
    details: `Role ${user.role} denied access to unlinked property ${propertyId}`,
  });
  return NextResponse.json(
    { ok: false, error: "You do not have access to this property." },
    { status: 403 }
  );
}

export function listAccessiblePropertyIds(user: AuthUser): number[] | "all" {
  if (user.role === "admin") return "all";
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT DISTINCT property_id FROM property_stakeholders
       WHERE user_id = ? AND active = 1 AND ${membership}`
    )
    .all(user.id, user.role, user.role, user.role);
  return rows.map((r) => Number(r.property_id));
}
