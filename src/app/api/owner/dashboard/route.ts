import { getAuthenticatedUser } from "@/lib/auth/session";
import { operationsRepository } from "@/lib/repositories/operationsRepository";
import { NextResponse } from "next/server";

export async function GET() {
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
  const dashboard = operationsRepository.getOwnerDashboard(user);
  return NextResponse.json({ ok: true, ...dashboard });
}
