import { readJson } from "@/lib/api/readJson";
import { requireAdminApi, requireAdminMutationApi } from "@/lib/auth/session";
import {
  PAYMENT_PURPOSES,
  paymentsRepository,
  type PaymentPurpose,
} from "@/lib/repositories/paymentsRepository";
import { NextResponse } from "next/server";

export async function GET() {
  const auth = await requireAdminApi();
  if (auth.errorResponse) return auth.errorResponse;
  return NextResponse.json({ ok: true, payments: paymentsRepository.listAll() });
}

export async function POST(request: Request) {
  const auth = await requireAdminMutationApi(request);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = (await readJson(request)) as {
      agreementId?: number;
      leadId?: number;
      propertyId?: number;
      purpose?: PaymentPurpose;
      amountInr?: number;
      customerEmail?: string;
      customerName?: string;
    };

    const purpose = body.purpose || "onboarding_fee";
    if (!PAYMENT_PURPOSES.includes(purpose) || !body.amountInr || Number(body.amountInr) <= 0) {
      return NextResponse.json(
        { ok: false, error: "Enter a valid payment purpose and positive INR amount." },
        { status: 400 }
      );
    }

    const payment = paymentsRepository.createPaymentRequest({
      agreementId: body.agreementId ? Number(body.agreementId) : null,
      leadId: body.leadId ? Number(body.leadId) : null,
      propertyId: body.propertyId ? Number(body.propertyId) : null,
      purpose,
      amountInr: Number(body.amountInr),
      customerEmail: body.customerEmail,
      customerName: body.customerName,
    });

    return NextResponse.json({ ok: true, payment }, { status: 201 });
  } catch {
    return NextResponse.json({ ok: false, error: "Could not create payment request." }, { status: 500 });
  }
}
