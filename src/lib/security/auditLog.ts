import { getDb } from "@/lib/db/client";

export type SecurityEventType =
  | "auth_login_failed"
  | "auth_login_success"
  | "auth_rate_limited"
  | "rbac_denied"
  | "csrf_blocked"
  | "upload_rejected"
  | "admin_mutation"
  | "webhook_failed"
  | "webhook_signature_invalid"
  | "crm_sync_dead_letter";

export interface SecurityAuditEntry {
  id: number;
  eventType: SecurityEventType;
  actor: string;
  target: string;
  details: string;
  createdAt: string;
}

/**
 * Records non-sensitive security and operational events in SQLite.
 * Never store passwords, session tokens, or raw PII payloads here.
 */
export function recordSecurityEvent(entry: {
  eventType: SecurityEventType;
  actor: string;
  target: string;
  details?: string;
}): void {
  try {
    const db = getDb();
    db.prepare(
      `INSERT INTO security_audit_logs (event_type, actor, target, details, created_at)
       VALUES (?, ?, ?, ?, ?)`
    ).run(
      entry.eventType,
      entry.actor.slice(0, 120),
      entry.target.slice(0, 160),
      (entry.details || "").slice(0, 400),
      new Date().toISOString()
    );
  } catch (error) {
    console.error("Failed to record security event:", error);
  }
}

export function listRecentSecurityEvents(limit = 30): SecurityAuditEntry[] {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT id, event_type, actor, target, details, created_at
       FROM security_audit_logs
       ORDER BY id DESC
       LIMIT ?`
    )
    .all(limit);

  return rows.map((row) => ({
    id: Number(row.id),
    eventType: String(row.event_type) as SecurityEventType,
    actor: String(row.actor),
    target: String(row.target),
    details: String(row.details || ""),
    createdAt: String(row.created_at),
  }));
}
