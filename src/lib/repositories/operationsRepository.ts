import { SITE_CONFIG } from "@/config/site";
import type { AuthUser } from "@/lib/auth/session";
import { enqueueAutomationJob } from "@/lib/automation/jobRunner";
import { getDb } from "@/lib/db/client";
import { listAccessiblePropertyIds } from "@/lib/security/propertyAccess";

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
         AND ps.stakeholder_role IN ('primary_owner', 'co_owner')`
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
    const info = db
      .prepare(
        `INSERT INTO owner_approvals (
           property_id, tenant_request_id, title, description, quoted_amount_inr,
           vendor_name, status, decided_by, decided_at, decision_notes, created_at
         ) VALUES (?, ?, ?, ?, ?, ?, 'pending', '', '', '', ?)`
      )
      .run(
        input.propertyId,
        input.tenantRequestId ?? null,
        input.title.trim().slice(0, 160),
        (input.description || "").trim().slice(0, 1200),
        amount,
        (input.vendorName || "").trim().slice(0, 120),
        nowIso
      );

    const approvalId = Number(info.lastInsertRowid);
    for (const owner of getOwnerEmailsForProperty(input.propertyId)) {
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
         WHERE id = ?`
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

  getOwnerDashboard(user: AuthUser) {
    const db = getDb();
    const accessible = listAccessiblePropertyIds(user);

    if (accessible !== "all" && accessible.length === 0) {
      return {
        properties: [],
        inspections: [],
        approvals: [],
        statements: [],
        agreements: [],
        payments: [],
      };
    }

    const filterClause =
      accessible === "all"
        ? ""
        : `WHERE property_id IN (${accessible.map(() => "?").join(",")})`;
    const propClause =
      accessible === "all"
        ? ""
        : `WHERE id IN (${accessible.map(() => "?").join(",")})`;
    const params = accessible === "all" ? [] : accessible;

    const properties = db
      .prepare(`SELECT * FROM properties ${propClause} ORDER BY id DESC`)
      .all(...params);
    const inspections = db
      .prepare(
        `SELECT * FROM inspections ${filterClause} ORDER BY visit_date DESC, id DESC LIMIT 30`
      )
      .all(...params);
    const approvals = db
      .prepare(
        `SELECT * FROM owner_approvals ${filterClause} ORDER BY id DESC LIMIT 30`
      )
      .all(...params);
    const statements = db
      .prepare(
        `SELECT * FROM monthly_statements ${filterClause} ORDER BY period_month DESC LIMIT 24`
      )
      .all(...params);
    const agreements = db
      .prepare(
        `SELECT id, reference_id, property_id, template_type, property_summary, monthly_fee, status, signed_at
         FROM agreements ${filterClause} ORDER BY id DESC LIMIT 20`
      )
      .all(...params);
    const payments = db
      .prepare(
        `SELECT id, reference_id, property_id, purpose, amount_inr, status, receipt_number, verified_at
         FROM payments ${filterClause} ORDER BY id DESC LIMIT 20`
      )
      .all(...params);

    return { properties, inspections, approvals, statements, agreements, payments };
  },

  getActiveTenancyForResident(userId: number) {
    const db = getDb();
    const row = db
      .prepare(
        `SELECT t.id, t.monthly_rent, t.security_deposit, t.start_date, t.end_date, t.status,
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
};
