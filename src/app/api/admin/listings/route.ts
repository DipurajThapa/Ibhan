import { readJson } from "@/lib/api/readJson";
import { requireAdminApi, requireAdminMutationApi } from "@/lib/auth/session";
import {
  rentalListingsRepository,
  type RentalListingInput,
} from "@/lib/repositories/rentalListingsRepository";
import { recordSecurityEvent } from "@/lib/security/auditLog";
import { NextResponse } from "next/server";

export async function GET() {
  const auth = await requireAdminApi();
  if (auth.errorResponse) return auth.errorResponse;
  return NextResponse.json({
    ok: true,
    listings: rentalListingsRepository.listAllAdmin(),
  });
}

export async function POST(request: Request) {
  const auth = await requireAdminMutationApi(request);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = (await readJson(request)) as Partial<RentalListingInput>;
    if (!body.title?.trim() || !body.society?.trim() || !body.configuration?.trim()) {
      return NextResponse.json(
        { ok: false, error: "Title, society, and configuration are required." },
        { status: 400 }
      );
    }
    if (!body.monthlyRent || Number(body.monthlyRent) <= 0) {
      return NextResponse.json(
        { ok: false, error: "Monthly rent must be a positive number." },
        { status: 400 }
      );
    }

    const listing = rentalListingsRepository.create({
      slug: body.slug,
      title: body.title,
      society: body.society,
      locality: body.locality || `${body.society}, Joka`,
      configuration: body.configuration,
      areaSqft: body.areaSqft,
      furnishing: body.furnishing,
      monthlyRent: Number(body.monthlyRent),
      securityDeposit: Number(body.securityDeposit || 0),
      maintenanceCharges: body.maintenanceCharges,
      availableFrom: body.availableFrom,
      eligibility: body.eligibility,
      description: body.description || "",
      amenities: Array.isArray(body.amenities) ? body.amenities : [],
      nearby: Array.isArray(body.nearby) ? body.nearby : [],
      photos: Array.isArray(body.photos) ? body.photos : [],
      status: body.status,
      verified: Boolean(body.verified),
    });

    recordSecurityEvent({
      eventType: "admin_mutation",
      actor: auth.user.email,
      target: `rental_listing:${listing.slug}`,
      details: `Created listing (${listing.status}, verified=${listing.verified})`,
    });

    return NextResponse.json({ ok: true, listing }, { status: 201 });
  } catch (error) {
    console.error("Failed to create rental listing:", error);
    return NextResponse.json(
      { ok: false, error: "Could not save rental listing." },
      { status: 500 }
    );
  }
}
