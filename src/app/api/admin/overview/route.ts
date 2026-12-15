import { requireAdminApi } from "@/lib/auth/session";
import { crmRepository } from "@/lib/repositories/crmRepository";
import { NextResponse } from "next/server";

export async function GET() {
  const auth = await requireAdminApi();
  if (auth.errorResponse) return auth.errorResponse;

  const stats = crmRepository.getOverviewStats();
  return NextResponse.json({ stats });
}
