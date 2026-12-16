"use client";

import {
  JOKA_LEAD_LOCALITIES,
  type LeadWorkflowResult,
} from "@/lib/crm/types";
import { ArrowRight } from "lucide-react";
import { useState, type FormEvent } from "react";
import { LeadWorkflowReceipt, submitLeadPayload } from "./LeadSubmissionShell";
import { WhatsAppConsentField } from "./WhatsAppConsentField";

interface ArticleChecklistLeadFormProps {
  articleSlug: string;
  articleTitle: string;
}

export function ArticleChecklistLeadForm({
  articleSlug,
  articleTitle,
}: ArticleChecklistLeadFormProps) {
  const [locality, setLocality] = useState<string>(JOKA_LEAD_LOCALITIES[0]);
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [whatsappConsent, setWhatsappConsent] = useState(false);
  const [website, setWebsite] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<LeadWorkflowResult | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const res = await submitLeadPayload({
        leadType: "blog_checklist_lead",
        persona: "vacant_investor",
        sourcePage: `blog:${articleSlug}`,
        fullName,
        phone,
        email,
        locality,
        whatsappConsent,
        metadata: {
          articleSlug,
          articleTitle,
        },
        website,
      });
      setResult(res);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not send checklist request."
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (result) {
    return (
      <LeadWorkflowReceipt
        result={result}
        recipientName={fullName}
        testId="blog-checklist-receipt"
        onReset={() => {
          setResult(null);
          setFullName("");
          setPhone("");
          setWhatsappConsent(false);
          setEmail("");
        }}
      />
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      data-testid="blog-checklist-form"
      className="mt-6 space-y-3 border-t border-[#EAE6DD] pt-6"
    >
      <div className="hidden" aria-hidden="true">
        <input
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={website}
          onChange={(e) => setWebsite(e.target.value)}
        />
      </div>

      <p className="text-sm font-semibold text-[#262924]">
        Get this checklist tailored to your society on WhatsApp
      </p>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="field-label">
          Society or area
          <select
            value={locality}
            onChange={(e) => setLocality(e.target.value)}
            className="field"
          >
            {JOKA_LEAD_LOCALITIES.map((loc) => (
              <option key={loc} value={loc}>
                {loc}
              </option>
            ))}
          </select>
        </label>

        <label className="field-label">
          Your name
          <input
            type="text"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Your name"
            className="field"
          />
        </label>

        <label className="field-label">
          Mobile number
          <input
            type="tel"
            required
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="WhatsApp number"
            className="field"
          />
        </label>

        <label className="field-label">
          Email (optional)
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="field"
          />
        </label>
      </div>

      <WhatsAppConsentField
        checked={whatsappConsent}
        onChange={setWhatsappConsent}
        required
        label="Send me the checklist on WhatsApp"
      />

      {error && (
        <p role="alert" className="text-sm font-medium text-[#8F2D22]">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#3D5266] px-5 text-sm font-semibold text-[#FFFFFF] hover:bg-[#262924] disabled:opacity-60"
      >
        <span>
          {submitting ? "Sending..." : "Request tailored WhatsApp checklist"}
        </span>
        <ArrowRight className="h-4 w-4" aria-hidden="true" />
      </button>
    </form>
  );
}
