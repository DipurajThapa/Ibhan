import { readJson } from "@/lib/api/readJson";
import { requireAdminMutationApi } from "@/lib/auth/session";
import { TENANT_REQUEST_STATUSES } from "@/lib/blog/types";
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
    return NextResponse.json({ error: "Invalid request id." }, { status: 400 });
  }

  const body = (await readJson(request)) as Record<string, unknown>;
  const status = body.status !== undefined ? String(body.status).trim() : undefined;
  if (
    status &&
    !TENANT_REQUEST_STATUSES.includes(
      status as (typeof TENANT_REQUEST_STATUSES)[number]
    )
  ) {
    return NextResponse.json({ error: "Invalid status value." }, { status: 400 });
  }

  const updated = crmRepository.updateTenantRequest(recordId, {
    status,
    assignedTo:
      body.assignedTo !== undefined ? String(body.assignedTo) : undefined,
    staffNotes:
      body.staffNotes !== undefined ? String(body.staffNotes) : undefined,
  });

  if (!updated) {
    return NextResponse.json(
      { error: "Resident repair request not found." },
      { status: 404 }
    );
  }
  return NextResponse.json({ request: updated });
}
