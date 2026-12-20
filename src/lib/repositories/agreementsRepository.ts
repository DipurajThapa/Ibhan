import { createHash, randomBytes } from "node:crypto";
import { SITE_CONFIG } from "@/config/site";
import { generateReferenceId } from "@/lib/api/validation";
import { enqueueAutomationJob } from "@/lib/automation/jobRunner";
import { getDb } from "@/lib/db/client";
import {
  FLAT_SCOPE_LABELS,
  type FlatScheduleRow,
} from "@/lib/repositories/leadFlatsRepository";
import { paymentsRepository, type PaymentRecord } from "@/lib/repositories/paymentsRepository";
import { BUSINESS_RULES } from "@/lib/rules/businessRules";
import { RENTAL_AUTHORITY_TEXT } from "@/lib/rules/rentalAuthority";
import { recordSecurityEvent } from "@/lib/security/auditLog";

export const AGREEMENT_TEMPLATE_TYPES = [
  "property_management",
  "leave_and_license",
] as const;
export type AgreementTemplateType = (typeof AGREEMENT_TEMPLATE_TYPES)[number];

export interface AgreementRecord {
  id: number;
  referenceId: string;
  leadId: number | null;
  propertyId: number | null;
  applicationId: number | null;
  templateType: AgreementTemplateType;
  templateVersion: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  propertySummary: string;
  monthlyFee: number;
  securityDeposit: number;
  renderedBody: string;
  documentHash: string;
  signToken: string;
  tokenExpiresAt: string;
  /** partially_signed: the primary owner signed but a co-owner has not yet. */
  status: "issued" | "partially_signed" | "signed" | "voided";
  onboardingFeeInr: number;
  /** Per-job repair limit the owner agreed to in this mandate; 0 = every repair needs approval. */
  repairApprovalLimitInr: number;
  signedByName: string;
  signedIp: string;
  signedAt: string;
  createdAt: string;
  updatedAt: string;
}

