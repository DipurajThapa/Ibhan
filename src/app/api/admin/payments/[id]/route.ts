import { readJson } from "@/lib/api/readJson";
import { requireAdminMutationApi } from "@/lib/auth/session";
import { paymentsRepository } from "@/lib/repositories/paymentsRepository";
import { NextResponse } from "next/server";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminMutationApi(request);
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  const paymentId = Number(id);
  if (!Number.isInteger(paymentId) || paymentId <= 0) {
    return NextResponse.json({ ok: false, error: "Invalid payment ID." }, { status: 400 });
  }

  try {
    const body = (await readJson(request)) as {
      action?: "verify" | "reject";
      notes?: string;
    };

    const current = paymentsRepository.getById(paymentId);
    if (current?.status === "verified" && body.action === "reject") {
      return NextResponse.json({ ok: false, error: "A verified receipt cannot be rejected." }, { status: 409 });
    }
    if (body.action === "verify" && current && current.status !== "verified" &&
        (current.status !== "reference_submitted" || !current.customerUtr)) {
      return NextResponse.json({ ok: false, error: "A submitted transaction reference is required before verification." }, { status: 409 });
    }
    if (body.action === "verify") {
      const payment = paymentsRepository.verifyPayment(
        paymentId,
        auth.user.email,
        body.notes || ""
      );
      if (!payment) {
        return NextResponse.json({ ok: false, error: "Payment not found." }, { status: 404 });
      }
      return NextResponse.json({ ok: true, payment });
    }

    if (body.action === "reject") {
      const payment = paymentsRepository.rejectPayment(
        paymentId,
        auth.user.email,
        body.notes || "Transaction reference did not match bank statement"
      );
      if (!payment) {
        return NextResponse.json({ ok: false, error: "Payment not found." }, { status: 404 });
      }
      return NextResponse.json({ ok: true, payment });
    }

    return NextResponse.json({ ok: false, error: "Unsupported payment action." }, { status: 400 });
  } catch {
    return NextResponse.json({ ok: false, error: "Could not update payment." }, { status: 500 });
  }
}
