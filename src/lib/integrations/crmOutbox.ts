import { getDb } from "@/lib/db/client";
import {
  createFrappeCallLog,
  createFrappeNote,
  getFrappeConfig,
  upsertFrappeLead,
} from "@/lib/integrations/frappeClient";
import { recordSecurityEvent } from "@/lib/security/auditLog";

const MAX_OUTBOX_ATTEMPTS = 6;
const BACKOFF_SECONDS = [10, 60, 300, 1800, 7200, 14400];

export type OutboxEntityType = "crm_lead" | "crm_call_log" | "crm_note" | "consent_update";

export interface OutboxRecord {
  id: number;
  idempotencyKey: string;
  entityType: string;
  entityRef: string;
  operation: string;
  attempts: number;
  status: string;
  nextRetryAt: string;
  lastError: string;
  remoteId: string;
  createdAt: string;
  updatedAt: string;
}

export interface OutboxSummary {
  frappeEnabled: boolean;
  pending: number;
  delivered: number;
  deadLetter: number;
  recent: OutboxRecord[];
}

/**
 * Durable, idempotent outbox enqueue. Safe to call inside inTransaction().
 * Website intake always commits to SQLite first; Frappe downtime never drops enquiries.
 */
export function enqueueCrmSync(input: {
  idempotencyKey: string;
  entityType: OutboxEntityType;
  entityRef: string;
  operation?: "upsert" | "create" | "update";
  payload: Record<string, unknown>;
}): boolean {
  const db = getDb();
  const nowIso = new Date().toISOString();
  const info = db
    .prepare(
      `INSERT OR IGNORE INTO crm_sync_outbox (
         idempotency_key, entity_type, entity_ref, operation, payload_json,
         attempts, status, next_retry_at, last_error, remote_id, created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, 0, 'pending', ?, '', '', ?, ?)`
    )
    .run(
      input.idempotencyKey.slice(0, 180),
      input.entityType,
      input.entityRef.slice(0, 100),
      input.operation || "upsert",
      JSON.stringify(input.payload),
      nowIso,
      nowIso,
      nowIso
    );
  return Number(info.changes) > 0;
}

