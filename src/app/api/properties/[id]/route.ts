import { readJson } from "@/lib/api/readJson";
import { getAuthenticatedUser } from "@/lib/auth/session";
import {
  missingProfileFields,
  propertyProfileRepository,
  resolveProfileActor,
} from "@/lib/repositories/propertyProfileRepository";
import { ownerConsentsRepository } from "@/lib/repositories/ownerConsentsRepository";
import { recordSecurityEvent } from "@/lib/security/auditLog";
import { verifySameOrigin } from "@/lib/security/csrf";
import { NextResponse } from "next/server";

async function resolve(context: { params: Promise<{ id: string }> }) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return { error: NextResponse.json({ ok: false, error: "Sign in required." }, { status: 401 }) };
  }
  const propertyId = Number((await context.params).id);
  if (!Number.isInteger(propertyId) || propertyId <= 0) {
    return { error: NextResponse.json({ ok: false, error: "Invalid property." }, { status: 400 }) };
  }
  const actor = resolveProfileActor(user, propertyId);
  if (!actor) {
    recordSecurityEvent({
      eventType: "rbac_denied",
      actor: user.email,
      target: `property_profile:${propertyId}`,
      details: `Role ${user.role} denied property profile access`,
    });
    return {
      error: NextResponse.json(
        { ok: false, error: "You do not have access to this property." },
        { status: 403 }
      ),
    };
  }
  return { user, propertyId, actor };
}

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const r = await resolve(context);
  if ("error" in r) return r.error;
  const profile = propertyProfileRepository.getProfile(r.propertyId);
  if (!profile) return NextResponse.json({ ok: false, error: "Property not found." }, { status: 404 });
  return NextResponse.json({
    ok: true,
    actor: r.actor,
    profile,
    missingFields: missingProfileFields(profile),
    rentalAuthorityRecorded: ownerConsentsRepository.hasActiveRentalAuthorityForProperty(r.propertyId),
    changes: propertyProfileRepository.listChanges(r.propertyId),
  });
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const csrf = verifySameOrigin(request);
  if (csrf) return csrf;
  const r = await resolve(context);
  if ("error" in r) return r.error;
  const body = (await readJson(request).catch(() => null)) as { changes?: Record<string, unknown> } | null;
  const result = propertyProfileRepository.submitChanges({
    propertyId: r.propertyId,
    actor: r.actor,
    actorEmail: r.user.email,
    changes: body?.changes ?? {},
  });
  if (!result.ok) return NextResponse.json(result, { status: 400 });
  return NextResponse.json({ ...result, missingFields: missingProfileFields(result.profile) });
}
