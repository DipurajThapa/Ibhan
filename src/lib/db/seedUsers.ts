import { hashPassword, verifyPassword } from "@/lib/auth/password";
import type { SqliteDatabase } from "./client";

interface SeedAccount {
  email: string;
  phone: string;
  fullName: string;
  role: "tenant" | "admin";
  propertyReference: string;
  passwordEnv: "ADMIN_PASSWORD" | "RESIDENT_PASSWORD";
}

const SEED_ACCOUNTS: SeedAccount[] = [
  {
    email: "resident.joka@ibhan.in",
    phone: "+91 98311 44556",
    fullName: "Riya Sen",
    role: "tenant",
    propertyReference: "Flat 3B, Godrej Se7en, Joka",
    passwordEnv: "RESIDENT_PASSWORD",
  },
  {
    email: "admin@ibhan.in",
    phone: "+91 96119 87667",
    fullName: "Dipuraj Thapa",
    role: "admin",
    propertyReference: "Ibhan Joka Operations Office",
    passwordEnv: "ADMIN_PASSWORD",
  },
];

// The environment is the source of truth for these passwords: changing a value
// and restarting rotates the stored hash and ends that account's sessions.
// A password reset by staff in the console takes over and is never overwritten.
export function seedUsers(db: SqliteDatabase): void {
  for (const account of SEED_ACCOUNTS) {
    const password = process.env[account.passwordEnv]?.trim();
    if (!password) {
      console.warn(
        `${account.passwordEnv} is not set; ${account.email} was not created or updated.`
      );
      continue;
    }

    const existing = db
      .prepare("SELECT id, password_hash, password_set_by_staff FROM users WHERE email = ? LIMIT 1")
      .get(account.email);

    if (!existing) {
      db.prepare(`
        INSERT INTO users (
          email, phone, full_name, role, property_reference, password_hash, active, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, 1, ?)
      `).run(
        account.email,
        account.phone,
        account.fullName,
        account.role,
        account.propertyReference,
        hashPassword(password),
        "2026-04-01T09:00:00.000Z"
      );
    } else if (
      !existing.password_set_by_staff &&
      !verifyPassword(password, String(existing.password_hash))
    ) {
      db.prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(
        hashPassword(password),
        existing.id
      );
      db.prepare("DELETE FROM sessions WHERE user_id = ?").run(existing.id);
    }
  }
}
