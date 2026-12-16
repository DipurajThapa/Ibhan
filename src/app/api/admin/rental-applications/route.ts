import { requireAdminApi } from "@/lib/auth/session";
import { rentalApplicationsRepository } from "@/lib/repositories/rentalApplicationsRepository";
import { NextResponse } from "next/server";

export async function GET() {
  const auth = await requireAdminApi();
  if (auth.errorResponse) return auth.errorResponse;
  return NextResponse.json({
    ok: true,
    applications: rentalApplicationsRepository.listAll(),
  });
}
