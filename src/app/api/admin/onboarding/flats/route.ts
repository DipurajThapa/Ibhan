import { readJson } from "@/lib/api/readJson";
import { requireAdminApi, requireAdminMutationApi } from "@/lib/auth/session";
import {
  leadFlatsRepository,
  onboardingFeeFor,
  type FlatScope,
} from "@/lib/repositories/leadFlatsRepository";
import { NextResponse } from "next/server";

function leadIdFrom(raw: unknown): number | null {
  const id = Number(raw);
  return Number.isInteger(id) && id > 0 ? id : null;
}

export async function GET(request: Request) {
  const auth = await requireAdminApi();
  if (auth.errorResponse) return auth.errorResponse;
  const leadId = leadIdFrom(new URL(request.url).searchParams.get("leadId"));
  if (!leadId) return NextResponse.json({ ok: false, error: "Valid leadId is required." }, { status: 400 });
  const flats = leadFlatsRepository.list(leadId).map((f) => ({ ...f, feeInr: onboardingFeeFor(f.carpetAreaSqft) }));
  return NextResponse.json({
    ok: true,
    flats,
    totalFeeInr: flats.reduce((sum, f) => sum + f.feeInr, 0),
  });
}

export async function POST(request: Request) {
  const auth = await requireAdminMutationApi(request);
  if (auth.errorResponse) return auth.errorResponse;
  const body = (await readJson(request)) as {
    leadId?: number;
    society?: string;
    unitNumber?: string;
    floor?: string;
    configuration?: string;
    carpetAreaSqft?: number;
    scope?: string;
  };
  const leadId = leadIdFrom(body.leadId);
  if (!leadId) return NextResponse.json({ ok: false, error: "Valid leadId is required." }, { status: 400 });
  const result = leadFlatsRepository.add({
    leadId,
    society: String(body.society || ""),
    unitNumber: String(body.unitNumber || ""),
    floor: body.floor,
    configuration: body.configuration,
    carpetAreaSqft: Number(body.carpetAreaSqft || 0),
    scope: (body.scope || "care") as FlatScope,
  });
  if (!result.ok) return NextResponse.json({ ok: false, error: result.error }, { status: result.status });
  return NextResponse.json(
    { ok: true, flat: { ...result.flat, feeInr: onboardingFeeFor(result.flat.carpetAreaSqft) } },
    { status: 201 }
  );
}

export async function DELETE(request: Request) {
  const auth = await requireAdminMutationApi(request);
  if (auth.errorResponse) return auth.errorResponse;
  const params = new URL(request.url).searchParams;
  const leadId = leadIdFrom(params.get("leadId"));
  const flatId = leadIdFrom(params.get("flatId"));
  if (!leadId || !flatId) return NextResponse.json({ ok: false, error: "Invalid request." }, { status: 400 });
  if (!leadFlatsRepository.remove(leadId, flatId)) {
    return NextResponse.json({ ok: false, error: "Flat not found or already onboarded." }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
