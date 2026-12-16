import { readJson } from "@/lib/api/readJson";
import { requireAdminMutationApi } from "@/lib/auth/session";
import { rentalWorkflowRepository } from "@/lib/repositories/rentalWorkflowRepository";
import { NextResponse } from "next/server";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ tenancyId: string }> }
) {
  const auth = await requireAdminMutationApi(request);
  if (auth.errorResponse) return auth.errorResponse;

  const { tenancyId } = await context.params;
  const id = Number(tenancyId);
  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json({ ok: false, error: "Invalid tenancy ID." }, { status: 400 });
  }

  try {
    const body = (await readJson(request)) as {
      inspectionDone?: boolean;
      inventoryRecorded?: boolean;
      keysHandedOver?: boolean;
      meterReading?: string;
      documentsVerified?: boolean;
      tenantAcknowledged?: boolean;
      outstandingActions?: string;
    };
    const handover = rentalWorkflowRepository.updateHandover(id, body);
    if (!handover) {
      return NextResponse.json({ ok: false, error: "Handover checklist not found." }, { status: 404 });
    }
    return NextResponse.json({ ok: true, handover });
  } catch {
    return NextResponse.json({ ok: false, error: "Could not update handover." }, { status: 500 });
  }
}
