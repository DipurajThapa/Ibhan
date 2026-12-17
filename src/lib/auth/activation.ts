import { randomBytes } from "node:crypto";
import { hashPassword } from "@/lib/auth/password";
import { getDb, inTransaction } from "@/lib/db/client";
import { recordSecurityEvent } from "@/lib/security/auditLog";

const ACTIVATION_TTL_DAYS = 7;

export function createActivationToken(userId: number): {
  token: string;
  expiresAt: string;
} {
  const db = getDb();
  const token = randomBytes(24).toString("hex");
  const now = new Date();
  const expiresAt = new Date(
    now.getTime() + ACTIVATION_TTL_DAYS * 24 * 60 * 60 * 1000
  ).toISOString();

  db.prepare(
    `INSERT INTO account_activation_tokens (token, user_id, expires_at, used_at, created_at)
     VALUES (?, ?, ?, '', ?)`
  ).run(token, userId, expiresAt, now.toISOString());

  return { token, expiresAt };
}

export function getActivationTokenInfo(token: string): {
  valid: boolean;
  email?: string;
  fullName?: string;
  role?: string;
  error?: string;
} {
  const clean = token.trim();
  if (!clean) return { valid: false, error: "Invalid activation link." };

  const db = getDb();
  const row = db
    .prepare(
      `SELECT t.user_id, t.expires_at, t.used_at, u.email, u.full_name, u.role, u.active
       FROM account_activation_tokens t
       JOIN users u ON u.id = t.user_id
       WHERE t.token = ? LIMIT 1`
    )
    .get(clean);

  if (!row || Number(row.active) !== 1) {
    return { valid: false, error: "Activation link is invalid or account is inactive." };
  }
  if (String(row.used_at || "")) {
    return { valid: false, error: "This activation link has already been used. Please sign in." };
  }
  if (Date.parse(String(row.expires_at)) < Date.now()) {
    return { valid: false, error: "This activation link has expired. Ask your Joka coordinator for a new link." };
  }

  return {
    valid: true,
    email: String(row.email),
    fullName: String(row.full_name),
    role: String(row.role),
  };
}

export function consumeActivationToken(
  token: string,
  newPassword: string
): { ok: true; email: string; role: string } | { ok: false; error: string } {
  if (newPassword.length < 8 || newPassword.length > 128) {
    return { ok: false, error: "Password must be between 8 and 128 characters." };
  }

  const check = getActivationTokenInfo(token);
  if (!check.valid) {
    return { ok: false, error: check.error || "Invalid activation link." };
  }

  const clean = token.trim();
  const nowIso = new Date().toISOString();
  const passwordHash = hashPassword(newPassword);

  const outcome = inTransaction(() => {
    const db = getDb();
    const row = db
      .prepare(
        `SELECT t.user_id, u.email, u.role
         FROM account_activation_tokens t
         JOIN users u ON u.id = t.user_id
         WHERE t.token = ? AND t.used_at = ''
         LIMIT 1`
      )
      .get(clean) as { user_id: number; email: string; role: string } | undefined;

    if (!row) return null;

    db.prepare(
      "UPDATE users SET password_hash = ?, password_set_by_staff = 1 WHERE id = ?"
    ).run(passwordHash, row.user_id);

    db.prepare(
      "UPDATE account_activation_tokens SET used_at = ? WHERE user_id = ? AND used_at = ''"
    ).run(nowIso, row.user_id);

    return { email: row.email, role: row.role };
  });

  if (!outcome) {
    return { ok: false, error: "Activation link was already used." };
  }

  recordSecurityEvent({
    eventType: "admin_mutation",
    actor: outcome.email,
    target: "account_activated",
    details: `Self-service portal activation completed (${outcome.role})`,
  });

  return { ok: true, email: outcome.email, role: outcome.role };
}
