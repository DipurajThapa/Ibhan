import {
  checkRateLimit,
  clearRateLimit,
  clientAddress,
  consumeRateLimit,
  hasRecentAttempts,
} from "@/lib/api/rateLimit";
import { readJson } from "@/lib/api/readJson";
import {
  applySessionCookie,
  authenticateCredentials,
  createSession,
} from "@/lib/auth/session";
import { recordSecurityEvent } from "@/lib/security/auditLog";
import { NextResponse } from "next/server";

const MAX_ATTEMPTS_PER_VISITOR = 10;
const MAX_ATTEMPTS_PER_ACCOUNT = 50;
const MAX_EXTRA_FIRST_TRIES_PER_ACCOUNT = 200;

function tooManyAttempts(retryAfterSeconds: number) {
  return NextResponse.json(
    {
      ok: false,
      error: "Too many sign-in attempts. Please wait a few minutes.",
    },
    { status: 429, headers: { "Retry-After": String(retryAfterSeconds) } }
  );
}

export async function POST(request: Request) {
  const rate = checkRateLimit(request, "auth-login", 20);
  if (!rate.allowed) {
    return tooManyAttempts(rate.retryAfterSeconds);
  }

  try {
    const body = (await readJson(request)) as {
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

    // A stranger's wrong guesses must not lock the owner out, so the strict limit
    // is per visitor. The looser one slows guessing spread over many addresses.
    // Past it, a visitor's first try still counts, up to a ceiling.
    // ponytail: an attacker with 250+ addresses can still block an account for five
    // minutes. Recognise devices that signed in before if that ever happens.
    const accountKey = `auth-account:${email.toLowerCase().slice(0, 254)}`;
    const visitorKey = `${accountKey}:${clientAddress(request)}`;
    const firstTry = !hasRecentAttempts(visitorKey);
    const visitorRate = consumeRateLimit(visitorKey, MAX_ATTEMPTS_PER_VISITOR);
    if (!visitorRate.allowed) {
      return tooManyAttempts(visitorRate.retryAfterSeconds);
    }
    const accountRate = consumeRateLimit(accountKey, MAX_ATTEMPTS_PER_ACCOUNT);
    if (
      !accountRate.allowed &&
      !(
        firstTry &&
        consumeRateLimit(
          `${accountKey}:first-tries`,
          MAX_EXTRA_FIRST_TRIES_PER_ACCOUNT
        ).allowed
      )
    ) {
      return tooManyAttempts(accountRate.retryAfterSeconds);
    }

    const user = authenticateCredentials(email, password);
    if (!user) {
      recordSecurityEvent({
        eventType: "auth_login_failed",
        actor: email.toLowerCase().slice(0, 120),
        target: "/api/auth/login",
        details: "Invalid credentials or inactive account",
      });
      return NextResponse.json(
        {
          ok: false,
          error: "Email or password did not match our records.",
        },
        { status: 401 }
      );
    }

    clearRateLimit(visitorKey);
    clearRateLimit(accountKey);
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
