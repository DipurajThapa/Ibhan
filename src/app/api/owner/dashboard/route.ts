import { getAuthenticatedUser } from "@/lib/auth/session";
import { operationsRepository } from "@/lib/repositories/operationsRepository";
import { assertPropertyAccess } from "@/lib/security/propertyAccess";
import { NextResponse } from "next/server";

export async function GET(request: Request) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ ok: false, error: "Sign in required." }, { status: 401 });
  }
  if (user.role !== "owner" && user.role !== "admin") {
    return NextResponse.json(
      { ok: false, error: "Property owner access required." },
      { status: 403 }
    );
  }

  const rawPropertyId = new URL(request.url).searchParams.get("propertyId");
  let propertyId: number | undefined;
  if (rawPropertyId !== null && rawPropertyId !== "") {
    propertyId = Number(rawPropertyId);
    if (!Number.isInteger(propertyId) || propertyId <= 0) {
      return NextResponse.json({ ok: false, error: "Invalid propertyId." }, { status: 400 });
    }
    const accessErr = assertPropertyAccess(user, propertyId, "owner_dashboard");
    if (accessErr) return accessErr;
  }

  const dashboard = operationsRepository.getOwnerDashboard(user, { propertyId });
  return NextResponse.json({ ok: true, ...dashboard });
}
