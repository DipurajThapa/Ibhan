import { inTransaction } from "@/lib/db/client";
import { readJson } from "@/lib/api/readJson";
import { requireAdminMutationApi } from "@/lib/auth/session";
import { rentalWorkflowRepository } from "@/lib/repositories/rentalWorkflowRepository";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  const auth = await requireAdminMutationApi(request);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = (await readJson(request)) as {
      applicationId?: number;
      leadId?: number;
      startDate?: string;
      endDate?: string;
    };
    const applicationId = Number(body.applicationId);
    const leadId = Number(body.leadId);
    if (!applicationId || !leadId || !body.startDate) {
      return NextResponse.json(
        { ok: false, error: "applicationId, leadId, and startDate are required." },
        { status: 400 }
      );
    }

    const res = inTransaction(() => rentalWorkflowRepository.closeRentalDeal({
      applicationId,
      leadId,
      startDate: body.startDate!,
      endDate: body.endDate,
      adminEmail: auth.user.email,
    }));
    if (!res.ok) return NextResponse.json(res, { status: 400 });
    return NextResponse.json(res, { status: 200 });
  } catch {
    return NextResponse.json({ ok: false, error: "Could not close rental deal." }, { status: 500 });
  }
}
