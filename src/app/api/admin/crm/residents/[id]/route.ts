import { requireAdminMutationApi } from "@/lib/auth/session";
import { crmRepository } from "@/lib/repositories/crmRepository";
import { NextResponse } from "next/server";

const MIN_PASSWORD_LENGTH = 8;

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminMutationApi(request);
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  const residentId = Number(id);
  if (!Number.isInteger(residentId) || residentId <= 0) {
    return NextResponse.json({ error: "Invalid resident id." }, { status: 400 });
  }

  const body = (await request.json().catch(() => null)) as {
    password?: unknown;
    active?: unknown;
  } | null;
  const password = typeof body?.password === "string" ? body.password : undefined;
  const active = typeof body?.active === "boolean" ? body.active : undefined;

  if (password === undefined && active === undefined) {
    return NextResponse.json(
      { error: "Provide a new password or an account status." },
      { status: 400 }
    );
  }
  if (password !== undefined && password.length < MIN_PASSWORD_LENGTH) {
    return NextResponse.json(
      { error: "The new password needs at least 8 characters." },
      { status: 400 }
    );
  }

  if (!crmRepository.updateResidentAccess(residentId, { password, active })) {
    return NextResponse.json({ error: "Resident not found." }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
