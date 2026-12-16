import { readJson } from "@/lib/api/readJson";
import { requireAdminApi, requireAdminMutationApi } from "@/lib/auth/session";
import { rentalWorkflowRepository } from "@/lib/repositories/rentalWorkflowRepository";
import { NextResponse } from "next/server";

export async function GET(request: Request) {
  const auth = await requireAdminApi();
  if (auth.errorResponse) return auth.errorResponse;
  const listingId = Number(new URL(request.url).searchParams.get("listingId") || 0);
  if (!Number.isInteger(listingId) || listingId <= 0) {
    return NextResponse.json({ ok: false, error: "Valid listingId is required." }, { status: 400 });
  }
  return NextResponse.json({
    ok: true,
    offers: rentalWorkflowRepository.listOffersForListing(listingId),
  });
}

export async function POST(request: Request) {
  const auth = await requireAdminMutationApi(request);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = (await readJson(request)) as {
      leadId?: number;
      listingId?: number;
      offeredBy?: "tenant" | "owner";
      proposedRent?: number;
      proposedDeposit?: number;
      proposedMoveIn?: string;
      conditions?: string;
    };
    const leadId = Number(body.leadId);
    const listingId = Number(body.listingId);
    if (!leadId || !listingId || !body.proposedRent || Number(body.proposedRent) <= 0) {
      return NextResponse.json(
        { ok: false, error: "leadId, listingId, and positive proposedRent are required." },
        { status: 400 }
      );
    }

    const offer = rentalWorkflowRepository.createOffer({
      leadId,
      listingId,
      offeredBy: body.offeredBy === "owner" ? "owner" : "tenant",
      proposedRent: Number(body.proposedRent),
      proposedDeposit: Number(body.proposedDeposit || 0),
      proposedMoveIn: body.proposedMoveIn,
      conditions: body.conditions,
      actorEmail: auth.user.email,
    });
    return NextResponse.json({ ok: true, offer }, { status: 201 });
  } catch {
    return NextResponse.json({ ok: false, error: "Could not record offer." }, { status: 500 });
  }
}
