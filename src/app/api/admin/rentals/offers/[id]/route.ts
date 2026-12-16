import { readJson } from "@/lib/api/readJson";
import { requireAdminMutationApi } from "@/lib/auth/session";
import { rentalWorkflowRepository } from "@/lib/repositories/rentalWorkflowRepository";
import { NextResponse } from "next/server";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminMutationApi(request);
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  const offerId = Number(id);
  if (!Number.isInteger(offerId) || offerId <= 0) {
    return NextResponse.json({ ok: false, error: "Invalid offer ID." }, { status: 400 });
  }

  try {
    const body = (await readJson(request)) as {
      decision?: "accepted" | "rejected" | "countered";
    };
    if (
      body.decision !== "accepted" &&
      body.decision !== "rejected" &&
      body.decision !== "countered"
    ) {
      return NextResponse.json({ ok: false, error: "Invalid offer decision." }, { status: 400 });
    }
    const offer = rentalWorkflowRepository.decideOffer(offerId, body.decision, auth.user.email);
    if (!offer) return NextResponse.json({ ok: false, error: "Offer not found." }, { status: 404 });
    return NextResponse.json({ ok: true, offer });
  } catch {
    return NextResponse.json({ ok: false, error: "Could not update offer." }, { status: 500 });
  }
}
