import { getAuthenticatedUser } from "@/lib/auth/session";
import { NextResponse } from "next/server";

export async function GET() {
  const user = await getAuthenticatedUser();
  return NextResponse.json({
    ok: true,
    authenticated: Boolean(user),
    user,
  });
}
