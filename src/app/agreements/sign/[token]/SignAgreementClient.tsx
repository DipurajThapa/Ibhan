"use client";

import { postJson } from "@/lib/api/postJson";
import { CheckCircle2, FileText } from "lucide-react";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";

interface AgreementView {
  referenceId: string;
  templateType: string;
  templateVersion: string;
  customerName: string;
  propertySummary: string;
  monthlyFee: number;
  renderedBody: string;
  documentHash: string;
  status: "issued" | "signed" | "voided";
  agreementStatus?: "issued" | "partially_signed" | "signed" | "voided";
  waitingForSignatures?: number;
  signedByName: string;
  signedAt: string;
}

export function SignAgreementClient({ token }: { token: string }) {
  const [agreement, setAgreement] = useState<AgreementView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [signerName, setSignerName] = useState("");
  const [consent, setConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [paymentToken, setPaymentToken] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch(`/api/agreements/sign?token=${encodeURIComponent(token)}`)
      .then((res) => res.json())
      .then((data: { ok?: boolean; agreement?: AgreementView; error?: string }) => {
        if (!active) return;
        if (data.ok && data.agreement) {
          setAgreement(data.agreement);
          setSignerName(data.agreement.customerName);
        } else {
          setError(data.error || "Agreement link was not found.");
        }
      })
      .catch(() => {
        if (active) setError("Could not load this agreement right now.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token]);

  async function handleSign(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const reply = await postJson<{
        ok: true;
        agreement: Partial<AgreementView>;
        paymentToken: string | null;
      }>(
        "/api/agreements/sign",
        { token, signerName, consent },
        "Could not record your signature."
      );
      // The POST reply carries the whole agreement's status, not this signer's.
      const overallStatus = (reply.agreement as { status?: string }).status as AgreementView["agreementStatus"];
      setAgreement((prev) =>
        prev
          ? {
              ...prev,
              status: "signed",
              agreementStatus: overallStatus,
              waitingForSignatures: overallStatus === "partially_signed" ? 1 : 0,
              signedByName: signerName,
              signedAt: reply.agreement.signedAt || new Date().toISOString(),
            }
          : prev
      );
      setPaymentToken(reply.paymentToken);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not sign right now.");
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="rounded-[12px] border border-[#DDD9D0] bg-[#FFFFFF] p-6 text-base text-[#5C635A]">
        Loading your agreement...
      </div>
    );
  }

  if (!agreement) {
    return (
      <div className="rounded-[12px] border border-[#B5453A] bg-[#F8ECEB] p-6 text-base text-[#92352C]">
        {error || "Agreement not found."}
      </div>
    );
  }

  return (
    <div className="space-y-6 rounded-[12px] border border-[#DDD9D0] bg-[#FFFFFF] p-6 sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#DDD9D0] pb-5">
        <div className="flex items-start gap-3">
          <FileText className="mt-1 h-5 w-5 text-[#3D5266]" aria-hidden="true" />
          <div>
            <p className="type-eyebrow text-[#3D5266]">
              {agreement.referenceId} · {agreement.templateVersion}
            </p>
            <h2 className="mt-1 text-2xl font-semibold text-[#262924]">
              {agreement.propertySummary}
            </h2>
          </div>
        </div>
        <span className="rounded-full bg-[#EEF1F4] px-3.5 py-1 text-xs font-semibold capitalize text-[#3D5266]">
          {agreement.status}
        </span>
      </div>

      <pre className="whitespace-pre-wrap break-words rounded-[10px] border border-[#DDD9D0] bg-[#F5F3EE]/60 p-5 font-sans text-sm leading-[1.7] text-[#1E211D]">
        {agreement.renderedBody}
      </pre>

      <p className="break-words text-xs text-[#5C635A]">
        Document SHA-256 fingerprint:{" "}
        <code className="type-figure break-all">{agreement.documentHash}</code>
      </p>

      {agreement.status === "signed" ? (
        <div
          data-testid="agreement-signed-banner"
          className="rounded-[12px] border border-[#3D7A5A]/40 bg-[#ECF2EE] p-5"
        >
          <div className="flex items-start gap-3">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#2F6248]" aria-hidden="true" />
            <div>
              <h3 className="text-lg font-semibold text-[#262924]">
                Signed by {agreement.signedByName}
              </h3>
              <p className="mt-1 text-sm text-[#1E211D]">
                Your electronic acceptance has been recorded and locked with its document hash.
              </p>
              {agreement.agreementStatus === "partially_signed" && (
                <p data-testid="agreement-waiting-co-owners" className="mt-2 text-sm text-[#7A4B0E]">
                  This agreement takes effect once every owner named in it has signed. We will
                  send the payment link when the last signature is in.
                </p>
              )}
              {paymentToken && (
                <Link href={`/payments/${paymentToken}`} className="btn btn-dark mt-4">
                  Proceed to UPI payment
                </Link>
              )}
            </div>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSign} className="space-y-4 border-t border-[#DDD9D0] pt-5">
          <div>
            <label htmlFor="signer-name" className="field-label">
              Type your full name to sign electronically
            </label>
            <input
              id="signer-name"
              required
              value={signerName}
              onChange={(e) => setSignerName(e.target.value)}
              className="field max-w-md"
            />
          </div>

          <label className="flex min-h-[44px] cursor-pointer items-center gap-3 text-sm text-[#1E211D]">
            <input
              id="signer-consent"
              type="checkbox"
              required
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
              className="h-5 w-5 shrink-0 accent-[#3D5266]"
            />
            <span>
              I have read this agreement and confirm my electronic acceptance under the Information Technology Act, 2000.
            </span>
          </label>

          {error && (
            <p role="alert" className="rounded-[8px] border border-[#B5453A] bg-[#F8ECEB] px-4 py-3 text-sm text-[#92352C]">
              {error}
            </p>
          )}

          <button type="submit" disabled={submitting} className="btn btn-brass">
            {submitting ? "Recording signature..." : "Accept and sign agreement"}
          </button>
        </form>
      )}
    </div>
  );
}
