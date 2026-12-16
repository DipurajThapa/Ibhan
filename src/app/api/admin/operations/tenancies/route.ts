import { requireAdminApi } from "@/lib/auth/session";
import { operationsRepository } from "@/lib/repositories/operationsRepository";
import { NextResponse } from "next/server";

export async function GET() {
  const auth = await requireAdminApi();
  if (auth.errorResponse) return auth.errorResponse;
  return NextResponse.json({
    ok: true,
    tenancies: operationsRepository.listActiveAndScheduledTenancies(),
  });
}
