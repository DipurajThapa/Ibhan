"use client";

import { postJson } from "@/lib/api/postJson";
import { CheckCircle2, Clock } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";

interface PaymentView {
  referenceId: string;
  purpose: string;
  recipientType?: string;
  amountInr: number;
  upiVpa: string;
  upiUri: string;
  customerUtr: string;
  status: "requested" | "reference_submitted" | "verified" | "rejected";
  receiptNumber: string;
  verifiedAt: string;
  notes: string;
  outstandingPayments?: Array<{
    referenceId: string;
    purpose: string;
    amountInr: number;
    recipientType: string;
    status: string;
  }>;
}

export function PaymentCheckoutClient({ token }: { token: string }) {
  const [payment, setPayment] = useState<PaymentView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [utr, setUtr] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    fetch(`/api/payments/submit?token=${encodeURIComponent(token)}`)
      .then((res) => res.json())
      .then((data: { ok?: boolean; payment?: PaymentView; error?: string }) => {
        if (!active) return;
        if (data.ok && data.payment) {
          setPayment(data.payment);
          setUtr(data.payment.customerUtr || "");
        } else {
          setError(data.error || "Payment request not found.");
        }
      })
      .catch(() => {
        if (active) setError("Could not load payment details right now.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token]);

  async function handleSubmitUtr(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const reply = await postJson<{ ok: true; payment: PaymentView }>(
        "/api/payments/submit",
        { token, utr },
        "Could not save your transaction reference."
      );
      setPayment(reply.payment);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save reference.");
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="rounded-[12px] border border-[#DDD9D0] bg-[#FFFFFF] p-6 text-base text-[#5C635A]">
        Loading payment details...
      </div>
    );
  }

  if (!payment) {
    return (
      <div className="rounded-[12px] border border-[#B5453A] bg-[#F8ECEB] p-6 text-base text-[#92352C]">
        {error || "Payment link was not found."}
      </div>
    );
  }

  return (
    <div className="space-y-6 rounded-[12px] border border-[#DDD9D0] bg-[#FFFFFF] p-6 sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#DDD9D0] pb-5">
        <div>
          <p className="type-eyebrow text-[#3D5266]">
            {payment.purpose.replace(/_/g, " ")} · Reference {payment.referenceId}
          </p>
          <p className="type-figure mt-1 text-3xl font-bold text-[#262924]">
            ₹{payment.amountInr.toLocaleString("en-IN")}
          </p>
          <p className="mt-1 text-sm text-[#5C635A]">
            Payee: <strong className="text-[#262924]">{payment.recipientType === "owner" ? "Property Owner" : "Ibhan Property Management"}</strong>
          </p>
        </div>
        <span className="rounded-full bg-[#EEF1F4] px-3.5 py-1 text-xs font-semibold capitalize text-[#3D5266]">
          {payment.status.replace(/_/g, " ")}
        </span>
      </div>

      {payment.status === "verified" ? (
        <div
          data-testid="payment-receipt-banner"
          className="rounded-[12px] border border-[#3D7A5A]/40 bg-[#ECF2EE] p-5"
        >
          <div className="flex items-start gap-3">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#2F6248]" aria-hidden="true" />
            <div>
              <h2 className="text-lg font-semibold text-[#262924]">
                {payment.purpose.replace(/_/g, " ")} verified · Receipt {payment.receiptNumber}
              </h2>
              <p className="mt-1 text-sm text-[#1E211D]">
                UPI reference <span className="type-figure font-semibold">{payment.customerUtr}</span>{" "}
                for ₹{payment.amountInr.toLocaleString("en-IN")} has been confirmed against the bank statement.
                {(!payment.outstandingPayments || payment.outstandingPayments.length === 0) &&
                  " All requested payments on this file are settled."}
              </p>
              {payment.outstandingPayments && payment.outstandingPayments.length > 0 && (
                <div className="mt-3 rounded-[8px] border border-[#C9822B] bg-[#FAF2EA] p-3 text-xs text-[#7A4B0E]">
                  <p className="font-semibold">
                    Remaining amounts still pending before move-in or handover:
                  </p>
                  <ul className="mt-1 list-disc space-y-1 pl-4">
                    {payment.outstandingPayments.map((rem) => (
                      <li key={rem.referenceId}>
                        {rem.purpose.replace(/_/g, " ")} (₹{rem.amountInr.toLocaleString("en-IN")} to{" "}
                        {rem.recipientType === "owner" ? "Property Owner" : "Ibhan"}) ·{" "}
                        {rem.status.replace(/_/g, " ")} ({rem.referenceId})
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        <>
          {payment.status === "reference_submitted" && (
            <div className="flex items-start gap-3 rounded-[10px] border border-[#C9822B] bg-[#FAF2EA] p-4 text-sm text-[#7A4B0E]">
              <Clock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <p>
                We received your UPI reference{" "}
                <strong className="type-figure">{payment.customerUtr}</strong>. Our team is checking
                the bank statement and will send your official receipt once verified.
              </p>
            </div>
          )}

          {payment.status === "rejected" && (
            <div className="rounded-[10px] border border-[#B5453A] bg-[#F8ECEB] p-4 text-sm text-[#92352C]">
              Your earlier reference could not be matched. Enter the correct UTR below.
            </div>
          )}

          {payment.upiUri ? (
          <div className="rounded-[10px] border border-[#DDD9D0] bg-[#F5F3EE]/70 p-5">
            <p className="text-sm font-semibold text-[#262924]">Pay via any UPI app</p>
            <p className="mt-1 text-sm text-[#5C635A]">
              Send ₹{payment.amountInr.toLocaleString("en-IN")} to{" "}
              <strong className="text-[#262924]">{payment.upiVpa}</strong> with note{" "}
              <span className="type-figure">{payment.referenceId}</span>.
            </p>
            <a href={payment.upiUri} className="btn btn-outline mt-3">
              Open UPI app on phone
            </a>
          </div>

          ) : payment.status === "requested" ? (
            <p>Confirm the payee and account directly with your coordinator before transferring money. If already paid, submit your reference below.</p>
          ) : null}

          {payment.status !== "reference_submitted" && <form onSubmit={handleSubmitUtr} className="space-y-4">
            <div>
              <label htmlFor="payment-utr" className="field-label">
                Enter your UPI UTR or transaction reference
              </label>
              <input
                id="payment-utr"
                required
                value={utr}
                onChange={(e) => setUtr(e.target.value)}
                placeholder="e.g. 435198204112"
                className="field max-w-md"
              />
            </div>

            {error && (
              <p role="alert" className="rounded-[8px] border border-[#B5453A] bg-[#F8ECEB] px-4 py-3 text-sm text-[#92352C]">
                {error}
              </p>
            )}

            <button type="submit" disabled={submitting} className="btn btn-dark">
              {submitting ? "Submitting reference..." : "Submit UPI reference for verification"}
            </button>
          </form>}
        </>
      )}
    </div>
  );
}
