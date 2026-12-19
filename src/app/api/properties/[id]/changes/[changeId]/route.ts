import { readJson } from "@/lib/api/readJson";
import { getAuthenticatedUser } from "@/lib/auth/session";
import {
  propertyProfileRepository,
  resolveProfileActor,
} from "@/lib/repositories/propertyProfileRepository";
import { verifySameOrigin } from "@/lib/security/csrf";
import { NextResponse } from "next/server";

/** Only an owner (or staff) can confirm a property manager's or delegate's commercial change. */
export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string; changeId: string }> }
) {
  const csrf = verifySameOrigin(request);
  if (csrf) return csrf;
  const user = await getAuthenticatedUser();
  if (!user) return NextResponse.json({ ok: false, error: "Sign in required." }, { status: 401 });
  const params = await context.params;
  const propertyId = Number(params.id);
  const changeId = Number(params.changeId);
  if (!Number.isInteger(propertyId) || !Number.isInteger(changeId)) {
    return NextResponse.json({ ok: false, error: "Invalid request." }, { status: 400 });
  }
  const actor = resolveProfileActor(user, propertyId);
  if (actor !== "owner" && actor !== "staff") {
    return NextResponse.json(
      { ok: false, error: "Only the owner can confirm this change." },
      { status: 403 }
    );
  }
  const body = (await readJson(request).catch(() => null)) as { decision?: string } | null;
  if (body?.decision !== "approved" && body?.decision !== "rejected") {
    return NextResponse.json({ ok: false, error: "Decision must be approved or rejected." }, { status: 400 });
  }
  const result = propertyProfileRepository.decideChange({
    propertyId,
    changeId,
    decision: body.decision,
    deciderEmail: user.email,
  });
  if (!result.ok) return NextResponse.json({ ok: false, error: result.error }, { status: result.status });
  return NextResponse.json(result);
}
