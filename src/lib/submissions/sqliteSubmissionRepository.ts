import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { generateReferenceId, sanitizeFileName } from "@/lib/api/validation";
import { captureAndAutomateLead } from "@/lib/crm/workflowEngine";
import { getDb } from "@/lib/db/client";
import type {
  IssueCategory,
  OwnerEnquiryPayload,
  RequestUrgency,
  SubmissionRepository,
  SubmissionResult,
  TenantRequestPayload,
  TenantRequestRecord,
} from "./types";

const NEXT_STEP_MESSAGE =
  "A named Ibhan coordinator in Joka will reply within 2 working hours (Monday to Saturday).";

export class SqliteSubmissionRepository implements SubmissionRepository {
  private readonly webhookUrl = process.env.GOOGLE_APPS_SCRIPT_WEBHOOK_URL?.trim();
  private readonly webhookSecret =
    process.env.SUBMISSION_WEBHOOK_SECRET?.trim() || "";

  async saveOwnerEnquiry(payload: OwnerEnquiryPayload): Promise<SubmissionResult> {
    const referenceId = generateReferenceId("IBH-OWN");
    const receivedAt = new Date().toISOString();
    const db = getDb();

    db.prepare(`
      INSERT INTO owner_enquiries (
        reference_id, property_status, property_type, service_scope,
        locality, configuration, owner_location, notes,
        full_name, phone, email, preferred_contact_time,
        whatsapp_consent, source_page, status, sheets_synced, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'received', 0, ?)
    `).run(
      referenceId,
      payload.propertyStatus,
      payload.propertyType,
      payload.serviceScope,
      payload.locality,
      payload.configuration,
      payload.ownerLocation,
      payload.notes,
      payload.fullName,
      payload.phone,
      payload.email,
      payload.preferredContactTime,
      payload.whatsappConsent ? 1 : 0,
      payload.sourcePage || "contact",
      receivedAt
    );

    const synced = await this.mirrorWebhook(
      "owner_enquiry",
      referenceId,
      receivedAt,
      payload
    );

    if (synced) {
      db.prepare(
        "UPDATE owner_enquiries SET sheets_synced = 1 WHERE reference_id = ?"
      ).run(referenceId);
    }

    // Also route into unified automated CRM pipeline
    await captureAndAutomateLead(
      {
        leadType: "owner_enquiry",
        persona:
          payload.ownerLocation === "nri"
            ? "nri_owner"
            : payload.serviceScope === "rental-management"
              ? "landlord"
              : "vacant_investor",
        sourcePage: payload.sourcePage || "contact",
        fullName: payload.fullName,
        phone: payload.phone,
        email: payload.email,
        locality: payload.locality,
        propertyType: payload.propertyType,
        configuration: payload.configuration,
        ownerLocation: payload.ownerLocation,
        whatsappConsent: payload.whatsappConsent,
        notes: payload.notes,
        metadata: {
          propertyStatus: payload.propertyStatus,
          serviceScope: payload.serviceScope,
          preferredContactTime: payload.preferredContactTime,
        },
      },
      { overrideReferenceId: referenceId }
    );

    return {
      ok: true,
      referenceId,
      mode: synced ? "sqlite+webhook" : "sqlite",
      receivedAt,
      nextStep: NEXT_STEP_MESSAGE,
    };
  }

  async saveTenantRequest(payload: TenantRequestPayload): Promise<SubmissionResult> {
    const referenceId = generateReferenceId("IBH-TNT");
    const receivedAt = new Date().toISOString();
    const db = getDb();

    let attachmentPath: string | null = null;
    if (payload.attachment?.base64Content && payload.attachment.fileName) {
      const uploadsDir = path.join(process.cwd(), "data", "uploads");
      await mkdir(uploadsDir, { recursive: true });
      const safeName = sanitizeFileName(payload.attachment.fileName);
      const targetPath = path.join(uploadsDir, `${referenceId}-${safeName}`);
      await writeFile(
        targetPath,
        Buffer.from(payload.attachment.base64Content, "base64")
      );
      attachmentPath = path.relative(process.cwd(), targetPath);
    }

    db.prepare(`
      INSERT INTO tenant_requests (
        reference_id, user_id, tenant_name, phone, property_reference,
        issue_category, urgency, preferred_window, description,
        attachment_name, attachment_mime, attachment_size, attachment_path,
        status, sheets_synced, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'received', 0, ?)
    `).run(
      referenceId,
      payload.userId ?? null,
      payload.tenantName,
      payload.phone,
      payload.propertyReference,
      payload.issueCategory,
      payload.urgency,
      payload.preferredWindow,
      payload.description,
      payload.attachment?.fileName || null,
      payload.attachment?.mimeType || null,
      payload.attachment?.sizeBytes || null,
      attachmentPath,
      receivedAt
    );

    const synced = await this.mirrorWebhook(
      "tenant_request",
      referenceId,
      receivedAt,
      payload
    );

    if (synced) {
      db.prepare(
        "UPDATE tenant_requests SET sheets_synced = 1 WHERE reference_id = ?"
      ).run(referenceId);
    }

    return {
      ok: true,
      referenceId,
      mode: synced ? "sqlite+webhook" : "sqlite",
      receivedAt,
      nextStep: NEXT_STEP_MESSAGE,
    };
  }

  listTenantRequestsByUser(userId: number, limit = 10): TenantRequestRecord[] {
    const db = getDb();
    const rows = db
      .prepare(
        `
        SELECT reference_id, property_reference, issue_category, urgency,
               preferred_window, description, status, assigned_to, staff_notes,
               created_at, updated_at
        FROM tenant_requests
        WHERE user_id = ?
        ORDER BY created_at DESC
        LIMIT ?
      `
      )
      .all(userId, limit);

    return rows.map((row) => ({
      referenceId: String(row.reference_id),
      propertyReference: String(row.property_reference),
      issueCategory: String(row.issue_category) as IssueCategory,
      urgency: String(row.urgency) as RequestUrgency,
      preferredWindow: String(row.preferred_window),
      description: String(row.description),
      status: String(row.status),
      assignedTo: String(row.assigned_to || ""),
      staffNotes: String(row.staff_notes || ""),
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at || row.created_at),
    }));
  }

  private async mirrorWebhook(
    kind: "owner_enquiry" | "tenant_request",
    referenceId: string,
    receivedAt: string,
    payload: OwnerEnquiryPayload | TenantRequestPayload
  ): Promise<boolean> {
    if (!this.webhookUrl) {
      return false;
    }

    try {
      const response = await fetch(this.webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          secret: this.webhookSecret,
          kind,
          referenceId,
          receivedAt,
          payload,
        }),
        cache: "no-store",
        signal: AbortSignal.timeout(5000),
      });
      return response.ok;
    } catch (error) {
      console.warn(
        `Webhook sync skipped for ${referenceId} (saved safely in SQLite):`,
        error
      );
      return false;
    }
  }
}

export const sqliteSubmissionRepo = new SqliteSubmissionRepository();
