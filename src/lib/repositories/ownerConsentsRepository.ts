import { getDb } from "@/lib/db/client";
import { recordSecurityEvent } from "@/lib/security/auditLog";

import { RENTAL_AUTHORITY_TEXT_VERSION } from "@/lib/rules/rentalAuthority";

const MIN_EVIDENCE_LENGTH = 10;

export type RentalAuthorityInput =
  | {
      source: "owner_portal";
      ownerUserId: number;
      ownerName: string;
      propertyId: number;
      listingId: number;
      ip: string;
    }
  | {
      source: "mandate";
      agreementReference: string;
      ownerUserId: number;
      ownerName: string;
      propertyId: number;
      recordedBy: string;
    }
  | {
      source: "staff_record";
      grantedByName: string;
      evidenceNote: string;
      listingId: number;
      propertyId?: number | null;
      staffEmail: string;
    };

/** Validates a staff-recorded authority before anything is written. */
export function validateStaffAuthority(raw: unknown):
  | { ok: true; grantedByName: string; evidenceNote: string }
  | { ok: false; error: string } {
  const value = (raw ?? {}) as { grantedByName?: unknown; evidenceNote?: unknown };
  const grantedByName = String(value.grantedByName ?? "").trim().slice(0, 120);
  const evidenceNote = String(value.evidenceNote ?? "").trim().slice(0, 500);
  if (grantedByName.length < 2) {
    return { ok: false, error: "Enter the name of the owner who gave authority to rent." };
  }
  if (evidenceNote.length < MIN_EVIDENCE_LENGTH) {
    return {
      ok: false,
      error: "Describe how the owner gave authority to rent (for example a dated WhatsApp message or signed letter).",
    };
  }
  return { ok: true, grantedByName, evidenceNote };
}

export const ownerConsentsRepository = {
  recordRentalAuthority(input: RentalAuthorityInput): number {
    const db = getDb();
    const nowIso = new Date().toISOString();
    const row =
      input.source === "owner_portal"
        ? {
            propertyId: input.propertyId,
            listingId: input.listingId,
            userId: input.ownerUserId,
            name: input.ownerName,
            recordedBy: `owner:${input.ownerUserId}`,
            evidence: "Accepted in the owner portal",
            ip: input.ip,
          }
        : input.source === "mandate"
          ? {
              propertyId: input.propertyId,
              listingId: null,
              userId: input.ownerUserId,
              name: input.ownerName,
              recordedBy: input.recordedBy,
              evidence: `Signed property management agreement ${input.agreementReference}`,
              ip: "",
            }
          : {
            propertyId: input.propertyId ?? null,
            listingId: input.listingId,
            userId: null,
            name: input.grantedByName,
            recordedBy: input.staffEmail,
            evidence: input.evidenceNote,
            ip: "",
          };
    const info = db
      .prepare(
        `INSERT INTO owner_consents (
           consent_type, property_id, listing_id, text_version, granted_by_user_id,
           granted_by_name, recorded_by, evidence_note, ip, granted_at
         ) VALUES ('rental_authority', ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        row.propertyId,
        row.listingId,
        RENTAL_AUTHORITY_TEXT_VERSION,
        row.userId,
        row.name,
        row.recordedBy,
        row.evidence,
        row.ip.slice(0, 64),
        nowIso
      );
    recordSecurityEvent({
      eventType: "admin_mutation",
      actor: row.recordedBy,
      target: row.listingId ? `rental_authority:listing_${row.listingId}` : `rental_authority:property_${row.propertyId}`,
      details: `Rental authority (${RENTAL_AUTHORITY_TEXT_VERSION}) recorded for ${row.name}`,
    });
    return Number(info.lastInsertRowid);
  },

  /** True when the flat itself has authority to rent that was not withdrawn. */
  hasActiveRentalAuthorityForProperty(propertyId: number): boolean {
    return Boolean(
      getDb()
        .prepare(
          `SELECT 1 FROM owner_consents
           WHERE consent_type = 'rental_authority' AND withdrawn_at = '' AND property_id = ? LIMIT 1`
        )
        .get(propertyId)
    );
  },

  /** True when the listing, or the property it belongs to, has authority that was not withdrawn. */
  hasActiveRentalAuthority(listingId: number): boolean {
    const db = getDb();
    const row = db
      .prepare(
        `SELECT 1 FROM owner_consents c
         WHERE c.consent_type = 'rental_authority' AND c.withdrawn_at = ''
           AND (c.listing_id = ?
                OR (c.property_id IS NOT NULL AND c.property_id =
                    (SELECT property_id FROM rental_listings WHERE id = ?)))
         LIMIT 1`
      )
      .get(listingId, listingId);
    return Boolean(row);
  },
};
