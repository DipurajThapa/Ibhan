import { readJson } from "@/lib/api/readJson";
import { requireAdminApi, requireAdminMutationApi } from "@/lib/auth/session";
import {
  ASSIGNABLE_ROLES,
  stakeholdersRepository,
  type AssignableRole,
} from "@/lib/repositories/stakeholdersRepository";
import { NextResponse } from "next/server";

function parseId(raw: string): number | null {
  const id = Number(raw);
  return Number.isInteger(id) && id > 0 ? id : null;
}

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireAdminApi();
  if (auth.errorResponse) return auth.errorResponse;
  const propertyId = parseId((await context.params).id);
  if (!propertyId) return NextResponse.json({ ok: false, error: "Invalid property." }, { status: 400 });
  return NextResponse.json({ ok: true, stakeholders: stakeholdersRepository.list(propertyId) });
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireAdminMutationApi(request);
  if (auth.errorResponse) return auth.errorResponse;
  const propertyId = parseId((await context.params).id);
  if (!propertyId) return NextResponse.json({ ok: false, error: "Invalid property." }, { status: 400 });
  const body = (await readJson(request)) as {
    role?: string;
    email?: string;
    fullName?: string;
    phone?: string;
    canApproveExpenses?: boolean;
    poaDocumentId?: number;
  };
  if (!ASSIGNABLE_ROLES.includes(body.role as AssignableRole)) {
    return NextResponse.json(
      { ok: false, error: "Role must be assigned_agent, co_owner or delegate." },
      { status: 400 }
    );
  }
  const result = stakeholdersRepository.add({
    propertyId,
    role: body.role as AssignableRole,
    email: String(body.email || ""),
    fullName: body.fullName,
    phone: body.phone,
    canApproveExpenses: Boolean(body.canApproveExpenses),
    poaDocumentId: body.poaDocumentId ? Number(body.poaDocumentId) : undefined,
    adminEmail: auth.user.email,
  });
  if (!result.ok) return NextResponse.json({ ok: false, error: result.error }, { status: result.status });
  return NextResponse.json(result, { status: 201 });
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireAdminMutationApi(request);
  if (auth.errorResponse) return auth.errorResponse;
  const propertyId = parseId((await context.params).id);
  const stakeholderId = parseId(new URL(request.url).searchParams.get("stakeholderId") || "");
  if (!propertyId || !stakeholderId) {
    return NextResponse.json({ ok: false, error: "Invalid request." }, { status: 400 });
  }
  if (!stakeholdersRepository.deactivate(propertyId, stakeholderId, auth.user.email)) {
    return NextResponse.json({ ok: false, error: "Link not found or is the primary owner." }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