function renderTemplate(input: {
  templateType: AgreementTemplateType;
  referenceId: string;
  customerName: string;
  propertySummary: string;
  monthlyFee: number;
  securityDeposit: number;
  coOwnerNames?: string[];
  flatSchedule?: FlatScheduleRow[];
  repairApprovalLimitInr?: number;
}): string {
  const today = new Date().toISOString().slice(0, 10);
  if (input.templateType === "leave_and_license") {
    return [
      `IBHAN LEAVE AND LICENSE SERVICE SUMMARY (v1.0)`,
      `Reference: ${input.referenceId} | Date: ${today}`,
      ``,
      `1. Parties and Agreed Commercial Terms`,
      `Applicant / Resident: ${input.customerName}`,
      `Property: ${input.propertySummary}`,
      `Agreed Monthly Rent: Rs. ${input.monthlyFee.toLocaleString("en-IN")} (payable to property owner by the 5th of each month)`,
      `Agreed Security Deposit: Rs. ${input.securityDeposit.toLocaleString("en-IN")} (payable to property owner prior to key handover)`,
      ``,
      `2. Rent Payment, Deposit, and Payees`,
      `Monthly rent and security deposit are payable directly to the verified property owner's bank account. Any applicable Ibhan brokerage or onboarding fee is billed separately with its own receipt. Ibhan records verified bank confirmations, move-in photos, and meter readings.`,
      ``,
      `3. Maintenance and Society Rules`,
      `Report repair issues through the Ibhan Resident Portal. Paid repairs start only after written owner approval.`,
      ``,
      `4. Electronic Acceptance`,
      `By signing below, you confirm the accuracy of your details and agree to complete society and police verification requirements before key handover.`,
    ].join("\n");
  }

  const schedule = input.flatSchedule ?? [];
  const coOwners = input.coOwnerNames ?? [];
  const repairLimit = input.repairApprovalLimitInr ?? 0;
  if (schedule.length === 0 && coOwners.length === 0 && repairLimit === 0) {
    return [
      `IBHAN PROPERTY MANAGEMENT SERVICE AGREEMENT (v1.0)`,
      `Reference: ${input.referenceId} | Date: ${today}`,
      ``,
      `1. Parties and Property`,
      `Property Owner: ${input.customerName}`,
      `Managed Property: ${input.propertySummary}`,
      `Agreed Monthly Management Fee: Rs. ${input.monthlyFee.toLocaleString("en-IN")}`,
      ``,
      `2. Scope of Care`,
      `Ibhan Property Management visits the property on the agreed schedule, airs rooms, checks plumbing and monsoon dampness, records electricity meter readings, sends dated photo reports, and coordinates with the society office.`,
      ``,
      `3. Repairs and Written Approvals (Rs. 0 Threshold)`,
      `Ibhan obtains an itemised written quote before any paid repair starts. No paid repair work begins without your explicit written approval, except emergency water or power shut-off to prevent immediate damage.`,
      ``,
      `4. Keys, Payments, and Cancellation`,
      `Keys are held in Joka with a logged custody record. Rental income is paid directly by the tenant to your bank or NRO account. Either party may end this service with 30 days written notice.`,
      ``,
      `5. Electronic Acceptance`,
      `By typing your full name and confirming below, you authorise Ibhan Property Management to initiate onboarding once your agreement and onboarding fee are verified.`,
    ].join("\n");
  }

  // v1.1: several flats and/or several title holders in one mandate.
  const rate = BUSINESS_RULES.onboarding.feePerCarpetSqftInr;
  const totalFee = schedule.reduce((sum, row) => sum + row.feeInr, 0);
  const rentalFlats = schedule.filter((row) => row.scope !== "care");
  const owners = [input.customerName, ...coOwners];
  return [
    `IBHAN PROPERTY MANAGEMENT SERVICE AGREEMENT (v1.1)`,
    `Reference: ${input.referenceId} | Date: ${today}`,
    ``,
    `1. Parties and Property`,
    `Property Owner${owners.length > 1 ? "s" : ""}: ${owners.join(", ")}`,
    owners.length > 1
      ? `This agreement takes effect only when every owner named above has signed it.`
      : ``,
    schedule.length === 0 ? `Managed Property: ${input.propertySummary}` : `Managed Properties (Schedule A below)`,
    `Agreed Monthly Management Fee: Rs. ${input.monthlyFee.toLocaleString("en-IN")} per flat`,
    ``,
    ...(schedule.length > 0
      ? [
          `Schedule A: Flats, Scope and One-time Onboarding Fee (Rs. ${rate} per sq ft of carpet area)`,
          ...schedule.map(
            (row, i) =>
              `${i + 1}. ${row.label} | ${FLAT_SCOPE_LABELS[row.scope]} | ${row.carpetAreaSqft.toLocaleString("en-IN")} sq ft carpet | Rs. ${row.feeInr.toLocaleString("en-IN")}`
          ),
          `Total one-time onboarding fee: Rs. ${totalFee.toLocaleString("en-IN")}`,
          ``,
        ]
      : []),
    `2. Scope of Care`,
    `Ibhan Property Management visits each flat on the agreed schedule, airs rooms, checks plumbing and monsoon dampness, records electricity meter readings, sends dated photo reports, and coordinates with the society office.`,
    ``,
    ...(repairLimit > 0
      ? [
          `3. Repairs and Approvals (Rs. ${repairLimit.toLocaleString("en-IN")} per-job limit)`,
          `Ibhan obtains an itemised written quote before any paid repair starts. A repair quoted at Rs. ${repairLimit.toLocaleString("en-IN")} or less for one job may go ahead without asking you first; you are told the same day and it appears on your owner dashboard and monthly statement. Any quote above Rs. ${repairLimit.toLocaleString("en-IN")} needs your explicit written approval before work begins, except emergency water or power shut-off to prevent immediate damage. You can ask us in writing to lower this limit or set it to Rs. 0 at any time.`,
        ]
      : [
          `3. Repairs and Written Approvals (Rs. 0 Threshold)`,
          `Ibhan obtains an itemised written quote before any paid repair starts. No paid repair work begins without your explicit written approval, except emergency water or power shut-off to prevent immediate damage.`,
        ]),
    ``,
    `4. Authority to Rent`,
    rentalFlats.length > 0
      ? `For the flats marked rental management in Schedule A: ${RENTAL_AUTHORITY_TEXT}`
      : `This agreement gives no authority to rent any flat. Renting needs a separate written authority from the owner.`,
    ``,
    `5. Keys, Payments, and Cancellation`,
    `Keys are held in Joka with a logged custody record. Rental income is paid directly by the tenant to the owner's verified bank or NRO account. Either party may end this service with 30 days written notice. The onboarding fee is payable once per flat and is not a deposit.`,
    ``,
    `6. Electronic Acceptance`,
    `By typing your full name and confirming below, you authorise Ibhan Property Management to initiate onboarding once every owner has signed and the onboarding fee is verified.`,
  ]
    .filter((line, i, arr) => !(line === `` && arr[i - 1] === ``))
    .join("\n");
}

