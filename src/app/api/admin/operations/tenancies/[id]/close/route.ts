import { readJson } from "@/lib/api/readJson";
import { requireAdminMutationApi } from "@/lib/auth/session";
import { operationsRepository } from "@/lib/repositories/operationsRepository";
import { NextResponse } from "next/server";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminMutationApi(request);
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  const tenancyId = Number(id);
  if (!Number.isInteger(tenancyId) || tenancyId <= 0) {
    return NextResponse.json({ ok: false, error: "Invalid tenancy ID." }, { status: 400 });
  }

  try {
    const body = (await readJson(request)) as {
      keysReturned?: boolean;
      depositSettlementNotes?: string;
      moveOutNotes?: string;
    };
    const res = operationsRepository.closeTenancyAndRevokeAccess(tenancyId, {
      keysReturned: Boolean(body.keysReturned),
      depositSettlementNotes: body.depositSettlementNotes,
      moveOutNotes: body.moveOutNotes,
      adminEmail: auth.user.email,
    });
    if (!res.ok) {
      return NextResponse.json(res, { status: res.error === "Tenancy not found." ? 404 : 400 });
    }
    return NextResponse.json(res, { status: 200 });
  } catch {
    return NextResponse.json({ ok: false, error: "Could not end tenancy." }, { status: 500 });
  }
}
