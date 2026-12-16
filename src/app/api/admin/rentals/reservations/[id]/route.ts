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
  const reservationId = Number(id);
  if (!Number.isInteger(reservationId) || reservationId <= 0) {
    return NextResponse.json({ ok: false, error: "Invalid reservation ID." }, { status: 400 });
  }

  try {
    const body = (await readJson(request)) as { status?: "cancelled" | "expired" };
    const status = body.status === "expired" ? "expired" : "cancelled";
    const ok = rentalWorkflowRepository.releaseReservation(reservationId, status, auth.user.email);
    if (!ok) return NextResponse.json({ ok: false, error: "Not found." }, { status: 404 });
    return NextResponse.json({ ok: true, status });
  } catch {
    return NextResponse.json({ ok: false, error: "Could not release reservation." }, { status: 500 });
  }
}
