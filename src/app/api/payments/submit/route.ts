import { checkRateLimit } from "@/lib/api/rateLimit";
import { readJson } from "@/lib/api/readJson";
import { getDb } from "@/lib/db/client";
import { paymentsRepository } from "@/lib/repositories/paymentsRepository";
import { NextResponse } from "next/server";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const token = searchParams.get("token")?.trim() || "";
  const payment = paymentsRepository.getByToken(token);
  if (!payment) {
    return NextResponse.json(
      { ok: false, error: "We could not find a payment request for this link." },
      { status: 404 }
    );
  }

  const outstandingPayments: Array<{
    referenceId: string;
    purpose: string;
    amountInr: number;
    recipientType: string;
    status: string;
  }> = [];
  if (payment.leadId) {
    const db = getDb();
    const rows = db
      .prepare(
        `SELECT reference_id, purpose, amount_inr, recipient_type, status
         FROM payments
         WHERE lead_id = ? AND id != ? AND status != 'verified'
         ORDER BY id ASC`
      )
      .all(payment.leadId, payment.id);
    for (const r of rows) {
      outstandingPayments.push({
        referenceId: String(r.reference_id),
        purpose: String(r.purpose),
        amountInr: Number(r.amount_inr || 0),
        recipientType: String(r.recipient_type || "ibhan"),
        status: String(r.status),
      });
    }
  }

  return NextResponse.json({
    ok: true,
    payment: {
      referenceId: payment.referenceId,
      purpose: payment.purpose,
      recipientType: payment.recipientType,
      amountInr: payment.amountInr,
      upiVpa: payment.upiVpa,
      upiUri: payment.upiUri,
      customerUtr: payment.customerUtr,
      status: payment.status,
      receiptNumber: payment.receiptNumber,
      verifiedAt: payment.verifiedAt,
      notes: payment.notes,
      outstandingPayments,
    },
  });
}

export async function POST(request: Request) {
  const rate = checkRateLimit(request, "payment-utr", 15);
  if (!rate.allowed) {
    return NextResponse.json(
      { ok: false, error: "Too many attempts. Please wait a minute and try again." },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } }
    );
  }

  try {
    const body = (await readJson(request)) as { token?: string; utr?: string };
    const result = paymentsRepository.submitUtrByToken(
      String(body.token || ""),
      String(body.utr || "")
    );
    if (!result.ok) {
      return NextResponse.json(result, { status: 400 });
    }
    return NextResponse.json({ ok: true, payment: result.payment }, { status: 200 });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Could not save your transaction reference right now." },
      { status: 500 }
    );
  }
}
