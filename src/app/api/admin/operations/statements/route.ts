import { readJson } from "@/lib/api/readJson";
import { requireAdminMutationApi } from "@/lib/auth/session";
import { operationsRepository } from "@/lib/repositories/operationsRepository";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  const auth = await requireAdminMutationApi(request);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = (await readJson(request)) as {
      propertyId?: number;
      periodMonth?: string;
      rentReceivedInr?: number;
      managementFeeInr?: number;
      summaryNotes?: string;
    };
    const propertyId = Number(body.propertyId);
    const periodMonth = String(body.periodMonth || "").trim();
    if (!Number.isInteger(propertyId) || propertyId <= 0 || !/^\d{4}-\d{2}$/.test(periodMonth)) {
      return NextResponse.json(
        { ok: false, error: "Valid propertyId and periodMonth (YYYY-MM) are required." },
        { status: 400 }
      );
    }

    const statement = operationsRepository.compileAndPublishStatement({
      propertyId,
      periodMonth,
      rentReceivedInr: Number(body.rentReceivedInr || 0),
      managementFeeInr: Number(body.managementFeeInr || 0),
      summaryNotes: body.summaryNotes,
      adminEmail: auth.user.email,
    });
    return NextResponse.json({ ok: true, statement }, { status: 201 });
  } catch {
    return NextResponse.json({ ok: false, error: "Could not publish monthly statement." }, { status: 500 });
  }
}
