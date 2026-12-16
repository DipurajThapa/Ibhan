import { hasCommitment } from "@/lib/repositories/listingAvailability";
import { readJson } from "@/lib/api/readJson";
import { requireAdminMutationApi } from "@/lib/auth/session";
import {
  rentalListingsRepository,
  type RentalListingInput,
} from "@/lib/repositories/rentalListingsRepository";
import { recordSecurityEvent } from "@/lib/security/auditLog";
import { NextResponse } from "next/server";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminMutationApi(request);
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  const listingId = Number(id);
  if (!Number.isInteger(listingId) || listingId <= 0) {
    return NextResponse.json({ ok: false, error: "Invalid listing ID." }, { status: 400 });
  }

  try {
    const body = (await readJson(request)) as Partial<RentalListingInput>;
    if (body.status && body.status !== rentalListingsRepository.getById(listingId)?.status && hasCommitment(listingId)) {
      return NextResponse.json({ ok: false, error: "Resolve the reservation, approval or tenancy before changing availability." }, { status: 409 });
    }
    const updated = rentalListingsRepository.update(listingId, body);
    if (!updated) {
      return NextResponse.json({ ok: false, error: "Listing not found." }, { status: 404 });
    }

    recordSecurityEvent({
      eventType: "admin_mutation",
      actor: auth.user.email,
      target: `rental_listing:${updated.slug}`,
      details: `Updated listing (${updated.status}, verified=${updated.verified})`,
    });

    return NextResponse.json({ ok: true, listing: updated });
  } catch (error) {
    console.error("Failed to update rental listing:", error);
    return NextResponse.json(
      { ok: false, error: "Could not update rental listing." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminMutationApi(request);
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  const listingId = Number(id);
  if (!Number.isInteger(listingId) || listingId <= 0) {
    return NextResponse.json({ ok: false, error: "Invalid listing ID." }, { status: 400 });
  }

  const deleted = rentalListingsRepository.delete(listingId);
  if (deleted === "linked") {
    return NextResponse.json(
      { ok: false, error: "This listing has linked records. Keep it off the market instead of deleting it." },
      { status: 409 }
    );
  }
  if (!deleted) {
    return NextResponse.json({ ok: false, error: "Listing not found." }, { status: 404 });
  }

  recordSecurityEvent({
    eventType: "admin_mutation",
    actor: auth.user.email,
    target: `rental_listing:${listingId}`,
    details: "Deleted rental listing",
  });

  return NextResponse.json({ ok: true });
}
