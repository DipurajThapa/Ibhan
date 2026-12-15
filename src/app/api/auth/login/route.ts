import { checkRateLimit } from "@/lib/api/rateLimit";
import {
  applySessionCookie,
  authenticateCredentials,
  createSession,
} from "@/lib/auth/session";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  const rate = checkRateLimit(request, "auth-login", 20);
  if (!rate.allowed) {
    return NextResponse.json(
      {
        ok: false,
        error: "Too many sign-in attempts. Please wait a few minutes.",
      },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } }
    );
  }

  try {
    const body = (await request.json()) as {
      email?: string;
      password?: string;
    };

    const email = String(body.email || "").trim();
    const password = String(body.password || "");

    if (!email || !password) {
      return NextResponse.json(
        { ok: false, error: "Please enter both your email and password." },
        { status: 400 }
      );
    }

    const user = authenticateCredentials(email, password);
    if (!user) {
      return NextResponse.json(
        {
          ok: false,
          error: "Email or password did not match our resident records.",
        },
        { status: 401 }
      );
    }

    const { sessionId } = createSession(user.id);
    const response = NextResponse.json({ ok: true, user }, { status: 200 });
    applySessionCookie(response, sessionId, request);
    return response;
  } catch (error) {
    console.error("Sign-in failed:", error);
    return NextResponse.json(
      { ok: false, error: "Could not sign you in right now." },
      { status: 500 }
    );
  }
}
