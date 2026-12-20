import { SITE_CONFIG } from "@/config/site";
import type { AuthUser } from "@/lib/auth/session";
import { enqueueAutomationJob } from "@/lib/automation/jobRunner";
import { getDb, inTransaction } from "@/lib/db/client";
import { REPAIR_LIMIT_DECIDER } from "@/lib/rules/repairLimit";
import { recordSecurityEvent } from "@/lib/security/auditLog";
import { listAccessiblePropertyIds } from "@/lib/security/propertyAccess";

/** Rows of history the owner dashboard returns for each flat. */
export const OWNER_DASHBOARD_PER_FLAT = {
  inspections: 12,
  approvals: 20,
  statements: 24,
  agreements: 10,
  payments: 10,
} as const;

export interface InspectionRecord {
  id: number;
  propertyId: number;
  agentUserId: number;
  visitDate: string;
  meterReading: string;
  checklist: Record<string, boolean>;
  summary: string;
  status: string;
  publishedAt: string;
}

export interface OwnerApprovalRecord {
  id: number;
  propertyId: number;
  tenantRequestId: number | null;
  title: string;
  description: string;
  quotedAmountInr: number;
  vendorName: string;
  status: "pending" | "approved" | "rejected";
  decidedBy: string;
  decidedAt: string;
  decisionNotes: string;
  /** Went ahead without a per-quote decision because it was within the owner's agreed limit. */
  autoApproved: boolean;
  createdAt: string;
}

export interface MonthlyStatementRecord {
  id: number;
  propertyId: number;
  periodMonth: string;
  rentReceivedInr: number;
  managementFeeInr: number;
  approvedRepairsInr: number;
  inspectionsCount: number;
  summaryNotes: string;
  status: string;
  publishedAt: string;
}

function getOwnerEmailsForProperty(propertyId: number): Array<{ email: string; fullName: string }> {
  const db = getDb();
  return db
    .prepare(
      `SELECT u.email, u.full_name
       FROM property_stakeholders ps
       JOIN users u ON u.id = ps.user_id
       WHERE ps.property_id = ?
         AND ps.active = 1
         AND ps.stakeholder_role IN ('primary_owner', 'co_owner', 'delegate')`
    )
    .all(propertyId)
    .map((r) => ({ email: String(r.email), fullName: String(r.full_name) }));
}

