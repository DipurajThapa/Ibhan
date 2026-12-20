import type { AuthUser } from "@/lib/auth/session";
import { getDb, inTransaction } from "@/lib/db/client";
import { recordSecurityEvent } from "@/lib/security/auditLog";

/**
 * One profile per flat, edited by the owner and the assigned property manager
 * and read by every listing. Facts (size, furnishing) apply directly for both.
 * Commercial terms (rent, deposit, tenant preference) apply directly only for
 * owners and staff; a property manager's or delegate's change waits for the
 * owner to confirm. Every change is logged with who made it.
 */

type FieldKind = "text" | "int" | "bool";
interface FieldDef {
  column: string;
  kind: FieldKind;
  commercial: boolean;
  max?: number;
}

export const PROFILE_FIELDS = {
  society: { column: "society", kind: "text", commercial: false, max: 120 },
  unitNumber: { column: "unit_number", kind: "text", commercial: false, max: 60 },
  floor: { column: "floor", kind: "text", commercial: false, max: 40 },
  configuration: { column: "configuration", kind: "text", commercial: false, max: 60 },
  carpetAreaSqft: { column: "carpet_area_sqft", kind: "int", commercial: false, max: 20000 },
  furnishing: { column: "furnishing", kind: "text", commercial: false, max: 40 },
  parking: { column: "parking", kind: "text", commercial: false, max: 80 },
  petsAllowed: { column: "pets_allowed", kind: "text", commercial: false, max: 40 },
  preferredTenant: { column: "preferred_tenant", kind: "text", commercial: true, max: 120 },
  expectedRentInr: { column: "expected_rent_inr", kind: "int", commercial: true, max: 10_000_000 },
  expectedDepositInr: { column: "expected_deposit_inr", kind: "int", commercial: true, max: 100_000_000 },
  availableFrom: { column: "available_from", kind: "text", commercial: true, max: 40 },
  rentalScope: { column: "rental_scope", kind: "bool", commercial: true },
} as const satisfies Record<string, FieldDef>;

export type ProfileField = keyof typeof PROFILE_FIELDS;

export type ProfileActor = "owner" | "delegate" | "property_manager" | "staff";

