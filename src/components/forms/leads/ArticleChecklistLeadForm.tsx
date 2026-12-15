"use client";

import {
  JOKA_LEAD_LOCALITIES,
  type LeadWorkflowResult,
} from "@/lib/crm/types";
import { ArrowRight } from "lucide-react";
import { useState, type FormEvent } from "react";
import { LeadWorkflowReceipt, submitLeadPayload } from "./LeadSubmissionShell";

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
        whatsappConsent: true,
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

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <select
          aria-label="Joka community"
          value={locality}
          onChange={(e) => setLocality(e.target.value)}
          className="min-h-[42px] w-full rounded-[8px] border border-[#D8D3C7] bg-[#FFFFFF] px-3 text-sm text-[#1E211D]"
        >
          {JOKA_LEAD_LOCALITIES.map((loc) => (
            <option key={loc} value={loc}>
              {loc}
            </option>
          ))}
        </select>

        <input
          type="text"
          required
          aria-label="Your name"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          placeholder="Your name"
          className="min-h-[42px] w-full rounded-[8px] border border-[#D8D3C7] px-3 text-sm text-[#1E211D]"
        />

        <input
          type="tel"
          required
          aria-label="WhatsApp or mobile number"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="WhatsApp number"
          className="min-h-[42px] w-full rounded-[8px] border border-[#D8D3C7] px-3 text-sm text-[#1E211D]"
        />

        <input
          type="email"
          aria-label="Optional email address"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Email (optional)"
          className="min-h-[42px] w-full rounded-[8px] border border-[#D8D3C7] px-3 text-sm text-[#1E211D]"
        />
      </div>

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
