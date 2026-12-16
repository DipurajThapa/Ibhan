import { getDb } from "@/lib/db/client";

export const LISTING_STATUSES = [
  "draft",
  "published",
  "hold_pending_approval",
  "rented",
] as const;
export type ListingStatus = (typeof LISTING_STATUSES)[number];

export const FURNISHING_TYPES = [
  "unfurnished",
  "semi-furnished",
  "fully-furnished",
] as const;
export type FurnishingType = (typeof FURNISHING_TYPES)[number];

export interface RentalListingPhoto {
  src: string;
  alt: string;
}

export interface RentalListing {
  id: number;
  slug: string;
  title: string;
  society: string;
  locality: string;
  configuration: string;
  areaSqft: number;
  furnishing: FurnishingType;
  monthlyRent: number;
  securityDeposit: number;
  maintenanceCharges: string;
  availableFrom: string;
  eligibility: string;
  description: string;
  amenities: string[];
  nearby: string[];
  photos: RentalListingPhoto[];
  status: ListingStatus;
  verified: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface RentalListingInput {
  slug?: string;
  title: string;
  society: string;
  locality: string;
  configuration: string;
  areaSqft?: number;
  furnishing?: FurnishingType;
  monthlyRent: number;
  securityDeposit?: number;
  maintenanceCharges?: string;
  availableFrom?: string;
  eligibility?: string;
  description: string;
  amenities?: string[];
  nearby?: string[];
  photos?: RentalListingPhoto[];
  status?: ListingStatus;
  verified?: boolean;
}

function parseStringArray(raw: unknown): string[] {
  try {
    const parsed = JSON.parse(String(raw || "[]"));
    return Array.isArray(parsed)
      ? parsed.map((v) => String(v).trim()).filter(Boolean)
      : [];
  } catch {
    return [];
  }
}

function parsePhotos(raw: unknown): RentalListingPhoto[] {
  try {
    const parsed = JSON.parse(String(raw || "[]"));
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item) => item && typeof item.src === "string" && item.src.startsWith("/"))
      .map((item) => ({
        src: String(item.src).trim(),
        alt: String(item.alt || "Verified rental apartment in Joka").trim(),
      }));
  } catch {
    return [];
  }
}

