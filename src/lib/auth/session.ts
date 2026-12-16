import { randomBytes } from "node:crypto";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { getDb } from "@/lib/db/client";
import { recordSecurityEvent } from "@/lib/security/auditLog";
import { verifySameOrigin } from "@/lib/security/csrf";
import { io } from "next/cache";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

export const SESSION_COOKIE_NAME = "ibhan_session";
const SESSION_TTL_DAYS = 30;
// Checked when an email has no account, so both answers take equally long.
const UNKNOWN_ACCOUNT_HASH = hashPassword(randomBytes(16).toString("hex"));

export interface AuthUser {
  id: number;
  email: string;
  fullName: string;
  phone: string;
  role: "tenant" | "owner" | "agent" | "admin";
  propertyReference: string;
}

export function authenticateCredentials(
  email: string,
  password: string
): AuthUser | null {
  const db = getDb();
  const normalized = email.trim().toLowerCase();
  const row = db
    .prepare(
      `
      SELECT id, email, phone, full_name, role, property_reference, password_hash, active
      FROM users
      WHERE email = ?
      LIMIT 1
    `
    )
    .get(normalized);

  const valid = verifyPassword(
    password,
    row ? String(row.password_hash) : UNKNOWN_ACCOUNT_HASH
  );
  if (!row || !valid || Number(row.active) !== 1) {
    return null;
  }

  return {
    id: Number(row.id),
    email: String(row.email),
    fullName: String(row.full_name),
    phone: String(row.phone),
    role: String(row.role) as AuthUser["role"],
    propertyReference: String(row.property_reference),
  };
}

export function createSession(userId: number): {
  sessionId: string;
  expiresAt: string;
} {
  const db = getDb();
  const sessionId = randomBytes(32).toString("hex");
  const now = new Date();
  const expires = new Date(
    now.getTime() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000
  );

  const nowIso = now.toISOString();
  // Prune expired sessions so stale tokens never accumulate in SQLite.
  db.prepare("DELETE FROM sessions WHERE expires_at < ?").run(nowIso);

  db.prepare(
    `
    INSERT INTO sessions (id, user_id, expires_at, created_at)
    VALUES (?, ?, ?, ?)
  `
  ).run(sessionId, userId, expires.toISOString(), nowIso);

  return { sessionId, expiresAt: expires.toISOString() };
}

export function deleteSession(sessionId: string): void {
  if (!sessionId) return;
  const db = getDb();
  db.prepare("DELETE FROM sessions WHERE id = ?").run(sessionId);
}

export function getUserBySessionId(sessionId: string): AuthUser | null {
  if (!sessionId) return null;
  const db = getDb();
  const row = db
    .prepare(
      `
      SELECT u.id, u.email, u.phone, u.full_name, u.role, u.property_reference,
             u.active, s.expires_at
      FROM sessions s
      JOIN users u ON u.id = s.user_id
      WHERE s.id = ?
      LIMIT 1
    `
    )
    .get(sessionId);

  if (!row || Number(row.active) !== 1) {
    return null;
  }

  const expiresAt = Date.parse(String(row.expires_at));
  if (!Number.isFinite(expiresAt) || expiresAt < Date.now()) {
    deleteSession(sessionId);
    return null;
  }

  return {
    id: Number(row.id),
    email: String(row.email),
    fullName: String(row.full_name),
    phone: String(row.phone),
    role: String(row.role) as AuthUser["role"],
    propertyReference: String(row.property_reference),
  };
}

export async function getAuthenticatedUser(): Promise<AuthUser | null> {
  const cookieStore = await cookies();
  const sessionId = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!sessionId) {
    return null;
  }
  await io();
  return getUserBySessionId(sessionId);
}

function cookieOptions(maxAge: number, request?: Request) {
  return {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge,
    secure:
      request?.headers.get("x-forwarded-proto") === "https" ||
      Boolean(request?.url.startsWith("https://")),
  } as const;
}

export function applySessionCookie(
  response: NextResponse,
  sessionId: string,
  request?: Request
): void {
  response.cookies.set(
    SESSION_COOKIE_NAME,
    sessionId,
    cookieOptions(SESSION_TTL_DAYS * 24 * 60 * 60, request)
  );
}

export async function requireAdminApi(): Promise<
  | { user: AuthUser; errorResponse?: never }
  | { user?: never; errorResponse: NextResponse }
> {
  const user = await getAuthenticatedUser();
  if (!user) {
    return {
      errorResponse: NextResponse.json(
        { error: "Authentication required. Please sign in as Ibhan staff." },
        { status: 401 }
      ),
    };
  }
  if (user.role !== "admin") {
    recordSecurityEvent({
      eventType: "rbac_denied",
      actor: user.email,
      target: "admin_api",
      details: `Role ${user.role} denied admin API access`,
    });
    return {
      errorResponse: NextResponse.json(
        { error: "Staff administrator access required." },
        { status: 403 }
      ),
    };
  }
  return { user };
}

export async function requireAdminMutationApi(request: Request): Promise<
  | { user: AuthUser; errorResponse?: never }
  | { user?: never; errorResponse: NextResponse }
> {
  const csrfError = verifySameOrigin(request);
  if (csrfError) {
    recordSecurityEvent({
      eventType: "csrf_blocked",
      actor: "unknown",
      target: new URL(request.url).pathname,
      details: "Cross-origin admin mutation blocked",
    });
    return { errorResponse: csrfError };
  }
  return requireAdminApi();
}

export async function requireStaffApi(): Promise<
  | { user: AuthUser; errorResponse?: never }
  | { user?: never; errorResponse: NextResponse }
> {
  const user = await getAuthenticatedUser();
  if (!user) {
    return {
      errorResponse: NextResponse.json(
        { error: "Authentication required. Please sign in as Ibhan staff." },
        { status: 401 }
      ),
    };
  }
  if (user.role !== "admin" && user.role !== "agent") {
    recordSecurityEvent({
      eventType: "rbac_denied",
      actor: user.email,
      target: "staff_api",
      details: `Role ${user.role} denied staff API access`,
    });
    return {
      errorResponse: NextResponse.json(
        { error: "Ibhan staff or administrator access required." },
        { status: 403 }
      ),
    };
  }
  return { user };
}

export async function requireStaffMutationApi(request: Request): Promise<
  | { user: AuthUser; errorResponse?: never }
  | { user?: never; errorResponse: NextResponse }
> {
  const csrfError = verifySameOrigin(request);
  if (csrfError) {
    recordSecurityEvent({
      eventType: "csrf_blocked",
      actor: "unknown",
      target: new URL(request.url).pathname,
      details: "Cross-origin staff mutation blocked",
    });
    return { errorResponse: csrfError };
  }
  return requireStaffApi();
}

export function clearSessionCookie(
  response: NextResponse,
  request?: Request
): void {
  response.cookies.set(SESSION_COOKIE_NAME, "", cookieOptions(0, request));
}
