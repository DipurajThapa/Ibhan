import { hashPassword } from "@/lib/auth/password";
import { stageForFormStatus, type LeadFormTable } from "@/lib/crm/statusSync";
import type { LeadStage } from "@/lib/crm/types";
import { crmWorkflowRepo } from "@/lib/crm/workflowEngine";
import { getDb } from "@/lib/db/client";

export interface AdminOverviewStats {
  publishedPosts: number;
  draftPosts: number;
  openOwnerEnquiries: number;
  totalOwnerEnquiries: number;
  pendingCallbacks: number;
  activeTenantRequests: number;
  activeSubscribers: number;
  residentAccounts: number;
  totalCrmLeads: number;
  highPriorityLeads: number;
  pendingFollowUpTasks: number;
}

export interface AdminOwnerEnquiry {
  id: number;
  referenceId: string;
  propertyStatus: string;
  propertyType: string;
  serviceScope: string;
  locality: string;
  configuration: string;
  ownerLocation: string;
  notes: string;
  fullName: string;
  phone: string;
  email: string;
  preferredContactTime: string;
  whatsappConsent: boolean;
  sourcePage: string;
  status: string;
  staffNotes: string;
  createdAt: string;
  updatedAt: string;
}

export interface AdminCallbackRequest {
  id: number;
  referenceId: string;
  fullName: string;
  phone: string;
  locality: string;
  whatsappConsent: boolean;
  sourcePage: string;
  status: string;
  staffNotes: string;
  createdAt: string;
  updatedAt: string;
}

export interface AdminTenantRequest {
  id: number;
  referenceId: string;
  userId: number | null;
  tenantName: string;
  phone: string;
  propertyReference: string;
  issueCategory: string;
  urgency: string;
  preferredWindow: string;
  description: string;
  status: string;
  assignedTo: string;
  staffNotes: string;
  attachmentName: string;
  attachmentMime: string;
  createdAt: string;
  updatedAt: string;
}

export interface AdminSubscriber {
  id: number;
  email: string;
  fullName: string;
  topicInterest: string;
  status: string;
  sourcePage: string;
  subscribedAt: string;
}

export interface AdminResidentAccount {
  id: number;
  email: string;
  phone: string;
  fullName: string;
  role: string;
  propertyReference: string;
  active: boolean;
  createdAt: string;
}

/** Saves a form's status and note, and carries real changes over to its pipeline lead. */
function updateFormRecord(
  table: LeadFormTable,
  id: number,
  patch: { status?: string; staffNotes?: string },
  actorEmail: string
): boolean {
  const db = getDb();
  const existing = db
    .prepare(`SELECT reference_id, status, staff_notes FROM ${table} WHERE id = ?`)
    .get(id);
  if (!existing) return false;

  const oldStatus = String(existing.status);
  const oldNotes = String(existing.staff_notes || "");
  const status = patch.status?.trim() || oldStatus;
  const staffNotes = patch.staffNotes?.trim() ?? oldNotes;
  db.prepare(
    `UPDATE ${table} SET status = ?, staff_notes = ?, updated_at = ? WHERE id = ?`
  ).run(status, staffNotes, new Date().toISOString(), id);

  const lead = db
    .prepare("SELECT id, stage FROM crm_leads WHERE reference_id = ?")
    .get(String(existing.reference_id));
  if (lead && (status !== oldStatus || staffNotes !== oldNotes)) {
    crmWorkflowRepo.updateLeadWithAutomation(
      Number(lead.id),
      {
        stage:
          status !== oldStatus
            ? stageForFormStatus(table, status, String(lead.stage) as LeadStage)
            : undefined,
        staffNotes: staffNotes !== oldNotes ? staffNotes : undefined,
      },
      actorEmail
    );
  }
  return true;
}

