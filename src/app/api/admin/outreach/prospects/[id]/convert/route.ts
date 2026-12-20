import { requireAdminMutationApi } from "@/lib/auth/session";
import { ownerProspectsRepository } from "@/lib/repositories/ownerProspectsRepository";
import { NextResponse } from "next/server";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireAdminMutationApi(request);
  if (auth.errorResponse) return auth.errorResponse;
  const id = Number((await context.params).id);
  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json({ ok: false, error: "Invalid prospect ID." }, { status: 400 });
  }
  const result = ownerProspectsRepository.convertToLead(id, auth.user.email);
  if (!result.ok) return NextResponse.json({ ok: false, error: result.error }, { status: result.status });
  return NextResponse.json(result, { status: 201 });
}
