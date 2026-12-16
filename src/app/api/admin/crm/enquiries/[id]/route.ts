import { readJson } from "@/lib/api/readJson";
import { requireAdminMutationApi } from "@/lib/auth/session";
import { OWNER_ENQUIRY_STATUSES } from "@/lib/blog/types";
import { crmRepository } from "@/lib/repositories/crmRepository";
import { NextResponse } from "next/server";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminMutationApi(request);
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  const recordId = Number(id);
  if (!Number.isInteger(recordId) || recordId <= 0) {
    return NextResponse.json({ error: "Invalid enquiry id." }, { status: 400 });
  }

  const body = (await readJson(request)) as Record<string, unknown>;
  const status = body.status !== undefined ? String(body.status).trim() : undefined;
  if (
    status &&
    !OWNER_ENQUIRY_STATUSES.includes(
      status as (typeof OWNER_ENQUIRY_STATUSES)[number]
    ) &&
    status !== "received"
  ) {
    return NextResponse.json({ error: "Invalid status value." }, { status: 400 });
  }

  const updated = crmRepository.updateOwnerEnquiry(recordId, {
    status,
    staffNotes:
      body.staffNotes !== undefined ? String(body.staffNotes) : undefined,
  }, auth.user.email);

  if (!updated) {
    return NextResponse.json({ error: "Enquiry not found." }, { status: 404 });
  }
  return NextResponse.json({ enquiry: updated });
}