export const crmRepository = {
  getOverviewStats(): AdminOverviewStats {
    const db = getDb();
    const count = (sql: string) => Number(db.prepare(sql).get()?.total || 0);

    return {
      publishedPosts: count(
        "SELECT COUNT(*) AS total FROM blog_posts WHERE status = 'published'"
      ),
      draftPosts: count(
        "SELECT COUNT(*) AS total FROM blog_posts WHERE status = 'draft'"
      ),
      openOwnerEnquiries: count(
        "SELECT COUNT(*) AS total FROM owner_enquiries WHERE status NOT IN ('converted', 'closed')"
      ),
      totalOwnerEnquiries: count("SELECT COUNT(*) AS total FROM owner_enquiries"),
      pendingCallbacks: count(
        "SELECT COUNT(*) AS total FROM callback_requests WHERE status IN ('received', 'pending')"
      ),
      activeTenantRequests: count(
        "SELECT COUNT(*) AS total FROM tenant_requests WHERE status NOT IN ('completed', 'closed')"
      ),
      activeSubscribers: count(
        "SELECT COUNT(*) AS total FROM newsletter_subscribers WHERE status = 'active'"
      ),
      residentAccounts: count(
        "SELECT COUNT(*) AS total FROM users WHERE role = 'tenant' AND active = 1"
      ),
      totalCrmLeads: count("SELECT COUNT(*) AS total FROM crm_leads"),
      highPriorityLeads: count(
        "SELECT COUNT(*) AS total FROM crm_leads WHERE priority = 'high' AND stage NOT IN ('won', 'lost')"
      ),
      pendingFollowUpTasks: count(
        "SELECT COUNT(*) AS total FROM crm_follow_up_tasks WHERE status = 'pending'"
      ),
    };
  },

  listOwnerEnquiries(status?: string): AdminOwnerEnquiry[] {
    const db = getDb();
    const filter = status && status !== "all" ? "WHERE status = ?" : "";
    const rows = db
      .prepare(
        `
        SELECT id, reference_id, property_status, property_type, service_scope,
               locality, configuration, owner_location, notes, full_name, phone,
               email, preferred_contact_time, whatsapp_consent, source_page,
               status, staff_notes, created_at, updated_at
        FROM owner_enquiries
        ${filter}
        ORDER BY created_at DESC, id DESC
      `
      )
      .all(...(filter ? [status] : []));

    return rows.map((row) => ({
      id: Number(row.id),
      referenceId: String(row.reference_id),
      propertyStatus: String(row.property_status),
      propertyType: String(row.property_type),
      serviceScope: String(row.service_scope),
      locality: String(row.locality),
      configuration: String(row.configuration),
      ownerLocation: String(row.owner_location),
      notes: String(row.notes || ""),
      fullName: String(row.full_name),
      phone: String(row.phone),
      email: String(row.email),
      preferredContactTime: String(row.preferred_contact_time),
      whatsappConsent: Boolean(row.whatsapp_consent),
      sourcePage: String(row.source_page || "contact"),
      status: String(row.status),
      staffNotes: String(row.staff_notes || ""),
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at || row.created_at),
    }));
  },

  updateOwnerEnquiry(
    id: number,
    patch: { status?: string; staffNotes?: string },
    actorEmail: string
  ): AdminOwnerEnquiry | null {
    if (!updateFormRecord("owner_enquiries", id, patch, actorEmail)) return null;
    return this.listOwnerEnquiries().find((item) => item.id === id) || null;
  },

  listCallbacks(status?: string): AdminCallbackRequest[] {
    const db = getDb();
    const filter = status && status !== "all" ? "WHERE status = ?" : "";
    const rows = db
      .prepare(
        `
        SELECT id, reference_id, full_name, phone, locality, whatsapp_consent,
               source_page, status, staff_notes, created_at, updated_at
        FROM callback_requests
        ${filter}
        ORDER BY created_at DESC, id DESC
      `
      )
      .all(...(filter ? [status] : []));

    return rows.map((row) => ({
      id: Number(row.id),
      referenceId: String(row.reference_id),
      fullName: String(row.full_name),
      phone: String(row.phone),
      locality: String(row.locality),
      whatsappConsent: Boolean(row.whatsapp_consent),
      sourcePage: String(row.source_page || "home"),
      status: String(row.status),
      staffNotes: String(row.staff_notes || ""),
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at || row.created_at),
    }));
  },

  updateCallback(
    id: number,
    patch: { status?: string; staffNotes?: string },
    actorEmail: string
  ): AdminCallbackRequest | null {
    if (!updateFormRecord("callback_requests", id, patch, actorEmail)) return null;
    return this.listCallbacks().find((item) => item.id === id) || null;
  },

  listTenantRequests(status?: string): AdminTenantRequest[] {
    const db = getDb();
    const filter = status && status !== "all" ? "WHERE status = ?" : "";
    const rows = db
      .prepare(
        `
        SELECT id, reference_id, user_id, tenant_name, phone, property_reference,
               issue_category, urgency, preferred_window, description,
               status, assigned_to, staff_notes, attachment_name, attachment_mime,
               attachment_path, created_at, updated_at
        FROM tenant_requests
        ${filter}
        ORDER BY created_at DESC, id DESC
      `
      )
      .all(...(filter ? [status] : []));

    return rows.map((row) => ({
      id: Number(row.id),
      referenceId: String(row.reference_id),
      userId: row.user_id === null ? null : Number(row.user_id),
      tenantName: String(row.tenant_name),
      phone: String(row.phone),
      propertyReference: String(row.property_reference),
      issueCategory: String(row.issue_category),
      urgency: String(row.urgency),
      preferredWindow: String(row.preferred_window),
      description: String(row.description),
      status: String(row.status),
      assignedTo: String(row.assigned_to || ""),
      staffNotes: String(row.staff_notes || ""),
      attachmentName: row.attachment_path ? String(row.attachment_name || "") : "",
      attachmentMime: String(row.attachment_mime || ""),
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at || row.created_at),
    }));
  },

  getTenantRequestPhoto(
    id: number
  ): { storedPath: string; fileName: string; mimeType: string } | null {
    const row = getDb()
      .prepare(
        "SELECT attachment_name, attachment_mime, attachment_path FROM tenant_requests WHERE id = ?"
      )
      .get(id);
    if (!row?.attachment_path) return null;
    return {
      storedPath: String(row.attachment_path).replace(/\\/g, "/"),
      fileName: String(row.attachment_name || "photo"),
      mimeType: String(row.attachment_mime || ""),
    };
  },

  updateTenantRequest(
    id: number,
    patch: { status?: string; assignedTo?: string; staffNotes?: string }
  ): AdminTenantRequest | null {
    const db = getDb();
    const existing = db
      .prepare(
        "SELECT id, status, assigned_to, staff_notes FROM tenant_requests WHERE id = ? LIMIT 1"
      )
      .get(id);
    if (!existing) return null;

    const now = new Date().toISOString();
    db.prepare(
      `
      UPDATE tenant_requests
      SET status = ?, assigned_to = ?, staff_notes = ?, updated_at = ?
      WHERE id = ?
    `
    ).run(
      patch.status?.trim() || String(existing.status),
      patch.assignedTo !== undefined
        ? patch.assignedTo.trim()
        : String(existing.assigned_to || ""),
      patch.staffNotes !== undefined
        ? patch.staffNotes.trim()
        : String(existing.staff_notes || ""),
      now,
      id
    );

    const rows = this.listTenantRequests();
    return rows.find((item) => item.id === id) || null;
  },

  listSubscribers(): AdminSubscriber[] {
    const db = getDb();
    const rows = db
      .prepare(
        `
        SELECT id, email, full_name, topic_interest, status, source_page, subscribed_at
        FROM newsletter_subscribers
        ORDER BY subscribed_at DESC, id DESC
      `
      )
      .all();

    return rows.map((row) => ({
      id: Number(row.id),
      email: String(row.email),
      fullName: String(row.full_name || ""),
      topicInterest: String(row.topic_interest || "all"),
      status: String(row.status),
      sourcePage: String(row.source_page || "home"),
      subscribedAt: String(row.subscribed_at),
    }));
  },

  listResidentAccounts(): AdminResidentAccount[] {
    const db = getDb();
    const rows = db
      .prepare(
        `
        SELECT id, email, phone, full_name, role, property_reference, active, created_at
        FROM users
        WHERE role = 'tenant'
        ORDER BY created_at DESC, id DESC
      `
      )
      .all();

    return rows.map((row) => ({
      id: Number(row.id),
      email: String(row.email),
      phone: String(row.phone),
      fullName: String(row.full_name),
      role: String(row.role),
      propertyReference: String(row.property_reference),
      active: Boolean(row.active),
      createdAt: String(row.created_at),
    }));
  },

  /** Resets a resident's password and/or switches their login on or off. */
  updateResidentAccess(
    id: number,
    change: { password?: string; active?: boolean }
  ): boolean {
    const db = getDb();
    const resident = db
      .prepare("SELECT id FROM users WHERE id = ? AND role = 'tenant'")
      .get(id);
    if (!resident) return false;

    if (change.password !== undefined) {
      db.prepare(
        "UPDATE users SET password_hash = ?, password_set_by_staff = 1 WHERE id = ?"
      ).run(hashPassword(change.password), id);
    }
    if (change.active !== undefined) {
      db.prepare("UPDATE users SET active = ? WHERE id = ?").run(
        change.active ? 1 : 0,
        id
      );
    }
    db.prepare("DELETE FROM sessions WHERE user_id = ?").run(id);
    return true;
  },

  createResidentAccount(input: {
    fullName: string;
    email: string;
    phone: string;
    propertyReference: string;
    password: string;
  }): AdminResidentAccount {
    const db = getDb();
    const normalizedEmail = input.email.trim().toLowerCase();
    const existing = db
      .prepare("SELECT id FROM users WHERE email = ? LIMIT 1")
      .get(normalizedEmail);
    if (existing) {
      throw new Error("A user account with this email already exists.");
    }

    const now = new Date().toISOString();
    const info = db
      .prepare(
        `
        INSERT INTO users (
          email, phone, full_name, role, property_reference, password_hash, active, created_at
        ) VALUES (?, ?, ?, 'tenant', ?, ?, 1, ?)
      `
      )
      .run(
        normalizedEmail,
        input.phone.trim(),
        input.fullName.trim(),
        input.propertyReference.trim(),
        hashPassword(input.password),
        now
      );

    return {
      id: Number(info.lastInsertRowid),
      email: normalizedEmail,
      phone: input.phone.trim(),
      fullName: input.fullName.trim(),
      role: "tenant",
      propertyReference: input.propertyReference.trim(),
      active: true,
      createdAt: now,
    };
  },
};