/** The stakeholder capacity in which this user may edit this property, if any. */
export function resolveProfileActor(user: AuthUser, propertyId: number): ProfileActor | null {
  if (user.role === "admin") return "staff";
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT stakeholder_role FROM property_stakeholders
       WHERE property_id = ? AND user_id = ? AND active = 1`
    )
    .all(propertyId, user.id)
    .map((r) => String(r.stakeholder_role));
  if (user.role === "owner" && rows.some((r) => r === "primary_owner" || r === "co_owner")) {
    return "owner";
  }
  if (user.role === "owner" && rows.includes("delegate")) return "delegate";
  if (user.role === "agent" && rows.includes("assigned_agent")) return "property_manager";
  return null;
}

function normalise(def: FieldDef, raw: unknown): { ok: true; value: string } | { ok: false } {
  if (def.kind === "bool") {
    if (typeof raw !== "boolean") return { ok: false };
    return { ok: true, value: raw ? "1" : "0" };
  }
  if (def.kind === "int") {
    const n = Number(raw);
    if (!Number.isFinite(n) || n < 0 || n > (def.max ?? Number.MAX_SAFE_INTEGER)) return { ok: false };
    return { ok: true, value: String(Math.round(n)) };
  }
  if (typeof raw !== "string") return { ok: false };
  return { ok: true, value: raw.trim().slice(0, def.max ?? 200) };
}

function mapProfile(row: Record<string, unknown>) {
  return {
    id: Number(row.id),
    code: String(row.code),
    status: String(row.status),
    locality: String(row.locality),
    servicePackage: String(row.service_package),
    society: String(row.society),
    unitNumber: String(row.unit_number || ""),
    floor: String(row.floor || ""),
    configuration: String(row.configuration || ""),
    carpetAreaSqft: Number(row.carpet_area_sqft || 0),
    furnishing: String(row.furnishing || ""),
    parking: String(row.parking || ""),
    petsAllowed: String(row.pets_allowed || ""),
    preferredTenant: String(row.preferred_tenant || ""),
    expectedRentInr: Number(row.expected_rent_inr || 0),
    expectedDepositInr: Number(row.expected_deposit_inr || 0),
    availableFrom: String(row.available_from || ""),
    rentalScope: Number(row.rental_scope || 0) === 1,
    profileCompletedAt: String(row.profile_completed_at || ""),
  };
}

export type PropertyProfile = ReturnType<typeof mapProfile>;

/** Fields a listing needs; rental fields are required only when renting is in scope. */
export function missingProfileFields(p: PropertyProfile): ProfileField[] {
  const missing: ProfileField[] = [];
  if (!p.society) missing.push("society");
  if (!p.unitNumber) missing.push("unitNumber");
  if (!p.floor) missing.push("floor");
  if (!p.configuration) missing.push("configuration");
  if (p.carpetAreaSqft <= 0) missing.push("carpetAreaSqft");
  if (!p.furnishing) missing.push("furnishing");
  if (p.rentalScope) {
    if (p.expectedRentInr <= 0) missing.push("expectedRentInr");
    if (!p.availableFrom) missing.push("availableFrom");
  }
  return missing;
}

function mapChange(row: Record<string, unknown>) {
  return {
    id: Number(row.id),
    propertyId: Number(row.property_id),
    field: String(row.field),
    oldValue: String(row.old_value),
    newValue: String(row.new_value),
    changedBy: String(row.changed_by),
    changedByRole: String(row.changed_by_role),
    status: String(row.status) as "applied" | "pending" | "rejected",
    decidedBy: String(row.decided_by || ""),
    decidedAt: String(row.decided_at || ""),
    createdAt: String(row.created_at),
  };
}

export type PropertyChange = ReturnType<typeof mapChange>;

export const propertyProfileRepository = {
  getProfile(propertyId: number): PropertyProfile | null {
    const row = getDb().prepare("SELECT * FROM properties WHERE id = ? LIMIT 1").get(propertyId);
    return row ? mapProfile(row) : null;
  },

  listChanges(propertyId: number, limit = 50): PropertyChange[] {
    return getDb()
      .prepare(
        `SELECT * FROM property_change_log WHERE property_id = ?
         ORDER BY CASE status WHEN 'pending' THEN 0 ELSE 1 END, id DESC LIMIT ?`
      )
      .all(propertyId, limit)
      .map(mapChange);
  },

  /** Recomputes `profile_completed_at`; clears it when a required field is emptied. */
  refreshCompletion(propertyId: number): void {
    const profile = this.getProfile(propertyId);
    if (!profile) return;
    const complete = missingProfileFields(profile).length === 0;
    if (complete && !profile.profileCompletedAt) {
      getDb()
        .prepare("UPDATE properties SET profile_completed_at = ?, updated_at = ? WHERE id = ?")
        .run(new Date().toISOString(), new Date().toISOString(), propertyId);
    } else if (!complete && profile.profileCompletedAt) {
      getDb()
        .prepare("UPDATE properties SET profile_completed_at = '', updated_at = ? WHERE id = ?")
        .run(new Date().toISOString(), propertyId);
    }
  },

  /**
   * Applies or proposes each changed field. Returns which fields were applied
   * and which wait for the owner. Unknown fields or bad values fail the whole
   * request so a partial save never surprises the person editing.
   */
  submitChanges(input: {
    propertyId: number;
    actor: ProfileActor;
    actorEmail: string;
    changes: Record<string, unknown>;
  }):
    | { ok: true; applied: ProfileField[]; pending: ProfileField[]; profile: PropertyProfile }
    | { ok: false; error: string } {
    const current = this.getProfile(input.propertyId);
    if (!current) return { ok: false, error: "Property not found." };
    const entries = Object.entries(input.changes ?? {});
    if (entries.length === 0) return { ok: false, error: "No changes were sent." };

    const prepared: Array<{ field: ProfileField; def: FieldDef; value: string; old: string }> = [];
    for (const [field, raw] of entries) {
      if (!(field in PROFILE_FIELDS)) return { ok: false, error: `Unknown field: ${field}.` };
      const def: FieldDef = PROFILE_FIELDS[field as ProfileField];
      const norm = normalise(def, raw);
      if (!norm.ok) return { ok: false, error: `Invalid value for ${field}.` };
      const oldRaw = (current as Record<string, unknown>)[field];
      const old = typeof oldRaw === "boolean" ? (oldRaw ? "1" : "0") : String(oldRaw ?? "");
      if (old === norm.value) continue;
      prepared.push({ field: field as ProfileField, def, value: norm.value, old });
    }

    const needsOwner = input.actor === "property_manager" || input.actor === "delegate";
    const applied: ProfileField[] = [];
    const pending: ProfileField[] = [];
    const db = getDb();
    inTransaction(() => {
      const nowIso = new Date().toISOString();
      for (const item of prepared) {
        const propose = needsOwner && item.def.commercial;
        if (propose) {
          // Supersede an earlier pending proposal for the same field.
          db.prepare(
            `UPDATE property_change_log SET status = 'rejected', decided_by = 'superseded', decided_at = ?
             WHERE property_id = ? AND field = ? AND status = 'pending'`
          ).run(nowIso, input.propertyId, item.field);
        } else {
          db.prepare(`UPDATE properties SET ${item.def.column} = ?, updated_at = ? WHERE id = ?`).run(
            item.def.kind === "text" ? item.value : Number(item.value),
            nowIso,
            input.propertyId
          );
        }
        db.prepare(
          `INSERT INTO property_change_log (
             property_id, field, old_value, new_value, changed_by, changed_by_role, status, created_at
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
        ).run(
          input.propertyId,
          item.field,
          item.old,
          item.value,
          input.actorEmail,
          input.actor,
          propose ? "pending" : "applied",
          nowIso
        );
        (propose ? pending : applied).push(item.field);
      }
    });
    if (applied.length) this.refreshCompletion(input.propertyId);
    return { ok: true, applied, pending, profile: this.getProfile(input.propertyId)! };
  },

  /** Owner (or staff) confirms or rejects a pending commercial change. */
  decideChange(input: {
    propertyId: number;
    changeId: number;
    decision: "approved" | "rejected";
    deciderEmail: string;
  }): { ok: true; change: PropertyChange } | { ok: false; status: number; error: string } {
    const db = getDb();
    const row = db
      .prepare("SELECT * FROM property_change_log WHERE id = ? AND property_id = ? LIMIT 1")
      .get(input.changeId, input.propertyId);
    if (!row) return { ok: false, status: 404, error: "Change not found." };
    const change = mapChange(row);
    if (change.status !== "pending") {
      return { ok: false, status: 409, error: "This change has already been decided." };
    }
    const field = change.field as ProfileField;
    const def: FieldDef | undefined = PROFILE_FIELDS[field];
    if (!def) return { ok: false, status: 400, error: "Unknown field." };
    const nowIso = new Date().toISOString();
    inTransaction(() => {
      if (input.decision === "approved") {
        db.prepare(`UPDATE properties SET ${def.column} = ?, updated_at = ? WHERE id = ?`).run(
          def.kind === "text" ? change.newValue : Number(change.newValue),
          nowIso,
          input.propertyId
        );
      }
      db.prepare(
        `UPDATE property_change_log SET status = ?, decided_by = ?, decided_at = ? WHERE id = ?`
      ).run(input.decision === "approved" ? "applied" : "rejected", input.deciderEmail, nowIso, change.id);
    });
    if (input.decision === "approved") this.refreshCompletion(input.propertyId);
    recordSecurityEvent({
      eventType: "admin_mutation",
      actor: input.deciderEmail,
      target: `property_change:${change.id}`,
      details: `${input.decision} ${change.field} change on property ${input.propertyId}`,
    });
    return { ok: true, change: mapChange(db.prepare("SELECT * FROM property_change_log WHERE id = ?").get(change.id)!) };
  },
};
