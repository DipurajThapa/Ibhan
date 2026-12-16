import { getDb, inTransaction } from "@/lib/db/client";
import { readJson } from "@/lib/api/readJson";
import { requireAdminApi, requireAdminMutationApi } from "@/lib/auth/session";
import {
  AGREEMENT_TEMPLATE_TYPES,
  agreementsRepository,
  type AgreementTemplateType,
} from "@/lib/repositories/agreementsRepository";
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
    }));

    return NextResponse.json({ ok: true, agreement }, { status: 201 });
  } catch (error) {
    console.error("Failed to issue agreement:", error);
    return NextResponse.json({ ok: false, error: "Could not issue agreement." }, { status: 500 });
  }
}
