import { requireAdminApi } from "@/lib/auth/session";
import { crmRepository } from "@/lib/repositories/crmRepository";
import { NextResponse } from "next/server";

export async function GET(request: Request) {
  const auth = await requireAdminApi();
  if (auth.errorResponse) return auth.errorResponse;

  const { searchParams } = new URL(request.url);
  const status = searchParams.get("status") || undefined;
  const enquiries = crmRepository.listOwnerEnquiries(status);
  return NextResponse.json({ enquiries });
}
