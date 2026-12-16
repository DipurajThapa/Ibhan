import type { LeadStage } from "@/lib/crm/types";
import { getDb } from "@/lib/db/client";

export type LeadFormTable = "owner_enquiries" | "callback_requests";

const STATUS_TO_STAGE: Record<LeadFormTable, Record<string, LeadStage>> = {
  owner_enquiries: {
    received: "new",
    new: "new",
    contacted: "contacted",
    inspection_scheduled: "inspection_scheduled",
    proposal_sent: "proposal_sent",
    converted: "won",
    closed: "lost",
  },
  callback_requests: {
    received: "new",
    pending: "new",
    called: "contacted",
    scheduled: "contacted",
    closed: "lost",
  },
};

const STAGE_TO_STATUS: Record<LeadFormTable, Record<LeadStage, string>> = {
  owner_enquiries: {
    new: "new",
    contacted: "contacted",
    qualified: "contacted",
    inspection_scheduled: "inspection_scheduled",
    proposal_sent: "proposal_sent",
    won: "converted",
    lost: "closed",
  },
  callback_requests: {
    new: "pending",
    contacted: "called",
    qualified: "called",
    inspection_scheduled: "called",
    proposal_sent: "called",
    won: "closed",
    lost: "closed",
  },
};

function agrees(table: LeadFormTable, status: string, stage: LeadStage): boolean {
  return (
    STATUS_TO_STAGE[table][status] === stage ||
    STAGE_TO_STATUS[table][stage] === status
  );
}

/** Stage the pipeline should move to after a form status change, if any. */
export function stageForFormStatus(
  table: LeadFormTable,
  status: string,
  currentStage: LeadStage
): LeadStage | undefined {
  return agrees(table, status, currentStage)
    ? undefined
    : STATUS_TO_STAGE[table][status];
}

/** Mirrors a pipeline change onto the owner form or callback with the same reference. */
export function syncFormsFromLead(
  referenceId: string,
  change: { stage?: LeadStage; staffNotes?: string },
  nowIso: string
): void {
  const db = getDb();
  for (const table of ["owner_enquiries", "callback_requests"] as const) {
    const row = db
      .prepare(`SELECT id, status, staff_notes FROM ${table} WHERE reference_id = ?`)
      .get(referenceId);
    if (!row) continue;
    const status = String(row.status);
    const nextStatus =
      change.stage && !agrees(table, status, change.stage)
        ? STAGE_TO_STATUS[table][change.stage]
        : status;
    db.prepare(
      `UPDATE ${table} SET status = ?, staff_notes = ?, updated_at = ? WHERE id = ?`
    ).run(
      nextStatus,
      change.staffNotes ?? String(row.staff_notes || ""),
      nowIso,
      Number(row.id)
    );
  }
}
