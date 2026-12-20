import { BUSINESS_RULES } from "@/lib/rules/businessRules";
import { getDb, inTransaction } from "@/lib/db/client";
import { readJson } from "@/lib/api/readJson";
import { requireAdminApi, requireAdminMutationApi } from "@/lib/auth/session";
import {
  AGREEMENT_TEMPLATE_TYPES,
  agreementsRepository,
  type AgreementTemplateType,
} from "@/lib/repositories/agreementsRepository";
import { leadFlatsRepository } from "@/lib/repositories/leadFlatsRepository";
import { NextResponse } from "next/server";

export async function GET() {
  const auth = await requireAdminApi();
  if (auth.errorResponse) return auth.errorResponse;
  return NextResponse.json({ ok: true, agreements: agreementsRepository.listAll() });
}

export async function POST(request: Request) {
  const auth = await requireAdminMutationApi(request);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = (await readJson(request)) as {
      applicationId?: number;
      leadId?: number;
      propertyId?: number;
      templateType?: AgreementTemplateType;
      customerName?: string;
      customerEmail?: string;
      customerPhone?: string;
      propertySummary?: string;
      monthlyFee?: number;
      securityDeposit?: number;
      coOwners?: Array<{ fullName?: string; email?: string; phone?: string }>;
      repairApprovalLimitInr?: number;
    };

    const templateType = body.templateType || "property_management";
    if (!AGREEMENT_TEMPLATE_TYPES.includes(templateType)) {
      return NextResponse.json({ ok: false, error: "Unsupported agreement template." }, { status: 400 });
    }
    if (body.applicationId !== undefined) {
      const db = getDb();
      const app = db.prepare(`
        SELECT a.id, a.applicant_email, a.applicant_name, a.applicant_phone, l.title, l.society
        FROM rental_applications a JOIN rental_listings l ON l.id = a.listing_id
        WHERE a.id = ? AND a.lead_id = ? AND a.status = 'owner_approved'
      `).get(Number(body.applicationId), Number(body.leadId));
      if (!app || templateType !== "leave_and_license") {
        return NextResponse.json({ ok: false, error: "Select an owner-approved application for this lead." }, { status: 409 });
      }
      const resolvedEmail = String(app.applicant_email || body.customerEmail || "").trim().toLowerCase();
      if (!resolvedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(resolvedEmail)) {
        return NextResponse.json({ ok: false, error: "Confirm a valid applicant email before issuing the signing link." }, { status: 400 });
      }
      if (!app.applicant_email) {
        db.prepare("UPDATE rental_applications SET applicant_email = ?, updated_at = ? WHERE id = ?").run(
          resolvedEmail,
          new Date().toISOString(),
          Number(body.applicationId)
        );
        if (body.leadId) {
          db.prepare("UPDATE crm_leads SET email = ?, updated_at = ? WHERE id = ? AND email = ''").run(
            resolvedEmail,
            new Date().toISOString(),
            Number(body.leadId)
          );
        }
      }
      body.customerEmail = resolvedEmail;
      body.customerName = String(app.applicant_name);
      body.customerPhone = String(app.applicant_phone);
      body.propertySummary = `${app.title}, ${app.society}`;
    }
    if (!body.customerName?.trim() || !body.customerPhone?.trim() || !body.propertySummary?.trim()) {
      return NextResponse.json(
        { ok: false, error: "Customer name, phone, and property details are required." },
        { status: 400 }
      );
    }

    // Property management mandate: flats listed on the lead are frozen into a fee schedule,
    // and every named co-owner must sign before it takes effect.
    const flatSchedule =
      templateType === "property_management" && body.leadId
        ? leadFlatsRepository.schedule(Number(body.leadId))
        : [];
    const rawCoOwners = templateType === "property_management" && Array.isArray(body.coOwners) ? body.coOwners : [];
    const coOwners: Array<{ fullName: string; email: string; phone: string }> = [];
    for (const c of rawCoOwners.slice(0, 6)) {
      const fullName = String(c?.fullName || "").trim();
      const email = String(c?.email || "").trim().toLowerCase();
      if (fullName.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return NextResponse.json(
          { ok: false, error: "Each co-owner needs a full name and a valid email address." },
          { status: 400 }
        );
      }
      coOwners.push({ fullName, email, phone: String(c?.phone || "").trim() });
    }

    // A per-job repair limit is part of the owner's signed terms, so it is agreed here or not at all.
    const repairLimitRaw = body.repairApprovalLimitInr ?? 0;
    const repairApprovalLimitInr = Number(repairLimitRaw);
    const maxLimit = BUSINESS_RULES.repairs.maxOwnerApprovalLimitInr;
    if (
      !Number.isInteger(repairApprovalLimitInr) ||
      repairApprovalLimitInr < 0 ||
      repairApprovalLimitInr > maxLimit ||
      (repairApprovalLimitInr > 0 && templateType !== "property_management")
    ) {
      return NextResponse.json(
        { ok: false, error: `Repair approval limit must be a whole number from 0 to ${maxLimit}, on a property management agreement.` },
        { status: 400 }
      );
    }

    const agreement = inTransaction(() => agreementsRepository.issueAgreement({
      leadId: body.leadId ? Number(body.leadId) : null,
      propertyId: body.propertyId ? Number(body.propertyId) : null,
      applicationId: body.applicationId ? Number(body.applicationId) : null,
      templateType,
      customerName: body.customerName!,
      customerEmail: body.customerEmail,
      customerPhone: body.customerPhone!,
      propertySummary: body.propertySummary!,
      monthlyFee: Number(body.monthlyFee || 0),
      securityDeposit:
        body.securityDeposit !== undefined ? Number(body.securityDeposit) : undefined,
      actorEmail: auth.user.email,
      flatSchedule,
      coOwners,
      repairApprovalLimitInr,
    }));

    return NextResponse.json(
      {
        ok: true,
        agreement,
        flats: agreementsRepository.listFlats(agreement.id),
        signers: agreementsRepository.listSignersForStaff(agreement.id),
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Failed to issue agreement:", error);
    return NextResponse.json({ ok: false, error: "Could not issue agreement." }, { status: 500 });
  }
}
