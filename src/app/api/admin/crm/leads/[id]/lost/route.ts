import { readJson } from "@/lib/api/readJson";
import { requireAdminMutationApi } from "@/lib/auth/session";
import {
  rentalWorkflowRepository,
  type LostLeadReason,
} from "@/lib/repositories/rentalWorkflowRepository";
import { NextResponse } from "next/server";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminMutationApi(request);
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  const leadId = Number(id);
  if (!Number.isInteger(leadId) || leadId <= 0) {
    return NextResponse.json({ ok: false, error: "Invalid lead ID." }, { status: 400 });
  }

  try {
    const body = (await readJson(request)) as {
      reason?: LostLeadReason;
      retainForNurturing?: boolean;
    };
    if (!body.reason) {
      return NextResponse.json({ ok: false, error: "Select a lost lead reason." }, { status: 400 });
    }
    const res = rentalWorkflowRepository.closeLostLead({
      leadId,
      reason: body.reason,
      retainForNurturing: Boolean(body.retainForNurturing),
      actorEmail: auth.user.email,
    });
    if (!res.ok) return NextResponse.json(res, { status: 400 });
    return NextResponse.json(res, { status: 200 });
  } catch {
    return NextResponse.json({ ok: false, error: "Could not close lead." }, { status: 500 });
  }
}
