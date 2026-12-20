import { readJson } from "@/lib/api/readJson";
import { getAuthenticatedUser } from "@/lib/auth/session";
import { getDb } from "@/lib/db/client";
import {
  FURNISHING_TYPES,
  rentalListingsRepository,
  type FurnishingType,
} from "@/lib/repositories/rentalListingsRepository";
import { clientAddress } from "@/lib/api/rateLimit";
import { ownerConsentsRepository } from "@/lib/repositories/ownerConsentsRepository";
import { resolveProfileActor } from "@/lib/repositories/propertyProfileRepository";
import { recordSecurityEvent } from "@/lib/security/auditLog";
import { verifySameOrigin } from "@/lib/security/csrf";
import { assertPropertyAccess } from "@/lib/security/propertyAccess";
import { NextResponse } from "next/server";

/**
 * Allows an authenticated Property Owner to submit a rental listing directly
 * for one of their linked properties.
 * Stage 01 governance: owner_auth_confirmed = 1, verified = 0, status = 'draft'
 * until Ibhan Staff/Admin verifies photos, keys, and society terms and publishes.
 */
const FURNISHINGS = new Set<string>(FURNISHING_TYPES);

export async function POST(request: Request) {
  const csrfError = verifySameOrigin(request);
  if (csrfError) return csrfError;

  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ ok: false, error: "Sign in required." }, { status: 401 });
  }
  if (user.role !== "owner" && user.role !== "admin") {
    return NextResponse.json({ ok: false, error: "Owner access required." }, { status: 403 });
  }

  try {
    const body = (await readJson(request)) as {
      propertyId?: number;
      title?: string;
      configuration?: string;
      areaSqft?: number;
      furnishing?: FurnishingType;
      monthlyRent?: number;
      securityDeposit?: number;
      maintenanceCharges?: string;
      availableFrom?: string;
      eligibility?: string;
      description?: string;
      brokerageTerms?: string;
      rentalAuthorityAccepted?: boolean;
    };

    const propertyId = Number(body.propertyId);
    if (!Number.isInteger(propertyId) || propertyId <= 0) {
      return NextResponse.json(
        { ok: false, error: "Select one of your managed properties." },
        { status: 400 }
      );
    }

    const accessErr = assertPropertyAccess(user, propertyId, "owner_listing");
    if (accessErr) return accessErr;
    // Submitting a listing grants authority to rent, which only a title holder can give.
    const actor = resolveProfileActor(user, propertyId);
    if (actor !== "owner" && actor !== "staff") {
      return NextResponse.json(
        { ok: false, error: "Only an owner of this flat can put it up for rent." },
        { status: 403 }
      );
    }

    if (!body.title?.trim()) {
      return NextResponse.json(
        { ok: false, error: "Enter a listing title and positive monthly rent." },
        { status: 400 }
      );
    }

    if (body.rentalAuthorityAccepted !== true) {
      return NextResponse.json(
        { ok: false, error: "Please confirm that you authorise Ibhan to rent out this flat." },
        { status: 400 }
      );
    }

    const db = getDb();
    const prop = db
      .prepare("SELECT society, locality, configuration, carpet_area_sqft, furnishing, expected_rent_inr, expected_deposit_inr, available_from FROM properties WHERE id = ? LIMIT 1")
      .get(propertyId);
    if (!prop) {
      return NextResponse.json({ ok: false, error: "Property not found." }, { status: 404 });
    }

    // Anything the owner leaves blank comes from the flat's saved profile.
    const monthlyRent = Number(body.monthlyRent || prop.expected_rent_inr || 0);
    if (!(monthlyRent > 0)) {
      return NextResponse.json(
        { ok: false, error: "Enter a listing title and positive monthly rent." },
        { status: 400 }
      );
    }

    const rawConfig = (body.configuration || "").trim() || String(prop.configuration || "").trim();
    if (!rawConfig || rawConfig.toLowerCase() === "not asked" || rawConfig.toLowerCase() === "not_asked") {
      return NextResponse.json(
        {
          ok: false,
          error: "Please specify a valid flat configuration (for example: 2 BHK, 3 BHK, or Independent Floor).",
        },
        { status: 400 }
      );
    }

    const listing = rentalListingsRepository.create({
      title: body.title,
      society: String(prop.society),
      locality: String(prop.locality),
      configuration: rawConfig,
      areaSqft: Number(body.areaSqft || prop.carpet_area_sqft || 0),
      furnishing: body.furnishing || (FURNISHINGS.has(String(prop.furnishing)) ? (String(prop.furnishing) as FurnishingType) : "semi-furnished"),
      monthlyRent,
      securityDeposit: Number(body.securityDeposit || prop.expected_deposit_inr || 0),
      maintenanceCharges: body.maintenanceCharges || "",
      availableFrom: body.availableFrom || String(prop.available_from || "") || "Immediate",
      eligibility: body.eligibility || "Families or working professionals",
      description: body.description || "",
      status: "draft",
      verified: false,
    });

    // Attach property_id, owner authorisation flag, and confidential owner record
    db.prepare(
      `UPDATE rental_listings
       SET property_id = ?, owner_auth_confirmed = 1, brokerage_terms = ?,
           confidential_owner_json = ?
       WHERE id = ?`
    ).run(
      propertyId,
      (body.brokerageTerms || "Standard Ibhan rental terms").slice(0, 200),
      JSON.stringify({ ownerUserId: user.id, ownerName: user.fullName, ownerEmail: user.email }),
      listing.id
    );

    ownerConsentsRepository.recordRentalAuthority({
      source: "owner_portal",
      ownerUserId: user.id,
      ownerName: user.fullName,
      propertyId,
      listingId: listing.id,
      ip: clientAddress(request),
    });

    recordSecurityEvent({
      eventType: "admin_mutation",
      actor: user.email,
      target: `owner_listing:${listing.slug}`,
      details: `Owner submitted rental listing for property #${propertyId} (awaiting staff verification)`,
    });

    return NextResponse.json(
      {
        ok: true,
        listing,
        message:
          "Your rental listing has been submitted for Ibhan staff verification before publication.",
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Failed to submit owner listing:", error);
    return NextResponse.json(
      { ok: false, error: "Could not submit your rental listing right now." },
      { status: 500 }
    );
  }
}
