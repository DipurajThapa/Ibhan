import { readJson } from "@/lib/api/readJson";
import { requireAdminMutationApi } from "@/lib/auth/session";
import { rentalWorkflowRepository } from "@/lib/repositories/rentalWorkflowRepository";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  const auth = await requireAdminMutationApi(request);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = (await readJson(request)) as {
      listingId?: number;
      applicationId?: number;
      leadId?: number;
      hoursValid?: number;
      notes?: string;
    };
    const listingId = Number(body.listingId);
    if (!Number.isInteger(listingId) || listingId <= 0) {
      return NextResponse.json({ ok: false, error: "Valid listingId is required." }, { status: 400 });
    }

    const res = rentalWorkflowRepository.reserveProperty({
      listingId,
      applicationId: body.applicationId ? Number(body.applicationId) : null,
      leadId: body.leadId ? Number(body.leadId) : null,
      hoursValid: body.hoursValid ? Number(body.hoursValid) : 48,
      reservedBy: auth.user.email,
      notes: body.notes,
    });
    if (!res.ok) {
      return NextResponse.json(res, { status: res.conflict ? 409 : 400 });
    }
    return NextResponse.json(res, { status: 201 });
  } catch {
    return NextResponse.json({ ok: false, error: "Could not reserve property." }, { status: 500 });
  }
}
