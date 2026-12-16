import {
  clearSessionCookie,
  deleteSession,
  SESSION_COOKIE_NAME,
} from "@/lib/auth/session";
import { verifySameOrigin } from "@/lib/security/csrf";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  const csrfError = verifySameOrigin(request);
  if (csrfError) return csrfError;

  const cookieStore = await cookies();
  const sessionId = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (sessionId) {
    deleteSession(sessionId);
  }

  const response = NextResponse.json({ ok: true }, { status: 200 });
  clearSessionCookie(response, request);
  return response;
}