function mapRow(row: Record<string, unknown>): AgreementRecord {
  return {
    id: Number(row.id),
    referenceId: String(row.reference_id),
    leadId: row.lead_id ? Number(row.lead_id) : null,
    propertyId: row.property_id ? Number(row.property_id) : null,
    applicationId: row.application_id ? Number(row.application_id) : null,
    templateType: String(row.template_type) as AgreementTemplateType,
    templateVersion: String(row.template_version || "v1.0"),
    customerName: String(row.customer_name),
    customerEmail: String(row.customer_email || ""),
    customerPhone: String(row.customer_phone),
    propertySummary: String(row.property_summary),
    monthlyFee: Number(row.monthly_fee || 0),
    securityDeposit: Number(row.security_deposit || 0),
    renderedBody: String(row.rendered_body),
    documentHash: String(row.document_hash),
    signToken: String(row.sign_token),
    tokenExpiresAt: String(row.token_expires_at || ""),
    status: String(row.status) as AgreementRecord["status"],
    onboardingFeeInr: Number(row.onboarding_fee_inr || 0),
    repairApprovalLimitInr: Number(row.repair_approval_limit_inr || 0),
    signedByName: String(row.signed_by_name || ""),
    signedIp: String(row.signed_ip || ""),
    signedAt: String(row.signed_at || ""),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export const agreementsRepository = {
  issueAgreement(input: {
    leadId?: number | null;
    propertyId?: number | null;
    applicationId?: number | null;
    templateType: AgreementTemplateType;
    customerName: string;
    customerEmail?: string;
    customerPhone: string;
    propertySummary: string;
    monthlyFee: number;
    securityDeposit?: number;
    actorEmail: string;
    /** Property management only: flats and fees frozen into the mandate. */
    flatSchedule?: FlatScheduleRow[];
    /** Property management only: other title holders who must also sign. */
    coOwners?: Array<{ fullName: string; email: string; phone?: string }>;
    /** Property management only: per-job repair limit the owner agrees to (0 to the rule maximum). */
    repairApprovalLimitInr?: number;
  }): AgreementRecord {
    const db = getDb();
    const nowIso = new Date().toISOString();
    const tokenExpiresAt = new Date(Date.now() + 14 * 86_400_000).toISOString();
    const referenceId = generateReferenceId("IBH-AGR");
    const signToken = randomBytes(24).toString("hex");

    let resolvedApplicationId = input.applicationId ?? null;
    let resolvedMonthly = Math.max(0, Math.round(Number(input.monthlyFee || 0)));
    let resolvedDeposit = Math.max(0, Math.round(Number(input.securityDeposit || 0)));

    if (input.templateType === "leave_and_license" && input.leadId) {
      const listing = db.prepare(`
        SELECT a.id AS application_id, l.id, l.monthly_rent, l.security_deposit
        FROM rental_applications a
        JOIN rental_listings l ON l.id = a.listing_id
        WHERE a.lead_id = ?
        ORDER BY a.status = 'owner_approved' DESC, a.id DESC LIMIT 1
      `).get(input.leadId) as
        | { application_id?: number; id?: number; monthly_rent?: number; security_deposit?: number }
        | undefined;
      if (!resolvedApplicationId && listing?.application_id) {
        resolvedApplicationId = Number(listing.application_id);
      }
      const offer = db.prepare(`
        SELECT proposed_rent, proposed_deposit FROM rental_offers
        WHERE lead_id = ? AND listing_id = ? AND status = 'accepted' ORDER BY id DESC LIMIT 1
      `).get(input.leadId, listing?.id ?? null);
      resolvedMonthly = Number(offer?.proposed_rent) || resolvedMonthly || Number(listing?.monthly_rent || 0);
      resolvedDeposit = Number(offer?.proposed_deposit) || resolvedDeposit || Number(listing?.security_deposit || 0);
      if (resolvedDeposit === 0) {
        resolvedDeposit = resolvedMonthly;
      }
    }

    // Supersede any prior unsigned contracts of the same template type for this lead
    if (input.leadId) {
      const priorIssued = db
        .prepare(
          `SELECT id, reference_id FROM agreements
           WHERE lead_id = ? AND template_type = ? AND status IN ('issued', 'partially_signed')`
        )
        .all(input.leadId, input.templateType) as Array<{ id: number; reference_id: string }>;
      if (priorIssued.length > 0) {
        db.prepare(
          `UPDATE agreements
           SET status = 'voided', updated_at = ?
           WHERE lead_id = ? AND template_type = ? AND status IN ('issued', 'partially_signed')`
        ).run(nowIso, input.leadId, input.templateType);
        const cancelJobStmt = db.prepare(
          `UPDATE automation_jobs
           SET status = 'cancelled', updated_at = ?
           WHERE entity_id = ? AND status IN ('pending', 'retrying')`
        );
        for (const p of priorIssued) {
          cancelJobStmt.run(nowIso, p.reference_id);
        }
      }
    }

    const isPm = input.templateType === "property_management";
    const flatSchedule = isPm ? input.flatSchedule ?? [] : [];
    const coOwners = isPm
      ? (input.coOwners ?? [])
          .map((c) => ({
            fullName: c.fullName.trim().slice(0, 120),
            email: c.email.trim().toLowerCase().slice(0, 160),
            phone: (c.phone || "").trim().slice(0, 40),
          }))
          .filter((c) => c.fullName && c.email)
      : [];
    const onboardingFeeInr = flatSchedule.reduce((sum, row) => sum + row.feeInr, 0);
    const repairApprovalLimitInr = isPm
      ? Math.min(
          BUSINESS_RULES.repairs.maxOwnerApprovalLimitInr,
          Math.max(0, Math.round(Number(input.repairApprovalLimitInr || 0)))
        )
      : 0;
    const renderedBody = renderTemplate({
      templateType: input.templateType,
      referenceId,
      customerName: input.customerName.trim(),
      propertySummary: input.propertySummary.trim(),
      monthlyFee: resolvedMonthly,
      securityDeposit: resolvedDeposit,
      coOwnerNames: coOwners.map((c) => c.fullName),
      flatSchedule,
      repairApprovalLimitInr,
    });
    const documentHash = createHash("sha256").update(renderedBody).digest("hex");

    const info = db
      .prepare(
        `INSERT INTO agreements (
           reference_id, lead_id, property_id, application_id, template_type, template_version,
           customer_name, customer_email, customer_phone, property_summary,
           monthly_fee, security_deposit, rendered_body, document_hash, sign_token, token_expires_at, status,
           signed_by_name, signed_ip, signed_at, created_at, updated_at, onboarding_fee_inr,
           repair_approval_limit_inr
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'issued', '', '', '', ?, ?, ?, ?)`
      )
      .run(
        referenceId,
        input.leadId ?? null,
        input.propertyId ?? null,
        resolvedApplicationId,
        input.templateType,
        flatSchedule.length || coOwners.length || repairApprovalLimitInr ? "v1.1" : "v1.0",
        input.customerName.trim().slice(0, 120),
        (input.customerEmail || "").trim().toLowerCase().slice(0, 160),
        input.customerPhone.trim().slice(0, 40),
        input.propertySummary.trim().slice(0, 240),
        resolvedMonthly,
        resolvedDeposit,
        renderedBody,
        documentHash,
        signToken,
        tokenExpiresAt,
        nowIso,
        nowIso,
        onboardingFeeInr,
        repairApprovalLimitInr
      );
    const agreementId = Number(info.lastInsertRowid);

    const insertFlat = db.prepare(
      `INSERT INTO agreement_properties (agreement_id, lead_flat_id, flat_label, scope, carpet_area_sqft, fee_inr)
       VALUES (?, ?, ?, ?, ?, ?)`
    );
    for (const row of flatSchedule) {
      insertFlat.run(agreementId, row.leadFlatId, row.label, row.scope, row.carpetAreaSqft, row.feeInr);
    }
    const insertSigner = db.prepare(
      `INSERT INTO agreement_signers (agreement_id, full_name, email, phone, signer_role, sign_token, created_at)
       VALUES (?, ?, ?, ?, 'co_owner', ?, ?)`
    );
    for (const coOwner of coOwners) {
      const coToken = randomBytes(24).toString("hex");
      insertSigner.run(agreementId, coOwner.fullName, coOwner.email, coOwner.phone, coToken, nowIso);
      enqueueAutomationJob({
        idempotencyKey: `agr-issue:${referenceId}:${coOwner.email}`,
        eventType: "agreement_issued",
        entityId: referenceId,
        channel: "email",
        recipient: coOwner.email,
        payload: {
          subject: `Your Ibhan agreement is ready to review (${referenceId})`,
          text: [
            `Hello ${coOwner.fullName},`,
            `${input.customerName.trim()} has asked Ibhan to manage a flat you own jointly. As a co-owner, your signature is needed too.`,
            `Review and sign securely here: ${SITE_CONFIG.siteUrl}/agreements/sign/${encodeURIComponent(coToken)}`,
            `Warm regards,`,
            SITE_CONFIG.brandName,
          ].join("\n"),
        },
      });
    }

    recordSecurityEvent({
      eventType: "admin_mutation",
      actor: input.actorEmail,
      target: `agreement:${referenceId}`,
      details: `Issued ${input.templateType} (hash ${documentHash.slice(0, 12)}, ${flatSchedule.length} flat(s), ${coOwners.length} co-owner(s))`,
    });

    if (input.leadId) {
      db.prepare(
        `INSERT INTO crm_lead_activities (lead_id, actor, activity_type, summary, details_json, created_at)
         VALUES (?, ?, 'agreement_issued', ?, ?, ?)`
      ).run(
        input.leadId,
        input.actorEmail,
        `Agreement ${referenceId} issued for digital acceptance`,
        JSON.stringify({ referenceId, templateType: input.templateType }),
        nowIso
      );
      db.prepare(
        `UPDATE crm_leads
         SET stage = CASE WHEN stage IN ('new', 'contacted', 'qualified', 'inspection_scheduled') THEN 'proposal_sent' ELSE stage END,
             rental_stage = CASE WHEN ? = 'leave_and_license' THEN 'agreement_payment_pending' ELSE rental_stage END,
             updated_at = ?
         WHERE id = ?`
      ).run(input.templateType, nowIso, input.leadId);
    }

    if (input.customerEmail?.trim()) {
      const signUrl = `${SITE_CONFIG.siteUrl}/agreements/sign/${encodeURIComponent(signToken)}`;
      enqueueAutomationJob({
        idempotencyKey: `agr-issue:${referenceId}`,
        eventType: "agreement_issued",
        entityId: referenceId,
        channel: "email",
        recipient: input.customerEmail.trim().toLowerCase(),
        payload: {
          subject: `Your Ibhan agreement is ready to review (${referenceId})`,
          text: [
            `Hello ${input.customerName.trim()},`,
            `Your agreement for ${input.propertySummary.trim()} is ready for your review and digital acceptance.`,
            `Review and sign securely here: ${signUrl}`,
            `Warm regards,`,
            SITE_CONFIG.brandName,
          ].join("\n"),
        },
      });
    }

    return this.getById(agreementId)!;
  },

  listFlats(agreementId: number) {
    return getDb()
      .prepare("SELECT * FROM agreement_properties WHERE agreement_id = ? ORDER BY id ASC")
      .all(agreementId)
      .map((r) => ({
        leadFlatId: r.lead_flat_id ? Number(r.lead_flat_id) : null,
        label: String(r.flat_label),
        scope: String(r.scope),
        carpetAreaSqft: Number(r.carpet_area_sqft),
        feeInr: Number(r.fee_inr),
      }));
  },

  listSigners(agreementId: number) {
    return getDb()
      .prepare("SELECT * FROM agreement_signers WHERE agreement_id = ? ORDER BY id ASC")
      .all(agreementId)
      .map((r) => ({
        id: Number(r.id),
        fullName: String(r.full_name),
        email: String(r.email),
        phone: String(r.phone || ""),
        signedAt: String(r.signed_at || ""),
      }));
  },

  /** Staff view: co-owner signing links, which staff may share like the primary link. */
  listSignersForStaff(agreementId: number) {
    return getDb()
      .prepare("SELECT id, full_name, email, sign_token, signed_at FROM agreement_signers WHERE agreement_id = ? ORDER BY id ASC")
      .all(agreementId)
      .map((r) => ({
        id: Number(r.id),
        fullName: String(r.full_name),
        email: String(r.email),
        signToken: String(r.sign_token),
        signedAt: String(r.signed_at || ""),
      }));
  },

  /** Finds the agreement for a primary or co-owner signing link. */
  resolveSignToken(token: string): { agreement: AgreementRecord; signerId: number | null } | null {
    const primary = this.getBySignToken(token);
    if (primary) return { agreement: primary, signerId: null };
    if (!token.trim()) return null;
    const row = getDb()
      .prepare("SELECT id, agreement_id FROM agreement_signers WHERE sign_token = ? LIMIT 1")
      .get(token.trim());
    if (!row) return null;
    const agreement = this.getById(Number(row.agreement_id));
    return agreement ? { agreement, signerId: Number(row.id) } : null;
  },

  getById(id: number): AgreementRecord | null {
    const db = getDb();
    const row = db.prepare("SELECT * FROM agreements WHERE id = ? LIMIT 1").get(id);
    return row ? mapRow(row) : null;
  },

  getBySignToken(token: string): AgreementRecord | null {
    if (!token.trim()) return null;
    const db = getDb();
    const row = db
      .prepare("SELECT * FROM agreements WHERE sign_token = ? LIMIT 1")
      .get(token.trim());
    return row ? mapRow(row) : null;
  },

  listAll(): AgreementRecord[] {
    const db = getDb();
    return db
      .prepare("SELECT * FROM agreements ORDER BY id DESC LIMIT 100")
      .all()
      .map(mapRow);
  },

  signByToken(
    token: string,
    signerName: string,
    signedIp: string
  ):
    | { ok: true; agreement: AgreementRecord; payment: PaymentRecord | null }
    | { ok: false; error: string } {
    const resolved = this.resolveSignToken(token);
    if (!resolved) {
      return { ok: false, error: "We could not find an agreement for this link." };
    }
    const existing = resolved.agreement;
    if (existing.status === "voided") {
      return { ok: false, error: "This agreement is no longer active." };
    }
    const db = getDb();
    const latestPayment = () => {
      const payRow = db
        .prepare("SELECT id FROM payments WHERE agreement_id = ? ORDER BY id DESC LIMIT 1")
        .get(existing.id);
      return payRow ? paymentsRepository.getById(Number(payRow.id)) : null;
    };
    const alreadySigned =
      resolved.signerId === null
        ? Boolean(existing.signedAt)
        : Boolean(db.prepare("SELECT signed_at FROM agreement_signers WHERE id = ?").get(resolved.signerId)?.signed_at);
    if (existing.status === "signed" || alreadySigned) {
      return { ok: true, agreement: existing, payment: latestPayment() };
    }

    const nowIso = new Date().toISOString();
    if (existing.tokenExpiresAt && existing.tokenExpiresAt < nowIso) {
      return {
        ok: false,
        error:
          "This signing link has expired. Please ask your Ibhan coordinator to issue a fresh signing link.",
      };
    }

    const cleanSigner = signerName.trim();
    if (cleanSigner.length < 2) {
      return { ok: false, error: "Please type your full name to sign the agreement." };
    }

    if (resolved.signerId === null) {
      db.prepare(
        `UPDATE agreements SET signed_by_name = ?, signed_ip = ?, signed_at = ?, updated_at = ? WHERE id = ?`
      ).run(cleanSigner.slice(0, 120), signedIp.slice(0, 64), nowIso, nowIso, existing.id);
    } else {
      db.prepare(
        `UPDATE agreement_signers SET signed_name = ?, signed_ip = ?, signed_at = ? WHERE id = ?`
      ).run(cleanSigner.slice(0, 120), signedIp.slice(0, 64), nowIso, resolved.signerId);
    }

    const primarySigned = Boolean(
      db.prepare("SELECT signed_at FROM agreements WHERE id = ?").get(existing.id)?.signed_at
    );
    const unsignedCoOwners = Number(
      db
        .prepare("SELECT COUNT(*) AS n FROM agreement_signers WHERE agreement_id = ? AND signed_at = ''")
        .get(existing.id)?.n || 0
    );
    const fullySigned = primarySigned && unsignedCoOwners === 0;
    db.prepare("UPDATE agreements SET status = ?, updated_at = ? WHERE id = ?").run(
      fullySigned ? "signed" : "partially_signed",
      nowIso,
      existing.id
    );

    if (existing.leadId) {
      db.prepare(
        `INSERT INTO crm_lead_activities (lead_id, actor, activity_type, summary, details_json, created_at)
         VALUES (?, 'customer:sign', 'agreement_signed', ?, ?, ?)`
      ).run(
        existing.leadId,
        fullySigned
          ? `Agreement ${existing.referenceId} digitally signed by ${cleanSigner}`
          : `Agreement ${existing.referenceId} signed by ${cleanSigner}; waiting for ${unsignedCoOwners + (primarySigned ? 0 : 1)} more signature(s)`,
        JSON.stringify({ documentHash: existing.documentHash, signedAt: nowIso }),
        nowIso
      );
    }

    if (!fullySigned) {
      return { ok: true, agreement: this.getById(existing.id)!, payment: null };
    }

    const paymentAmount =
      existing.templateType === "leave_and_license"
        ? existing.securityDeposit > 0
          ? existing.securityDeposit
          : existing.monthlyFee
        : existing.onboardingFeeInr > 0
          ? existing.onboardingFeeInr
          : existing.monthlyFee;

    const payment =
      paymentAmount > 0
        ? paymentsRepository.createPaymentRequest({
            agreementId: existing.id,
            leadId: existing.leadId,
            propertyId: existing.propertyId,
            purpose:
              existing.templateType === "leave_and_license"
                ? "security_deposit"
                : "onboarding_fee",
            amountInr: paymentAmount,
            customerEmail: existing.customerEmail,
            customerName: existing.customerName,
          })
        : null;

    return {
      ok: true,
      agreement: this.getById(existing.id)!,
      payment,
    };
  },
};
