import { getDb } from "@/lib/db/client";
import { BUSINESS_RULES } from "@/lib/rules/businessRules";

export const FLAT_SCOPES = ["care", "rental", "care_and_rental"] as const;
export type FlatScope = (typeof FLAT_SCOPES)[number];

export const FLAT_SCOPE_LABELS: Record<FlatScope, string> = {
  care: "Home care",
  rental: "Rental management",
  care_and_rental: "Home care and rental management",
};

export interface LeadFlat {
  id: number;
  leadId: number;
  society: string;
  unitNumber: string;
  floor: string;
  configuration: string;
  carpetAreaSqft: number;
  scope: FlatScope;
  propertyId: number | null;
}

export interface FlatScheduleRow {
  leadFlatId: number;
  label: string;
  scope: FlatScope;
  carpetAreaSqft: number;
  feeInr: number;
}

function mapFlat(row: Record<string, unknown>): LeadFlat {
  return {
    id: Number(row.id),
    leadId: Number(row.lead_id),
    society: String(row.society),
    unitNumber: String(row.unit_number),
    floor: String(row.floor || ""),
    configuration: String(row.configuration || ""),
    carpetAreaSqft: Number(row.carpet_area_sqft || 0),
    scope: String(row.scope) as FlatScope,
    propertyId: row.property_id ? Number(row.property_id) : null,
  };
}

export function flatLabel(flat: Pick<LeadFlat, "unitNumber" | "society" | "floor" | "configuration">): string {
  return [
    `Flat ${flat.unitNumber}`,
    flat.floor ? `floor ${flat.floor}` : "",
    flat.configuration,
    flat.society,
  ]
    .filter(Boolean)
    .join(", ");
}

/** One-time onboarding fee: carpet area x the per-sq-ft rate, rounded to the rupee. */
export function onboardingFeeFor(carpetAreaSqft: number): number {
  return Math.round(carpetAreaSqft * BUSINESS_RULES.onboarding.feePerCarpetSqftInr);
}

export const leadFlatsRepository = {
  list(leadId: number): LeadFlat[] {
    return getDb()
      .prepare("SELECT * FROM lead_flats WHERE lead_id = ? ORDER BY id ASC")
      .all(leadId)
      .map(mapFlat);
  },

  add(input: {
    leadId: number;
    society: string;
    unitNumber: string;
    floor?: string;
    configuration?: string;
    carpetAreaSqft: number;
    scope: FlatScope;
  }): { ok: true; flat: LeadFlat } | { ok: false; status: number; error: string } {
    const db = getDb();
    const lead = db.prepare("SELECT id, converted_property_id FROM crm_leads WHERE id = ?").get(input.leadId);
    if (!lead) return { ok: false, status: 404, error: "Lead not found." };
    if (lead.converted_property_id) {
      return {
        ok: false,
        status: 409,
        error: "This lead is already onboarded. Start a new lead for the owner's additional flats; their account is reused.",
      };
    }
    const society = input.society.trim().slice(0, 120);
    const unitNumber = input.unitNumber.trim().slice(0, 60);
    const area = Math.round(Number(input.carpetAreaSqft));
    if (!society || !unitNumber) return { ok: false, status: 400, error: "Society and flat number are required." };
    if (!Number.isFinite(area) || area <= 0 || area > 20000) {
      return { ok: false, status: 400, error: "Enter the carpet area in sq ft; the onboarding fee is based on it." };
    }
    if (!FLAT_SCOPES.includes(input.scope)) return { ok: false, status: 400, error: "Choose a service scope." };
    const duplicate = db
      .prepare(
        "SELECT 1 FROM lead_flats WHERE lead_id = ? AND LOWER(society) = LOWER(?) AND LOWER(unit_number) = LOWER(?)"
      )
      .get(input.leadId, society, unitNumber);
    if (duplicate) return { ok: false, status: 409, error: "This flat is already on the lead." };
    const info = db
      .prepare(
        `INSERT INTO lead_flats (lead_id, society, unit_number, floor, configuration, carpet_area_sqft, scope, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        input.leadId,
        society,
        unitNumber,
        (input.floor || "").trim().slice(0, 40),
        (input.configuration || "").trim().slice(0, 60),
        area,
        input.scope,
        new Date().toISOString()
      );
    return { ok: true, flat: mapFlat(db.prepare("SELECT * FROM lead_flats WHERE id = ?").get(Number(info.lastInsertRowid))!) };
  },

  remove(leadId: number, flatId: number): boolean {
    const info = getDb()
      .prepare("DELETE FROM lead_flats WHERE id = ? AND lead_id = ? AND property_id IS NULL")
      .run(flatId, leadId);
    return Number(info.changes) > 0;
  },

  /** Fee schedule frozen into a mandate. Empty when the lead has no flats listed. */
  schedule(leadId: number): FlatScheduleRow[] {
    return this.list(leadId).map((flat) => ({
      leadFlatId: flat.id,
      label: flatLabel(flat),
      scope: flat.scope,
      carpetAreaSqft: flat.carpetAreaSqft,
      feeInr: onboardingFeeFor(flat.carpetAreaSqft),
    }));
  },
};