export const operationsRepository = {
  createAndPublishInspection(input: {
    propertyId: number;
    agentUserId: number;
    visitDate: string;
    meterReading?: string;
    checklist: Record<string, boolean>;
    summary: string;
  }): InspectionRecord {
    const db = getDb();
    const nowIso = new Date().toISOString();
    const info = db
      .prepare(
        `INSERT INTO inspections (
           property_id, agent_user_id, visit_date, meter_reading, checklist_json,
           summary, status, published_at, created_at
         ) VALUES (?, ?, ?, ?, ?, ?, 'published', ?, ?)`
      )
      .run(
        input.propertyId,
        input.agentUserId,
        input.visitDate.trim(),
        (input.meterReading || "").trim().slice(0, 80),
        JSON.stringify(input.checklist),
        input.summary.trim().slice(0, 1200),
        nowIso,
        nowIso
      );

    const inspectionId = Number(info.lastInsertRowid);
    for (const owner of getOwnerEmailsForProperty(input.propertyId)) {
      enqueueAutomationJob({
        idempotencyKey: `inspection:${inspectionId}:${owner.email}`,
        eventType: "inspection_completed",
        entityId: String(inspectionId),
        channel: "email",
        recipient: owner.email,
        payload: {
          subject: `Property visit report ready (${input.visitDate})`,
          text: [
            `Hello ${owner.fullName},`,
            `We completed your scheduled property visit on ${input.visitDate}.`,
            `Summary: ${input.summary.trim()}`,
            input.meterReading ? `Electricity meter reading: ${input.meterReading}` : "",
            `Sign in to your Owner Portal to view the full checklist: ${SITE_CONFIG.siteUrl}/owner`,
            `Warm regards,`,
            SITE_CONFIG.brandName,
          ]
            .filter(Boolean)
            .join("\n"),
        },
      });
    }

    return {
      id: inspectionId,
      propertyId: input.propertyId,
      agentUserId: input.agentUserId,
      visitDate: input.visitDate.trim(),
      meterReading: (input.meterReading || "").trim(),
      checklist: input.checklist,
      summary: input.summary.trim(),
      status: "published",
      publishedAt: nowIso,
    };
  },

  createOwnerApproval(input: {
    propertyId: number;
    tenantRequestId?: number | null;
    title: string;
    description?: string;
    quotedAmountInr: number;
    vendorName?: string;
  }): OwnerApprovalRecord {
    const db = getDb();
    const nowIso = new Date().toISOString();
    const amount = Math.max(0, Math.round(Number(input.quotedAmountInr)));
    const limitRow = db
      .prepare("SELECT repair_approval_limit_inr, repair_limit_agreement_ref FROM properties WHERE id = ?")
      .get(input.propertyId);
    const limit = Number(limitRow?.repair_approval_limit_inr || 0);
    const withinLimit = limit > 0 && amount > 0 && amount <= limit;
    const limitNote = withinLimit
      ? `Within the Rs. ${limit.toLocaleString("en-IN")} per-job limit in signed agreement ${String(limitRow?.repair_limit_agreement_ref || "")}`.trim()
      : "";
    const info = db
      .prepare(
        `INSERT INTO owner_approvals (
           property_id, tenant_request_id, title, description, quoted_amount_inr,
           vendor_name, status, decided_by, decided_at, decision_notes, created_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        input.propertyId,
        input.tenantRequestId ?? null,
        input.title.trim().slice(0, 160),
        (input.description || "").trim().slice(0, 1200),
        amount,
        (input.vendorName || "").trim().slice(0, 120),
        withinLimit ? "approved" : "pending",
        withinLimit ? REPAIR_LIMIT_DECIDER : "",
        withinLimit ? nowIso : "",
        limitNote,
        nowIso
      );

    const approvalId = Number(info.lastInsertRowid);
    for (const owner of getOwnerEmailsForProperty(input.propertyId)) {
      if (withinLimit) {
        enqueueAutomationJob({
          idempotencyKey: `approval-notice:${approvalId}:${owner.email}`,
          eventType: "owner_repair_within_limit",
          entityId: String(approvalId),
          channel: "email",
          recipient: owner.email,
          payload: {
            subject: `Repair going ahead within your limit (Rs. ${amount.toLocaleString("en-IN")})`,
            text: [
              `Hello ${owner.fullName},`,
              `We are going ahead with: ${input.title.trim()}.`,
              `Quoted amount: Rs. ${amount.toLocaleString("en-IN")}. ${limitNote}.`,
              `It is listed in your Owner Portal and will appear on your monthly statement: ${SITE_CONFIG.siteUrl}/owner`,
              `To lower or remove this limit, reply to this email.`,
              `Warm regards,`,
              SITE_CONFIG.brandName,
            ].join("\n"),
          },
        });
        continue;
      }
      enqueueAutomationJob({
        idempotencyKey: `approval-req:${approvalId}:${owner.email}`,
        eventType: "owner_approval_required",
        entityId: String(approvalId),
        channel: "email",
        recipient: owner.email,
        payload: {
          subject: `Written repair quote awaiting your approval (Rs. ${amount.toLocaleString("en-IN")})`,
          text: [
            `Hello ${owner.fullName},`,
            `We have prepared a written quote for: ${input.title.trim()}.`,
            `Quoted amount: Rs. ${amount.toLocaleString("en-IN")}`,
            `No paid work starts until you approve it in your Owner Portal: ${SITE_CONFIG.siteUrl}/owner`,
            `Warm regards,`,
            SITE_CONFIG.brandName,
          ].join("\n"),
        },
      });
    }

    return this.getApprovalById(approvalId)!;
  },

  getApprovalById(id: number): OwnerApprovalRecord | null {
    const db = getDb();
    const row = db
      .prepare("SELECT * FROM owner_approvals WHERE id = ? LIMIT 1")
      .get(id);
    if (!row) return null;
    return {
      id: Number(row.id),
      propertyId: Number(row.property_id),
      tenantRequestId: row.tenant_request_id ? Number(row.tenant_request_id) : null,
      title: String(row.title),
      description: String(row.description || ""),
      quotedAmountInr: Number(row.quoted_amount_inr || 0),
      vendorName: String(row.vendor_name || ""),
      status: String(row.status) as OwnerApprovalRecord["status"],
      decidedBy: String(row.decided_by || ""),
      decidedAt: String(row.decided_at || ""),
      decisionNotes: String(row.decision_notes || ""),
      autoApproved: String(row.decided_by || "") === REPAIR_LIMIT_DECIDER,
      createdAt: String(row.created_at),
    };
  },

  decideApproval(
    id: number,
    actorEmail: string,
    decision: "approved" | "rejected",
    notes = ""
  ): OwnerApprovalRecord | null {
    const db = getDb();
    const nowIso = new Date().toISOString();
    const info = db
      .prepare(
        `UPDATE owner_approvals
         SET status = ?, decided_by = ?, decided_at = ?, decision_notes = ?
         WHERE id = ? AND status = 'pending'`
      )
      .run(decision, actorEmail, nowIso, notes.trim().slice(0, 400), id);
    if (Number(info.changes) === 0) return null;
    return this.getApprovalById(id);
  },

  compileAndPublishStatement(input: {
    propertyId: number;
    periodMonth: string;
    rentReceivedInr?: number;
    managementFeeInr?: number;
    summaryNotes?: string;
    adminEmail: string;
  }): MonthlyStatementRecord {
    const db = getDb();
    const nowIso = new Date().toISOString();
    const monthPrefix = `${input.periodMonth.trim()}%`;

    const approvedRepairsInr = Number(
      db
        .prepare(
          `SELECT COALESCE(SUM(quoted_amount_inr), 0) AS total
           FROM owner_approvals
           WHERE property_id = ? AND status = 'approved' AND decided_at LIKE ?`
        )
        .get(input.propertyId, monthPrefix)?.total || 0
    );

    const inspectionsCount = Number(
      db
        .prepare(
          `SELECT COUNT(*) AS total
           FROM inspections
           WHERE property_id = ? AND status = 'published' AND visit_date LIKE ?`
        )
        .get(input.propertyId, monthPrefix)?.total || 0
    );

    const rentInr = Math.max(0, Math.round(Number(input.rentReceivedInr || 0)));
    const feeInr = Math.max(0, Math.round(Number(input.managementFeeInr || 0)));

    db.prepare(
      `INSERT INTO monthly_statements (
         property_id, period_month, rent_received_inr, management_fee_inr,
         approved_repairs_inr, inspections_count, summary_notes, status,
         published_by, published_at, created_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, 'published', ?, ?, ?)
       ON CONFLICT(property_id, period_month) DO UPDATE SET
         rent_received_inr = excluded.rent_received_inr,
         management_fee_inr = excluded.management_fee_inr,
         approved_repairs_inr = excluded.approved_repairs_inr,
         inspections_count = excluded.inspections_count,
         summary_notes = excluded.summary_notes,
         status = 'published',
         published_by = excluded.published_by,
         published_at = excluded.published_at`
    ).run(
      input.propertyId,
      input.periodMonth.trim(),
      rentInr,
      feeInr,
      approvedRepairsInr,
      inspectionsCount,
      (input.summaryNotes || "").trim().slice(0, 1000),
      input.adminEmail,
      nowIso,
      nowIso
    );

    const row = db
      .prepare(
        "SELECT * FROM monthly_statements WHERE property_id = ? AND period_month = ? LIMIT 1"
      )
      .get(input.propertyId, input.periodMonth.trim());

    for (const owner of getOwnerEmailsForProperty(input.propertyId)) {
      enqueueAutomationJob({
        idempotencyKey: `statement:${input.propertyId}:${input.periodMonth.trim()}:${owner.email}`,
        eventType: "monthly_report_published",
        entityId: `${input.propertyId}:${input.periodMonth.trim()}`,
        channel: "email",
        recipient: owner.email,
        payload: {
          subject: `Your monthly property statement is ready (${input.periodMonth.trim()})`,
          text: [
            `Hello ${owner.fullName},`,
            `Your monthly statement for ${input.periodMonth.trim()} is now published.`,
            `Visits completed: ${inspectionsCount}`,
            `Approved repairs: Rs. ${approvedRepairsInr.toLocaleString("en-IN")}`,
            `Management fee: Rs. ${feeInr.toLocaleString("en-IN")}`,
            `View the full statement in your Owner Portal: ${SITE_CONFIG.siteUrl}/owner`,
            `Warm regards,`,
            SITE_CONFIG.brandName,
          ].join("\n"),
        },
      });
    }

    return {
      id: Number(row!.id),
      propertyId: Number(row!.property_id),
      periodMonth: String(row!.period_month),
      rentReceivedInr: Number(row!.rent_received_inr || 0),
      managementFeeInr: Number(row!.management_fee_inr || 0),
      approvedRepairsInr: Number(row!.approved_repairs_inr || 0),
      inspectionsCount: Number(row!.inspections_count || 0),
      summaryNotes: String(row!.summary_notes || ""),
      status: String(row!.status),
      publishedAt: String(row!.published_at || ""),
    };
  },

  /**
   * Owner dashboard. History limits apply per flat, not across the whole
   * portfolio, so an owner with ten flats sees the same depth for each flat as
   * an owner with one. Pending quote approvals are always returned first.
   * Pass `propertyId` to narrow to one flat; callers must check access first.
   */
  getOwnerDashboard(user: AuthUser, options: { propertyId?: number } = {}) {
    const db = getDb();
    const accessible = listAccessiblePropertyIds(user);
    const scope: number[] | "all" = options.propertyId
      ? [options.propertyId]
      : accessible;

    if (scope !== "all" && scope.length === 0) {
      return {
        properties: [],
        summaries: [],
        inspections: [],
        approvals: [],
        statements: [],
        agreements: [],
        payments: [],
      };
    }

    const placeholders = scope === "all" ? "" : scope.map(() => "?").join(",");
    const where = (column: string) =>
      scope === "all" ? "" : `WHERE ${column} IN (${placeholders})`;
    const params = scope === "all" ? [] : scope;

    // Staff (scope "all") keep a global cap; owners get a per-flat window.
    const latest = (table: string, columns: string, orderBy: string, perFlat: number, globalCap: number) => {
      const sql =
        scope === "all"
          ? `SELECT ${columns} FROM ${table} ORDER BY ${orderBy} LIMIT ${globalCap}`
          : `SELECT ${columns} FROM (
               SELECT ${columns}, ROW_NUMBER() OVER (PARTITION BY property_id ORDER BY ${orderBy}) AS flat_rank
               FROM ${table} ${where("property_id")}
             ) WHERE flat_rank <= ${perFlat} ORDER BY ${orderBy}`;
      return db.prepare(sql).all(...params);
    };

    const properties = db
      .prepare(`SELECT * FROM properties ${where("id")} ORDER BY id DESC`)
      .all(...params);
    const inspections = latest(
      "inspections",
      "*",
      "visit_date DESC, id DESC",
      OWNER_DASHBOARD_PER_FLAT.inspections,
      30
    );
    const approvals = latest(
      "owner_approvals",
      "*",
      "CASE status WHEN 'pending' THEN 0 ELSE 1 END, id DESC",
      OWNER_DASHBOARD_PER_FLAT.approvals,
      30
    );
    const statements = latest(
      "monthly_statements",
      "*",
      "period_month DESC, id DESC",
      OWNER_DASHBOARD_PER_FLAT.statements,
      24
    );
    const agreements = latest(
      "agreements",
      "id, reference_id, property_id, template_type, property_summary, monthly_fee, status, signed_at",
      "id DESC",
      OWNER_DASHBOARD_PER_FLAT.agreements,
      20
    );
    const payments = latest(
      "payments",
      "id, reference_id, property_id, purpose, amount_inr, status, receipt_number, verified_at",
      "id DESC",
      OWNER_DASHBOARD_PER_FLAT.payments,
      20
    );

    const summaries = db
      .prepare(
        `SELECT p.id AS property_id,
           (SELECT COUNT(*) FROM owner_approvals oa
             WHERE oa.property_id = p.id AND oa.status = 'pending') AS pending_approvals,
           (SELECT MAX(visit_date) FROM inspections i WHERE i.property_id = p.id) AS last_visit_date,
           (SELECT MAX(period_month) FROM monthly_statements ms WHERE ms.property_id = p.id) AS latest_statement_month,
           (SELECT monthly_rent FROM tenancies t
             WHERE t.property_id = p.id AND t.status = 'active'
             ORDER BY t.id DESC LIMIT 1) AS active_rent_inr
         FROM properties p ${where("p.id")}
         ORDER BY p.id DESC`
      )
      .all(...params)
      .map((row) => ({
        property_id: Number(row.property_id),
        pending_approvals: Number(row.pending_approvals || 0),
        last_visit_date: String(row.last_visit_date || ""),
        latest_statement_month: String(row.latest_statement_month || ""),
        active_rent_inr: row.active_rent_inr == null ? null : Number(row.active_rent_inr),
      }));

    return { properties, summaries, inspections, approvals, statements, agreements, payments };
  },

  listRecentApprovalsAdmin() {
    const db = getDb();
    return db
      .prepare(
        `SELECT oa.*, p.code AS property_code, p.society, p.locality
         FROM owner_approvals oa
         JOIN properties p ON p.id = oa.property_id
         ORDER BY oa.id DESC LIMIT 60`
      )
      .all();
  },

  updateExpenseLifecycle(
    id: number,
    adminEmail: string,
    patch: {
      expenseStatus: "quoted" | "invoiced" | "paid";
      paidAmountInr?: number;
      completionNotes?: string;
    }
  ) {
    const db = getDb();
    const existing = this.getApprovalById(id);
    if (!existing) return null;
    if (patch.expenseStatus !== "quoted" && existing.status !== "approved") {
      return { error: "Only an owner-approved quote can be marked invoiced or paid." };
    }
    const paidAmount = Math.max(0, Math.round(Number(patch.paidAmountInr ?? existing.quotedAmountInr)));
    db.prepare(
      `UPDATE owner_approvals
       SET expense_status = ?, paid_amount_inr = ?, completion_notes = ?
       WHERE id = ?`
    ).run(
      patch.expenseStatus,
      paidAmount,
      (patch.completionNotes || "").trim().slice(0, 500),
      id
    );
    recordSecurityEvent({
      eventType: "admin_mutation",
      actor: adminEmail,
      target: `approval:${id}:expense`,
      details: `Updated repair expense to ${patch.expenseStatus} (Rs. ${paidAmount})`,
    });
    return { approval: this.getApprovalById(id)! };
  },

  listActiveAndScheduledTenancies() {
    const db = getDb();
    return db
      .prepare(
        `SELECT t.id, t.property_id, t.tenant_user_id, t.monthly_rent, t.security_deposit,
                t.start_date, t.end_date, t.status, p.code AS property_code, p.society,
                u.full_name AS tenant_name, u.email AS tenant_email
         FROM tenancies t
         JOIN properties p ON p.id = t.property_id
         JOIN users u ON u.id = t.tenant_user_id
         ORDER BY t.status = 'active' DESC, t.id DESC
         LIMIT 50`
      )
      .all();
  },

  closeTenancyAndRevokeAccess(
    tenancyId: number,
    input: {
      keysReturned: boolean;
      depositSettlementNotes?: string;
      moveOutNotes?: string;
      adminEmail: string;
    }
  ): { ok: true; tenancyId: number; revokedUser: boolean } | { ok: false; error: string } {
    if (!input.keysReturned) {
      return {
        ok: false,
        error: "Confirm key return before ending this tenancy and revoking portal access.",
      };
    }
    const db = getDb();
    const row = db
      .prepare("SELECT * FROM tenancies WHERE id = ? LIMIT 1")
      .get(tenancyId) as
      | { id: number; property_id: number; tenant_user_id: number; status: string }
      | undefined;
    if (!row) return { ok: false, error: "Tenancy not found." };
    if (row.status === "ended") {
      return { ok: true, tenancyId, revokedUser: false };
    }

    const nowIso = new Date().toISOString();
    const revokedUser = inTransaction(() => {
      db.prepare("UPDATE tenancies SET status = 'ended', updated_at = ? WHERE id = ?").run(
        nowIso,
        tenancyId
      );
      db.prepare(
        `UPDATE property_stakeholders
         SET active = 0
         WHERE property_id = ? AND user_id = ? AND stakeholder_role = 'active_tenant'`
      ).run(row.property_id, row.tenant_user_id);

      const remainingTenancies = db
        .prepare(
          `SELECT COUNT(*) AS total FROM tenancies
           WHERE tenant_user_id = ? AND status IN ('active', 'scheduled')`
        )
        .get(row.tenant_user_id) as { total?: number };
      const shouldDeactivateUser = Number(remainingTenancies?.total || 0) === 0;
      if (shouldDeactivateUser) {
        db.prepare(
          "UPDATE users SET property_reference = '', active = 0 WHERE id = ? AND role = 'tenant'"
        ).run(row.tenant_user_id);
      }

      recordSecurityEvent({
        eventType: "admin_mutation",
        actor: input.adminEmail,
        target: `tenancy:${tenancyId}:close`,
        details: `Ended tenancy #${tenancyId} (keys returned: yes; deposit: ${(input.depositSettlementNotes || "settled").slice(0, 120)}; notes: ${(input.moveOutNotes || "").slice(0, 120)})`,
      });
      return shouldDeactivateUser;
    });

    return { ok: true, tenancyId, revokedUser };
  },

  getActiveTenancyForResident(userId: number) {
    const db = getDb();
    const row = db
      .prepare(
        `SELECT t.id, t.property_id, t.monthly_rent, t.security_deposit, t.start_date, t.end_date, t.status,
                p.society, p.locality, p.unit_number, p.configuration
         FROM tenancies t
         JOIN properties p ON p.id = t.property_id
         WHERE t.tenant_user_id = ? AND t.status = 'active'
         ORDER BY t.id DESC LIMIT 1`
      )
      .get(userId);
    if (!row) return null;
    return {
      id: Number(row.id),
      propertyId: Number(row.property_id),
      monthlyRent: Number(row.monthly_rent || 0),
      securityDeposit: Number(row.security_deposit || 0),
      startDate: String(row.start_date),
      endDate: String(row.end_date),
      status: String(row.status),
      propertyLabel: [row.unit_number, row.society, row.locality]
        .filter(Boolean)
        .join(", "),
    };
  },

  hasEndedTenancyOnly(userId: number): boolean {
    const db = getDb();
    const row = db
      .prepare(
        `SELECT
           SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) AS active_count,
           SUM(CASE WHEN status = 'ended' THEN 1 ELSE 0 END) AS ended_count
         FROM tenancies
         WHERE tenant_user_id = ?`
      )
      .get(userId) as { active_count?: number; ended_count?: number } | undefined;
    return Number(row?.ended_count || 0) > 0 && Number(row?.active_count || 0) === 0;
  },
};
