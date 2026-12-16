import { randomBytes } from "node:crypto";
import { SITE_CONFIG } from "@/config/site";
import { generateReferenceId } from "@/lib/api/validation";
import { enqueueAutomationJob } from "@/lib/automation/jobRunner";
import { getDb } from "@/lib/db/client";
import { recordSecurityEvent } from "@/lib/security/auditLog";

export const PAYMENT_PURPOSES = [
  "onboarding_fee",
  "monthly_fee",
  "security_deposit",
  "initial_rent",
  "placement_fee",
  "brokerage_fee",
] as const;
export type PaymentPurpose = (typeof PAYMENT_PURPOSES)[number];

export type PaymentRecipientType = "owner" | "ibhan";

export const PAYMENT_STATUSES = [
  "requested",
  "reference_submitted",
  "verified",
  "rejected",
] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export interface PaymentRecord {
  id: number;
  referenceId: string;
  agreementId: number | null;
  leadId: number | null;
  propertyId: number | null;
  purpose: PaymentPurpose;
  recipientType: PaymentRecipientType;
  amountInr: number;
  upiVpa: string;
  upiUri: string;
  customerUtr: string;
  paymentToken: string;
  status: PaymentStatus;
  verifiedBy: string;
  verifiedAt: string;
  receiptNumber: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

function mapRow(row: Record<string, unknown>): PaymentRecord {
  return {
    id: Number(row.id),
    referenceId: String(row.reference_id),
    agreementId: row.agreement_id ? Number(row.agreement_id) : null,
    leadId: row.lead_id ? Number(row.lead_id) : null,
    propertyId: row.property_id ? Number(row.property_id) : null,
    purpose: String(row.purpose) as PaymentPurpose,
    recipientType: (String(row.recipient_type || "ibhan") === "owner" ? "owner" : "ibhan") as PaymentRecipientType,
    amountInr: Number(row.amount_inr || 0),
    upiVpa: String(row.upi_vpa),
    upiUri: String(row.upi_uri),
    customerUtr: String(row.customer_utr || ""),
    paymentToken: String(row.payment_token),
    status: String(row.status) as PaymentStatus,
    verifiedBy: String(row.verified_by || ""),
    verifiedAt: String(row.verified_at || ""),
    receiptNumber: String(row.receipt_number || ""),
    notes: String(row.notes || ""),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

function buildUpiUri(vpa: string, amountInr: number, referenceId: string): string {
  const params = new URLSearchParams({
    pa: vpa,
    pn: SITE_CONFIG.brandName,
    am: String(amountInr),
    cu: "INR",
    tn: `Ibhan ${referenceId}`,
  });
  return `upi://pay?${params.toString()}`;
}

export const paymentsRepository = {
  createPaymentRequest(input: {
    agreementId?: number | null;
    leadId?: number | null;
    propertyId?: number | null;
    purpose: PaymentPurpose;
    recipientType?: PaymentRecipientType;
    amountInr: number;
    customerEmail?: string;
    customerName?: string;
  }): PaymentRecord {
    const db = getDb();
    const nowIso = new Date().toISOString();
    const referenceId = generateReferenceId("IBH-PAY");
    const paymentToken = randomBytes(24).toString("hex");
    const amount = Math.max(1, Math.round(Number(input.amountInr)));
    const recipientType: PaymentRecipientType =
      input.recipientType ||
      (input.purpose === "security_deposit" || input.purpose === "initial_rent"
        ? "owner"
        : "ibhan");
    const upiVpa = process.env.IBHAN_UPI_VPA?.trim() || "ibhan.joka@upi";
    const upiUri = buildUpiUri(upiVpa, amount, referenceId);

    const info = db
      .prepare(
        `INSERT INTO payments (
           reference_id, agreement_id, lead_id, property_id, purpose, recipient_type, amount_inr,
           upi_vpa, upi_uri, customer_utr, payment_token, status, verified_by,
           verified_at, receipt_number, notes, created_at, updated_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, '', ?, 'requested', '', '', '', '', ?, ?)`
      )
      .run(
        referenceId,
        input.agreementId ?? null,
        input.leadId ?? null,
        input.propertyId ?? null,
        input.purpose,
        recipientType,
        amount,
        upiVpa,
        upiUri,
        paymentToken,
        nowIso,
        nowIso
      );

    if (input.customerEmail?.trim()) {
      const payUrl = `${SITE_CONFIG.siteUrl}/payments/${encodeURIComponent(paymentToken)}`;
      enqueueAutomationJob({
        idempotencyKey: `pay-req:${referenceId}`,
        eventType: "payment_requested",
        entityId: referenceId,
        channel: "email",
        recipient: input.customerEmail.trim().toLowerCase(),
        payload: {
          subject: `Payment request for your Ibhan service (${referenceId})`,
          text: [
            `Hello ${input.customerName || "Owner"},`,
            `Your UPI payment request of Rs. ${amount.toLocaleString("en-IN")} is ready.`,
            `Open your payment page to pay via UPI and submit your transaction reference: ${payUrl}`,
            `Once you share your UTR reference, our team verifies it against our bank statement and sends your receipt.`,
            `Warm regards,`,
            SITE_CONFIG.brandName,
          ].join("\n"),
        },
      });
    }

    return this.getById(Number(info.lastInsertRowid))!;
  },

  getById(id: number): PaymentRecord | null {
    const db = getDb();
    const row = db.prepare("SELECT * FROM payments WHERE id = ? LIMIT 1").get(id);
    return row ? mapRow(row) : null;
  },

  getByToken(token: string): PaymentRecord | null {
    if (!token.trim()) return null;
    const db = getDb();
    const row = db
      .prepare("SELECT * FROM payments WHERE payment_token = ? LIMIT 1")
      .get(token.trim());
    return row ? mapRow(row) : null;
  },

  listAll(): PaymentRecord[] {
    const db = getDb();
    return db
      .prepare("SELECT * FROM payments ORDER BY id DESC LIMIT 100")
      .all()
      .map(mapRow);
  },

  /**
   * Customer submits UPI UTR / transaction reference.
   * NEVER marks payment as verified; moves strictly to 'reference_submitted'.
   */
  submitUtrByToken(
    token: string,
    utr: string
  ): { ok: true; payment: PaymentRecord } | { ok: false; error: string } {
    const existing = this.getByToken(token);
    if (!existing) {
      return { ok: false, error: "We could not find a payment request for this link." };
    }
    if (existing.status === "verified") {
      return { ok: true, payment: existing };
    }
    const cleanUtr = utr.trim().replace(/\s+/g, "");
    if (!/^[a-zA-Z0-9]{8,32}$/.test(cleanUtr)) {
      return {
        ok: false,
        error: "Enter a valid UPI UTR or transaction reference (8 to 32 letters or digits).",
      };
    }

    const db = getDb();
    const nowIso = new Date().toISOString();
    db.prepare(
      `UPDATE payments
       SET customer_utr = ?, status = 'reference_submitted', notes = '', updated_at = ?
       WHERE id = ?`
    ).run(cleanUtr, nowIso, existing.id);

    if (existing.leadId) {
      db.prepare(
        `INSERT INTO crm_lead_activities (lead_id, actor, activity_type, summary, details_json, created_at)
         VALUES (?, 'customer:payment', 'utr_submitted', ?, ?, ?)`
      ).run(
        existing.leadId,
        `Customer submitted UPI reference ${cleanUtr} for ${existing.referenceId} (awaiting bank verification)`,
        JSON.stringify({ paymentRef: existing.referenceId, utr: cleanUtr }),
        nowIso
      );
    }

    return { ok: true, payment: this.getById(existing.id)! };
  },

  /** Admin verifies payment against Ibhan's bank statement and issues receipt. */
  verifyPayment(
    id: number,
    adminEmail: string,
    notes = ""
  ): PaymentRecord | null {
    const existing = this.getById(id);
    if (!existing) return null;

    const db = getDb();
    const now = new Date();
    const nowIso = now.toISOString();
    const ym = `${now.getUTCFullYear()}${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
    const receiptNumber =
      existing.receiptNumber || `RCP-${ym}-${String(existing.id).padStart(4, "0")}`;

    db.prepare(
      `UPDATE payments
       SET status = 'verified', verified_by = ?, verified_at = ?,
           receipt_number = ?, notes = ?, updated_at = ?
       WHERE id = ?`
    ).run(adminEmail, nowIso, receiptNumber, notes.trim().slice(0, 300), nowIso, id);

    recordSecurityEvent({
      eventType: "admin_mutation",
      actor: adminEmail,
      target: `payment:${existing.referenceId}`,
      details: `Verified payment Rs. ${existing.amountInr} (UTR: ${existing.customerUtr || "manual"}, Receipt: ${receiptNumber})`,
    });

    if (existing.leadId) {
      db.prepare(
        `INSERT INTO crm_lead_activities (lead_id, actor, activity_type, summary, details_json, created_at)
         VALUES (?, ?, 'payment_verified', ?, ?, ?)`
      ).run(
        existing.leadId,
        adminEmail,
        `Payment ${existing.referenceId} verified on bank statement. Receipt ${receiptNumber} issued.`,
        JSON.stringify({ receiptNumber, amountInr: String(existing.amountInr) }),
        nowIso
      );

      const lead = db
        .prepare("SELECT full_name, email FROM crm_leads WHERE id = ? LIMIT 1")
        .get(existing.leadId);
      if (lead?.email) {
        const receiptUrl = `${SITE_CONFIG.siteUrl}/payments/${encodeURIComponent(existing.paymentToken)}`;
        enqueueAutomationJob({
          idempotencyKey: `pay-receipt:${existing.referenceId}`,
          eventType: "payment_verified",
          entityId: existing.referenceId,
          channel: "email",
          recipient: String(lead.email),
          payload: {
            subject: `Payment verified and receipt ${receiptNumber} ready`,
            text: [
              `Hello ${String(lead.full_name)},`,
              `We have verified your payment of Rs. ${existing.amountInr.toLocaleString("en-IN")} (${existing.referenceId}).`,
              `Receipt number: ${receiptNumber}`,
              `View your receipt anytime here: ${receiptUrl}`,
              `Our Joka team is now starting your property onboarding steps.`,
              `Warm regards,`,
              SITE_CONFIG.brandName,
            ].join("\n"),
          },
        });
      }
    }

    return this.getById(id);
  },

  rejectPayment(id: number, adminEmail: string, reason: string): PaymentRecord | null {
    const existing = this.getById(id);
    if (!existing) return null;

    const db = getDb();
    const nowIso = new Date().toISOString();
    db.prepare(
      `UPDATE payments
       SET status = 'rejected', notes = ?, updated_at = ?
       WHERE id = ?`
    ).run(reason.trim().slice(0, 300), nowIso, id);

    recordSecurityEvent({
      eventType: "admin_mutation",
      actor: adminEmail,
      target: `payment:${existing.referenceId}`,
      details: `Rejected payment reference: ${reason.trim().slice(0, 200)}`,
    });

    return this.getById(id);
  },
};
