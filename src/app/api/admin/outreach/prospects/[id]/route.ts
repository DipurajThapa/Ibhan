import { readJson } from "@/lib/api/readJson";
import { requireAdminApi, requireAdminMutationApi } from "@/lib/auth/session";
import { ownerProspectsRepository } from "@/lib/repositories/ownerProspectsRepository";
import { NextResponse } from "next/server";

type Ctx = { params: Promise<{ id: string }> };

async function prospectId(context: Ctx): Promise<number | null> {
  const id = Number((await context.params).id);
  return Number.isInteger(id) && id > 0 ? id : null;
}

export async function GET(_request: Request, context: Ctx) {
  const auth = await requireAdminApi();
  if (auth.errorResponse) return auth.errorResponse;
  const id = await prospectId(context);
  if (!id) return NextResponse.json({ ok: false, error: "Invalid prospect ID." }, { status: 400 });
  const prospect = ownerProspectsRepository.get(id);
  if (!prospect) return NextResponse.json({ ok: false, error: "Prospect not found." }, { status: 404 });
  return NextResponse.json({ ok: true, prospect, touches: ownerProspectsRepository.listTouches(id) });
}

export async function PATCH(request: Request, context: Ctx) {
  const auth = await requireAdminMutationApi(request);
  if (auth.errorResponse) return auth.errorResponse;
  const id = await prospectId(context);
  if (!id) return NextResponse.json({ ok: false, error: "Invalid prospect ID." }, { status: 400 });
  const body = (await readJson(request)) as Record<string, unknown>;
  const result = ownerProspectsRepository.update(id, {
    assignedTo: typeof body.assignedTo === "string" ? body.assignedTo : undefined,
    doNotContact: typeof body.doNotContact === "boolean" ? body.doNotContact : undefined,
    doNotContactReason: typeof body.doNotContactReason === "string" ? body.doNotContactReason : undefined,
    status: typeof body.status === "string" ? body.status : undefined,
    notes: typeof body.notes === "string" ? body.notes : undefined,
  });
  if (!result.ok) return NextResponse.json({ ok: false, error: result.error }, { status: result.status });
  return NextResponse.json({ ok: true, prospect: result.prospect });
}
