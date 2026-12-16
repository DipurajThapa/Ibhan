import { getDb } from "@/lib/db/client";
import { recordSecurityEvent } from "@/lib/security/auditLog";
import { after } from "next/server";

const WEBHOOK_TIMEOUT_MS = 15_000;
const MAX_ATTEMPTS = 3;
const RETRY_DELAYS_MS = [0, 1500, 4000];

export interface WebhookDeliveryRecord {
  id: number;
  kind: string;
  referenceId: string;
  targetUrl: string;
  attempts: number;
  status: string;
  lastError: string;
  createdAt: string;
  updatedAt: string;
}

async function isAccepted(response: Response, url: string): Promise<boolean> {
  if (!response.ok) return false;
  const body = (await response.json().catch(() => null)) as {
    ok?: boolean;
  } | null;
  return url === process.env.GOOGLE_APPS_SCRIPT_WEBHOOK_URL?.trim()
    ? body?.ok === true
    : body?.ok !== false;
}

function recordDeliveryStart(
  kind: string,
  referenceId: string,
  targetUrl: string,
  payloadJson: string
): number {
  const db = getDb();
  const nowIso = new Date().toISOString();
  const info = db
    .prepare(
      `INSERT INTO webhook_deliveries (
         kind, reference_id, target_url, payload_json, attempts, status, last_error, created_at, updated_at
       ) VALUES (?, ?, ?, ?, 0, 'pending', '', ?, ?)`
    )
    .run(kind, referenceId, targetUrl.slice(0, 240), payloadJson, nowIso, nowIso);
  return Number(info.lastInsertRowid);
}

function updateDelivery(id: number, attempts: number, status: string, lastError: string): void {
  try {
    const db = getDb();
    db.prepare(
      `UPDATE webhook_deliveries
       SET attempts = ?, status = ?, last_error = ?, updated_at = ?
       WHERE id = ?`
    ).run(attempts, status, lastError.slice(0, 400), new Date().toISOString(), id);
  } catch (err) {
    console.error("Failed to update webhook delivery log:", err);
  }
}

export function listRecentWebhookDeliveries(limit = 20): WebhookDeliveryRecord[] {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT id, kind, reference_id, target_url, attempts, status, last_error, created_at, updated_at
       FROM webhook_deliveries
       ORDER BY id DESC
       LIMIT ?`
    )
    .all(limit);
  return rows.map((row) => ({
    id: Number(row.id),
    kind: String(row.kind),
    referenceId: String(row.reference_id),
    targetUrl: String(row.target_url),
    attempts: Number(row.attempts || 0),
    status: String(row.status),
    lastError: String(row.last_error || ""),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  }));
}

export async function retryWebhookDelivery(
  id: number
): Promise<{ ok: boolean; status: string; error?: string }> {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT id, kind, reference_id, target_url, payload_json, attempts
       FROM webhook_deliveries
       WHERE id = ? LIMIT 1`
    )
    .get(id);
  if (!row) {
    return { ok: false, status: "not_found", error: "Webhook delivery record not found." };
  }

  const target = String(row.target_url || "").trim();
  const attempts = Number(row.attempts || 0) + 1;
  let parsedPayload: Record<string, unknown> = {};
  try {
    parsedPayload = JSON.parse(String(row.payload_json || "{}")) as Record<string, unknown>;
  } catch {
    parsedPayload = { kind: row.kind, referenceId: row.reference_id };
  }

  try {
    const response = await fetch(target, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        secret: process.env.SUBMISSION_WEBHOOK_SECRET?.trim() || "",
        ...parsedPayload,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(WEBHOOK_TIMEOUT_MS),
    });
    if (await isAccepted(response, target)) {
      updateDelivery(id, attempts, "delivered", "");
      return { ok: true, status: "delivered" };
    }
    const err = `HTTP ${response.status} refused`;
    updateDelivery(id, attempts, "failed", err);
    return { ok: false, status: "failed", error: err };
  } catch (error) {
    const err = error instanceof Error ? error.message : "Network error";
    updateDelivery(id, attempts, "failed", err);
    return { ok: false, status: "failed", error: err };
  }
}

/**
 * Copies a saved record to the external sheet/CRM once the visitor has their reply.
 * Uses bounded retries with backoff and logs actionable errors in SQLite.
 */
export function mirrorToWebhook(
  url: string | undefined,
  record: Record<string, unknown> & { kind: string; referenceId: string },
  onSaved: () => void
): void {
  const target = url?.trim();
  if (!target) return;

  after(async () => {
    const deliveryId = recordDeliveryStart(
      record.kind,
      record.referenceId,
      target,
      JSON.stringify(record)
    );
    let lastError = "";

    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      const delay = RETRY_DELAYS_MS[attempt - 1] ?? 0;
      if (delay > 0) {
        await new Promise((resolve) => setTimeout(resolve, delay));
      }

      try {
        const response = await fetch(target, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            secret: process.env.SUBMISSION_WEBHOOK_SECRET?.trim() || "",
            ...record,
          }),
          cache: "no-store",
          signal: AbortSignal.timeout(WEBHOOK_TIMEOUT_MS),
        });
        if (await isAccepted(response, target)) {
          updateDelivery(deliveryId, attempt, "delivered", "");
          onSaved();
          return;
        }
        lastError = `HTTP ${response.status} refused`;
      } catch (error) {
        lastError = error instanceof Error ? error.message : "Network error";
      }

      updateDelivery(
        deliveryId,
        attempt,
        attempt === MAX_ATTEMPTS ? "failed" : "retrying",
        lastError
      );
    }

    console.error(
      `Webhook failed after ${MAX_ATTEMPTS} attempts for ${record.kind} ${record.referenceId}: ${lastError}`
    );
    recordSecurityEvent({
      eventType: "webhook_failed",
      actor: "system:webhook",
      target: `${record.kind}:${record.referenceId}`,
      details: `Failed after ${MAX_ATTEMPTS} attempts: ${lastError}`,
    });
  });
}
