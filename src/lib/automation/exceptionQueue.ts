import { getDb } from "@/lib/db/client";
import { processCrmSyncOutbox, retryOutboxItem } from "@/lib/integrations/crmOutbox";
import { retryWebhookDelivery } from "@/lib/submissions/webhook";
import { processPendingJobs } from "@/lib/automation/jobRunner";

export type ExceptionSource = "crm_outbox" | "email_job" | "webhook" | "payment_review";

export interface WorkflowExceptionItem {
  id: string;
  source: ExceptionSource;
  sourceId: number;
  entityRef: string;
  severity: "high" | "medium";
  title: string;
  reason: string;
  recommendedResolution: string;
  canAutoResume: boolean;
  createdAt: string;
}

export function listWorkflowExceptions(limit = 30): WorkflowExceptionItem[] {
  const db = getDb();
  const items: WorkflowExceptionItem[] = [];

  // 1. Dead-letter Frappe CRM outbox items
  const deadOutbox = db
    .prepare(
      `SELECT id, entity_type, entity_ref, last_error, attempts, updated_at
       FROM crm_sync_outbox
       WHERE status = 'dead_letter'
       ORDER BY id DESC LIMIT ?`
    )
    .all(limit);
  for (const r of deadOutbox) {
    items.push({
      id: `crm_outbox:${Number(r.id)}`,
      source: "crm_outbox",
      sourceId: Number(r.id),
      entityRef: String(r.entity_ref),
      severity: "high",
      title: `Frappe CRM sync failed (${String(r.entity_type)})`,
      reason: String(r.last_error || `Failed after ${Number(r.attempts)} attempts`),
      recommendedResolution: "Verify Frappe CRM reachability or custom fields, then Retry from checkpoint.",
      canAutoResume: true,
      createdAt: String(r.updated_at),
    });
  }

  // 2. Failed or simulated transactional email jobs
  const failedJobs = db
    .prepare(
      `SELECT id, event_type, entity_id, recipient, status, last_error, updated_at
       FROM automation_jobs
       WHERE status IN ('failed', 'simulated') AND channel = 'email'
       ORDER BY id DESC LIMIT ?`
    )
    .all(limit);
  for (const r of failedJobs) {
    const isSim = String(r.status) === "simulated";
    items.push({
      id: `email_job:${Number(r.id)}`,
      source: "email_job",
      sourceId: Number(r.id),
      entityRef: String(r.entity_id),
      severity: isSim ? "medium" : "high",
      title: isSim
        ? `Email simulated (${String(r.event_type)})`
        : `Email delivery failed (${String(r.event_type)})`,
      reason: String(r.last_error || "Email provider rejected or unconfigured"),
      recommendedResolution: isSim
        ? "Configure RESEND_API_KEY and Retry, or contact customer manually and Dismiss."
        : "Check recipient email address and Retry from checkpoint.",
      canAutoResume: true,
      createdAt: String(r.updated_at),
    });
  }

  // 3. Failed legacy webhook deliveries
  const failedHooks = db
    .prepare(
      `SELECT id, kind, reference_id, last_error, updated_at
       FROM webhook_deliveries
       WHERE status = 'failed'
       ORDER BY id DESC LIMIT ?`
    )
    .all(limit);
  for (const r of failedHooks) {
    items.push({
      id: `webhook:${Number(r.id)}`,
      source: "webhook",
      sourceId: Number(r.id),
      entityRef: String(r.reference_id),
      severity: "medium",
      title: `Sheet/Webhook delivery failed (${String(r.kind)})`,
      reason: String(r.last_error || "Target endpoint refused delivery"),
      recommendedResolution: "Verify target webhook endpoint and Retry delivery.",
      canAutoResume: true,
      createdAt: String(r.updated_at),
    });
  }

  // 4. L5 Mandatory Human Check: UPI UTR awaiting bank statement verification
  const pendingPays = db
    .prepare(
      `SELECT id, reference_id, amount_inr, customer_utr, updated_at
       FROM payments
       WHERE status = 'reference_submitted'
       ORDER BY id DESC LIMIT ?`
    )
    .all(limit);
  for (const r of pendingPays) {
    items.push({
      id: `payment_review:${Number(r.id)}`,
      source: "payment_review",
      sourceId: Number(r.id),
      entityRef: String(r.reference_id),
      severity: "high",
      title: `Bank verification required (Rs. ${Number(r.amount_inr).toLocaleString("en-IN")})`,
      reason: `Customer submitted UTR ${String(r.customer_utr || "(missing)")}; human bank confirmation mandatory.`,
      recommendedResolution: "Confirm UTR on bank statement in Operations -> Payments; verifying auto-resumes onboarding.",
      canAutoResume: false,
      createdAt: String(r.updated_at),
    });
  }

  return items.sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, limit);
}

export async function resolveAndResumeException(input: {
  source: ExceptionSource;
  sourceId: number;
  action: "retry" | "dismiss";
}): Promise<{ ok: boolean; message: string }> {
  const db = getDb();
  const nowIso = new Date().toISOString();

  if (input.source === "crm_outbox") {
    if (input.action === "dismiss") {
      db.prepare("UPDATE crm_sync_outbox SET status = 'cancelled', updated_at = ? WHERE id = ?").run(
        nowIso,
        input.sourceId
      );
      return { ok: true, message: "Outbox exception dismissed." };
    }
    const res = retryOutboxItem(input.sourceId);
    if (!res.ok) return { ok: false, message: res.error || "Outbox item not found." };
    const processed = await processCrmSyncOutbox(10);
    return {
      ok: true,
      message: `Outbox resumed: ${processed.delivered} delivered, ${processed.retrying} retrying, ${processed.deadLettered} dead-letter.`,
    };
  }

  if (input.source === "email_job") {
    if (input.action === "dismiss") {
      db.prepare("UPDATE automation_jobs SET status = 'cancelled', updated_at = ? WHERE id = ?").run(
        nowIso,
        input.sourceId
      );
      return { ok: true, message: "Email job dismissed." };
    }
    const info = db
      .prepare(
        `UPDATE automation_jobs
         SET status = 'pending', attempts = 0, scheduled_for = ?, last_error = '', updated_at = ?
         WHERE id = ?`
      )
      .run(nowIso, nowIso, input.sourceId);
    if (!info.changes) return { ok: false, message: "Email job not found." };
    const res = await processPendingJobs(10);
    return {
      ok: true,
      message: `Email job resumed: ${res.completed} completed, ${res.failed} failed.`,
    };
  }

  if (input.source === "webhook") {
    if (input.action === "dismiss") {
      db.prepare("UPDATE webhook_deliveries SET status = 'cancelled', updated_at = ? WHERE id = ?").run(
        nowIso,
        input.sourceId
      );
      return { ok: true, message: "Webhook exception dismissed." };
    }
    const res = await retryWebhookDelivery(input.sourceId);
    return {
      ok: res.ok,
      message: res.ok ? "Webhook delivered." : `Webhook retry failed: ${res.error || res.status}`,
    };
  }

  return {
    ok: false,
    message: "Payment verification requires human bank statement confirmation in the Payments panel.",
  };
}
