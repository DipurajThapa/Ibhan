import { readJson } from "@/lib/api/readJson";
import { requireAdminMutationApi } from "@/lib/auth/session";
import { CALLBACK_STATUSES } from "@/lib/blog/types";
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
    return NextResponse.json({ error: "Invalid callback id." }, { status: 400 });
  }

  const body = (await readJson(request)) as Record<string, unknown>;
  const status = body.status !== undefined ? String(body.status).trim() : undefined;
  if (
    status &&
    !CALLBACK_STATUSES.includes(status as (typeof CALLBACK_STATUSES)[number]) &&
    status !== "received"
  ) {
    return NextResponse.json({ error: "Invalid status value." }, { status: 400 });
  }

  const updated = crmRepository.updateCallback(recordId, {
    status,
    staffNotes:
      body.staffNotes !== undefined ? String(body.staffNotes) : undefined,
  }, auth.user.email);

  if (!updated) {
    return NextResponse.json({ error: "Callback not found." }, { status: 404 });
  }
  return NextResponse.json({ callback: updated });
}
