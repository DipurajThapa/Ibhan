import { hashPassword } from "@/lib/auth/password";
import type { SqliteDatabase } from "./client";

export function seedUsers(db: SqliteDatabase): void {
  const existingResident = db
    .prepare("SELECT id FROM users WHERE email = ? LIMIT 1")
    .get("resident.joka@ibhan.in");

  if (!existingResident) {
    db.prepare(`
      INSERT INTO users (
        email, phone, full_name, role, property_reference, password_hash, active, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, 1, ?)
    `).run(
      "resident.joka@ibhan.in",
      "+91 98311 44556",
      "Riya Sen",
      "tenant",
      "Flat 3B, Godrej Se7en, Joka",
      hashPassword("IbhanResident2026"),
      "2026-04-01T09:00:00.000Z"
    );
  }

  const existingAdmin = db
    .prepare("SELECT id FROM users WHERE email = ? LIMIT 1")
    .get("admin@ibhan.in");

  if (!existingAdmin) {
    db.prepare(`
      INSERT INTO users (
        email, phone, full_name, role, property_reference, password_hash, active, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, 1, ?)
    `).run(
      "admin@ibhan.in",
      "+91 96119 87667",
      "Dipuraj Thapa",
      "admin",
      "Ibhan Joka Operations Office",
      hashPassword("IbhanAdmin2026"),
      "2026-04-01T09:00:00.000Z"
    );
  }
}
