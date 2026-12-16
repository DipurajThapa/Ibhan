import { readJson } from "@/lib/api/readJson";
import { requireAdminMutationApi } from "@/lib/auth/session";
import { onboardingRepository } from "@/lib/repositories/onboardingRepository";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  const auth = await requireAdminMutationApi(request);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = (await readJson(request)) as {
      leadId?: number;
      unitNumber?: string;
      servicePackage?: string;
      visitFrequency?: string;
      overrideReason?: string;
    };
    const leadId = Number(body.leadId);
    if (!Number.isInteger(leadId) || leadId <= 0) {
      return NextResponse.json({ ok: false, error: "Valid leadId is required." }, { status: 400 });
    }

    const result = onboardingRepository.convertLeadToOwner({
      leadId,
      unitNumber: body.unitNumber,
      servicePackage: body.servicePackage,
      visitFrequency: body.visitFrequency,
      adminEmail: auth.user.email,
      overrideReason: body.overrideReason,
    });

    if (!result.ok) {
      return NextResponse.json(result, { status: 400 });
    }
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    console.error("Failed to convert lead to owner:", error);
    return NextResponse.json(
      { ok: false, error: "Could not complete owner conversion right now." },
      { status: 500 }
    );
  }
}
