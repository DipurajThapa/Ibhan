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
    if (!body.customerName?.trim() || !body.customerPhone?.trim() || !body.propertySummary?.trim()) {
      return NextResponse.json(
        { ok: false, error: "Customer name, phone, and property details are required." },
        { status: 400 }
      );
    }

    const agreement = agreementsRepository.issueAgreement({
      leadId: body.leadId ? Number(body.leadId) : null,
      propertyId: body.propertyId ? Number(body.propertyId) : null,
      templateType,
      customerName: body.customerName,
      customerEmail: body.customerEmail,
      customerPhone: body.customerPhone,
      propertySummary: body.propertySummary,
      monthlyFee: Number(body.monthlyFee || 0),
      securityDeposit:
        body.securityDeposit !== undefined ? Number(body.securityDeposit) : undefined,
      actorEmail: auth.user.email,
    });

    return NextResponse.json({ ok: true, agreement }, { status: 201 });
  } catch (error) {
    console.error("Failed to issue agreement:", error);
    return NextResponse.json({ ok: false, error: "Could not issue agreement." }, { status: 500 });
  }
}
