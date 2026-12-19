import { requireAdminApi } from "@/lib/auth/session";
import { ownerProspectsRepository } from "@/lib/repositories/ownerProspectsRepository";
import { NextResponse } from "next/server";

export async function GET() {
  const auth = await requireAdminApi();
  if (auth.errorResponse) return auth.errorResponse;
  return NextResponse.json({ ok: true, societies: ownerProspectsRepository.societyReport() });
}