export async function processCrmSyncOutbox(limit = 25): Promise<{
  frappeEnabled: boolean;
  processed: number;
  delivered: number;
  deadLettered: number;
  retrying: number;
}> {
  const cfg = getFrappeConfig();
  if (!cfg.enabled) {
    return {
      frappeEnabled: false,
      processed: 0,
      delivered: 0,
      deadLettered: 0,
      retrying: 0,
    };
  }

  const db = getDb();
  const nowIso = new Date().toISOString();

  // Recover stale processing locks (>5 min)
  db.prepare(
    `UPDATE crm_sync_outbox
     SET status = 'retrying', last_error = 'Previous worker lock expired', updated_at = ?
     WHERE status = 'processing' AND updated_at < ?`
  ).run(nowIso, new Date(Date.now() - 300_000).toISOString());

  const rows = db
    .prepare(
      `SELECT id, entity_type, entity_ref, payload_json, attempts
       FROM crm_sync_outbox
       WHERE status IN ('pending', 'retrying')
         AND next_retry_at <= ?
         AND attempts < ?
       ORDER BY next_retry_at ASC, id ASC
       LIMIT ?`
    )
    .all(nowIso, MAX_OUTBOX_ATTEMPTS, limit);

  let delivered = 0;
  let deadLettered = 0;
  let retrying = 0;

  for (const row of rows) {
    const id = Number(row.id);
    const prevAttempts = Number(row.attempts || 0);
    const nextAttempts = prevAttempts + 1;

    const claim = db
      .prepare(
        `UPDATE crm_sync_outbox
         SET status = 'processing', updated_at = ?
         WHERE id = ? AND status IN ('pending', 'retrying') AND attempts = ?`
      )
      .run(new Date().toISOString(), id, prevAttempts);
    if (!claim.changes) continue;

    let payload: Record<string, unknown> = {};
    try {
      payload = JSON.parse(String(row.payload_json || "{}")) as Record<string, unknown>;
    } catch {
      payload = {};
    }

    const entityType = String(row.entity_type);
    const entityRef = String(row.entity_ref);
    let result;

    if (entityType === "crm_lead" || entityType === "consent_update") {
      result = await upsertFrappeLead(payload);
    } else if (entityType === "crm_call_log") {
      result = await createFrappeCallLog(payload);
    } else {
      result = await createFrappeNote(payload);
    }

    const doneIso = new Date().toISOString();

    if (result.ok) {
      const remoteId = result.remoteId || "";
      db.prepare(
        `UPDATE crm_sync_outbox
         SET attempts = ?, status = 'delivered', remote_id = ?, last_error = '', updated_at = ?
         WHERE id = ?`
      ).run(nextAttempts, remoteId, doneIso, id);

      if ((entityType === "crm_lead" || entityType === "consent_update") && entityRef) {
        db.prepare(
          `UPDATE crm_leads
           SET frappe_lead_id = CASE WHEN ? != '' THEN ? ELSE frappe_lead_id END,
               frappe_synced_at = ?,
               webhook_synced = 1
           WHERE reference_id = ?`
        ).run(remoteId, remoteId, doneIso, entityRef);
      }
      delivered++;
    } else {
      const isDead = nextAttempts >= MAX_OUTBOX_ATTEMPTS;
      const backoffSec = BACKOFF_SECONDS[Math.min(nextAttempts - 1, BACKOFF_SECONDS.length - 1)];
      const nextRetryAt = new Date(Date.now() + backoffSec * 1000).toISOString();

      db.prepare(
        `UPDATE crm_sync_outbox
         SET attempts = ?, status = ?, next_retry_at = ?, last_error = ?, updated_at = ?
         WHERE id = ?`
      ).run(
        nextAttempts,
        isDead ? "dead_letter" : "retrying",
        nextRetryAt,
        (result.error || "Unknown Frappe sync error").slice(0, 400),
        doneIso,
        id
      );

      if (isDead) {
        deadLettered++;
        recordSecurityEvent({
          eventType: "crm_sync_dead_letter",
          actor: "system:crm_outbox",
          target: `${entityType}:${entityRef}`,
          details: `Moved to dead_letter after ${nextAttempts} attempts: ${result.error || "unknown"}`,
        });
      } else {
        retrying++;
      }
    }
  }

  return {
    frappeEnabled: true,
    processed: delivered + deadLettered + retrying,
    delivered,
    deadLettered,
    retrying,
  };
}

export function retryOutboxItem(id: number): { ok: boolean; error?: string } {
  const db = getDb();
  const nowIso = new Date().toISOString();
  const info = db
    .prepare(
      `UPDATE crm_sync_outbox
       SET status = 'pending', attempts = 0, next_retry_at = ?, last_error = '', updated_at = ?
       WHERE id = ?`
    )
    .run(nowIso, nowIso, id);
  if (!info.changes) {
    return { ok: false, error: "Outbox item not found." };
  }
  return { ok: true };
}

export function getOutboxSummary(limit = 20): OutboxSummary {
  const db = getDb();
  const pending = Number(
    db
      .prepare("SELECT COUNT(*) AS total FROM crm_sync_outbox WHERE status IN ('pending', 'retrying', 'processing')")
      .get()?.total || 0
  );
  const delivered = Number(
    db.prepare("SELECT COUNT(*) AS total FROM crm_sync_outbox WHERE status = 'delivered'").get()?.total || 0
  );
  const deadLetter = Number(
    db.prepare("SELECT COUNT(*) AS total FROM crm_sync_outbox WHERE status = 'dead_letter'").get()?.total || 0
  );

  const rows = db
    .prepare(
      `SELECT id, idempotency_key, entity_type, entity_ref, operation, attempts,
              status, next_retry_at, last_error, remote_id, created_at, updated_at
       FROM crm_sync_outbox
       ORDER BY id DESC
       LIMIT ?`
    )
    .all(limit);

  return {
    frappeEnabled: getFrappeConfig().enabled,
    pending,
    delivered,
    deadLetter,
    recent: rows.map((row) => ({
      id: Number(row.id),
      idempotencyKey: String(row.idempotency_key),
      entityType: String(row.entity_type),
      entityRef: String(row.entity_ref),
      operation: String(row.operation),
      attempts: Number(row.attempts || 0),
      status: String(row.status),
      nextRetryAt: String(row.next_retry_at),
      lastError: String(row.last_error || ""),
      remoteId: String(row.remote_id || ""),
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
    })),
  };
}