function mapRow(row: Record<string, unknown>): RentalListing {
  const furnishing = String(row.furnishing || "semi-furnished") as FurnishingType;
  const status = String(row.status || "draft") as ListingStatus;
  return {
    id: Number(row.id),
    slug: String(row.slug),
    title: String(row.title),
    society: String(row.society),
    locality: String(row.locality),
    configuration: String(row.configuration),
    areaSqft: Number(row.area_sqft || 0),
    furnishing: FURNISHING_TYPES.includes(furnishing) ? furnishing : "semi-furnished",
    monthlyRent: Number(row.monthly_rent || 0),
    securityDeposit: Number(row.security_deposit || 0),
    maintenanceCharges: String(row.maintenance_charges || ""),
    availableFrom: String(row.available_from || ""),
    eligibility: String(row.eligibility || ""),
    description: String(row.description || ""),
    amenities: parseStringArray(row.amenities_json),
    nearby: parseStringArray(row.nearby_json),
    photos: parsePhotos(row.photos_json),
    status: LISTING_STATUSES.includes(status) ? status : "draft",
    verified: Number(row.verified) === 1,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export function slugifyListing(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

const PUBLIC_LISTING_COLUMNS = `
  id, slug, title, society, locality, configuration, area_sqft, furnishing,
  monthly_rent, security_deposit, maintenance_charges, available_from,
  eligibility, description, amenities_json, nearby_json, photos_json,
  status, verified, created_at, updated_at
`;

/** Strip accidental unit/flat numbers or raw phone numbers before public rendering. */
function redactPublicText(text: string): string {
  return text
    .replace(/\b(?:flat|unit|apt|apartment)\s*(?:no\.?|number|#)?\s*[a-z]?-?\d{1,5}[a-z]?\b/gi, "unit")
    .replace(/(?:\+91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}\b/g, "[contact hidden]");
}

function mapPublicRow(row: Record<string, unknown>): RentalListing {
  const mapped = mapRow(row);
  return {
    ...mapped,
    title: redactPublicText(mapped.title),
    description: redactPublicText(mapped.description),
    eligibility: redactPublicText(mapped.eligibility),
  };
}

export const rentalListingsRepository = {
  /** Publicly visible listings MUST be both published AND owner-verified. */
  listPublished(): RentalListing[] {
    const db = getDb();
    const rows = db
      .prepare(
        `SELECT ${PUBLIC_LISTING_COLUMNS} FROM rental_listings
         WHERE status = 'published' AND verified = 1
         ORDER BY updated_at DESC, id DESC`
      )
      .all();
    return rows.map(mapPublicRow);
  },

  getPublishedBySlug(slug: string): RentalListing | null {
    const db = getDb();
    const row = db
      .prepare(
        `SELECT ${PUBLIC_LISTING_COLUMNS} FROM rental_listings
         WHERE slug = ? AND status = 'published' AND verified = 1
         LIMIT 1`
      )
      .get(slug.trim());
    return row ? mapPublicRow(row) : null;
  },

  getUnavailableVerifiedBySlug(slug: string): RentalListing | null {
    const db = getDb();
    const row = db
      .prepare(
        `SELECT ${PUBLIC_LISTING_COLUMNS} FROM rental_listings
         WHERE slug = ? AND verified = 1 AND status IN ('rented', 'hold_pending_approval')
         LIMIT 1`
      )
      .get(slug.trim());
    return row ? mapPublicRow(row) : null;
  },

  listAllAdmin(): RentalListing[] {
    const db = getDb();
    const rows = db
      .prepare("SELECT * FROM rental_listings ORDER BY updated_at DESC, id DESC")
      .all();
    return rows.map(mapRow);
  },

  getById(id: number): RentalListing | null {
    const db = getDb();
    const row = db
      .prepare("SELECT * FROM rental_listings WHERE id = ? LIMIT 1")
      .get(id);
    return row ? mapRow(row) : null;
  },

  create(input: RentalListingInput): RentalListing {
    const db = getDb();
    const nowIso = new Date().toISOString();
    const baseSlug = slugifyListing(input.slug || `${input.configuration}-${input.society}-${input.title}`);
    let slug = baseSlug || `rental-${Date.now()}`;
    let suffix = 2;
    while (db.prepare("SELECT 1 FROM rental_listings WHERE slug = ?").get(slug)) {
      slug = `${baseSlug}-${suffix++}`;
    }

    const status: ListingStatus =
      input.status && LISTING_STATUSES.includes(input.status) ? input.status : "draft";
    // Prevent publishing unverified listings
    const safeStatus: ListingStatus = status === "published" && !input.verified ? "draft" : status;

    const info = db
      .prepare(
        `INSERT INTO rental_listings (
          slug, title, society, locality, configuration, area_sqft, furnishing,
          monthly_rent, security_deposit, maintenance_charges, available_from,
          eligibility, description, amenities_json, nearby_json, photos_json,
          status, verified, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        slug,
        input.title.trim().slice(0, 140),
        input.society.trim().slice(0, 120),
        input.locality.trim().slice(0, 140),
        input.configuration.trim().slice(0, 60),
        Math.max(0, Math.round(Number(input.areaSqft || 0))),
        input.furnishing && FURNISHING_TYPES.includes(input.furnishing)
          ? input.furnishing
          : "semi-furnished",
        Math.max(0, Math.round(Number(input.monthlyRent || 0))),
        Math.max(0, Math.round(Number(input.securityDeposit || 0))),
        (input.maintenanceCharges || "").trim().slice(0, 140),
        (input.availableFrom || "").trim().slice(0, 80),
        (input.eligibility || "").trim().slice(0, 200),
        input.description.trim().slice(0, 2500),
        JSON.stringify((input.amenities || []).slice(0, 20)),
        JSON.stringify((input.nearby || []).slice(0, 15)),
        JSON.stringify((input.photos || []).slice(0, 10)),
        safeStatus,
        input.verified ? 1 : 0,
        nowIso,
        nowIso
      );

    return this.getById(Number(info.lastInsertRowid))!;
  },

  update(id: number, patch: Partial<RentalListingInput>): RentalListing | null {
    const existing = this.getById(id);
    if (!existing) return null;

    const db = getDb();
    const nowIso = new Date().toISOString();
    const verified = patch.verified !== undefined ? patch.verified : existing.verified;
    const requestedStatus =
      patch.status && LISTING_STATUSES.includes(patch.status)
        ? patch.status
        : existing.status;
    const safeStatus: ListingStatus =
      requestedStatus === "published" && !verified ? "draft" : requestedStatus;

    db.prepare(
      `UPDATE rental_listings SET
        title = ?, society = ?, locality = ?, configuration = ?, area_sqft = ?,
        furnishing = ?, monthly_rent = ?, security_deposit = ?,
        maintenance_charges = ?, available_from = ?, eligibility = ?,
        description = ?, amenities_json = ?, nearby_json = ?, photos_json = ?,
        status = ?, verified = ?, updated_at = ?
       WHERE id = ?`
    ).run(
      (patch.title ?? existing.title).trim().slice(0, 140),
      (patch.society ?? existing.society).trim().slice(0, 120),
      (patch.locality ?? existing.locality).trim().slice(0, 140),
      (patch.configuration ?? existing.configuration).trim().slice(0, 60),
      Math.max(0, Math.round(Number(patch.areaSqft ?? existing.areaSqft))),
      patch.furnishing && FURNISHING_TYPES.includes(patch.furnishing)
        ? patch.furnishing
        : existing.furnishing,
      Math.max(0, Math.round(Number(patch.monthlyRent ?? existing.monthlyRent))),
      Math.max(0, Math.round(Number(patch.securityDeposit ?? existing.securityDeposit))),
      (patch.maintenanceCharges ?? existing.maintenanceCharges).trim().slice(0, 140),
      (patch.availableFrom ?? existing.availableFrom).trim().slice(0, 80),
      (patch.eligibility ?? existing.eligibility).trim().slice(0, 200),
      (patch.description ?? existing.description).trim().slice(0, 2500),
      JSON.stringify((patch.amenities ?? existing.amenities).slice(0, 20)),
      JSON.stringify((patch.nearby ?? existing.nearby).slice(0, 15)),
      JSON.stringify((patch.photos ?? existing.photos).slice(0, 10)),
      safeStatus,
      verified ? 1 : 0,
      nowIso,
      id
    );

    return this.getById(id);
  },

  delete(id: number): boolean | "linked" {
    const db = getDb();
    // Preserve history even if a child row arrives just before deletion.
    const info = db.prepare(`
      DELETE FROM rental_listings WHERE id = ? AND property_id IS NULL
        AND NOT EXISTS (SELECT 1 FROM rental_applications WHERE listing_id = rental_listings.id)
        AND NOT EXISTS (SELECT 1 FROM rental_offers WHERE listing_id = rental_listings.id)
        AND NOT EXISTS (SELECT 1 FROM property_reservations WHERE listing_id = rental_listings.id)
        AND NOT EXISTS (SELECT 1 FROM crm_leads WHERE listing_id = rental_listings.id)
    `).run(id);
    if (Number(info.changes)) return true;
    return this.getById(id) ? "linked" : false;
  },
};
