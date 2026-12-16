import { requireAdminApi } from "@/lib/auth/session";
import { appointmentsRepository } from "@/lib/repositories/appointmentsRepository";
import { NextResponse } from "next/server";

export async function GET() {
  const auth = await requireAdminApi();
  if (auth.errorResponse) return auth.errorResponse;
  return NextResponse.json({
    ok: true,
    appointments: appointmentsRepository.listAll(),
  });
}
