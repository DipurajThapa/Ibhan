"use client";

import {
  JOKA_LEAD_LOCALITIES,
  type LeadWorkflowResult,
} from "@/lib/crm/types";
import { ArrowRight } from "lucide-react";
import { useState, type FormEvent } from "react";
import { LeadWorkflowReceipt, submitLeadPayload } from "./LeadSubmissionShell";

export function CoordinatorCallLeadForm() {
  const [meetingFormat, setMeetingFormat] = useState("WhatsApp Video Call");
  const [ownerLocation, setOwnerLocation] = useState<"kolkata" | "other-india" | "nri">("nri");
  const [timeSlot, setTimeSlot] = useState("Evening IST (5 pm – 7:30 pm)");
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
        leadType: "nri_consultation",
        persona: ownerLocation === "nri" ? "nri_owner" : "vacant_investor",
        sourcePage: "/about#book-coordinator",
        fullName,
        phone,
        email,
        locality,
        ownerLocation,
        whatsappConsent: true,
        metadata: {
          meetingFormat,
          preferredWindow: timeSlot,
        },
        website,
      });
      setResult(res);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not book coordinator call."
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
        testId="about-coordinator-receipt"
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
      data-testid="about-coordinator-form"
      className="space-y-4 rounded-[14px] border border-[#D8D3C7] bg-[#FFFFFF] p-6 sm:p-8"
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

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label
            htmlFor="coord-format"
            className="block text-xs font-semibold uppercase tracking-wider text-[#52564F]"
          >
            Call format
          </label>
          <select
            id="coord-format"
            value={meetingFormat}
            onChange={(e) => setMeetingFormat(e.target.value)}
            className="mt-1.5 min-h-[44px] w-full rounded-[8px] border border-[#D8D3C7] bg-[#FFFFFF] px-3 text-sm text-[#1E211D]"
          >
            <option value="WhatsApp Video Call">WhatsApp Video Call</option>
            <option value="Phone Call">Phone Call</option>
            <option value="In-Person in Joka">In-Person in Joka</option>
          </select>
        </div>

        <div>
          <label
            htmlFor="coord-owner-loc"
            className="block text-xs font-semibold uppercase tracking-wider text-[#52564F]"
          >
            Your time zone / base
          </label>
          <select
            id="coord-owner-loc"
            value={ownerLocation}
            onChange={(e) =>
              setOwnerLocation(
                e.target.value as "kolkata" | "other-india" | "nri"
              )
            }
            className="mt-1.5 min-h-[44px] w-full rounded-[8px] border border-[#D8D3C7] bg-[#FFFFFF] px-3 text-sm text-[#1E211D]"
          >
            <option value="nri">Abroad (NRI)</option>
            <option value="other-india">Outside Kolkata (India)</option>
            <option value="kolkata">Kolkata</option>
          </select>
        </div>

        <div>
          <label
            htmlFor="coord-slot"
            className="block text-xs font-semibold uppercase tracking-wider text-[#52564F]"
          >
            Preferred window
          </label>
          <select
            id="coord-slot"
            value={timeSlot}
            onChange={(e) => setTimeSlot(e.target.value)}
            className="mt-1.5 min-h-[44px] w-full rounded-[8px] border border-[#D8D3C7] bg-[#FFFFFF] px-3 text-sm text-[#1E211D]"
          >
            <option value="Morning IST (10 am – 1 pm)">
              Morning IST (10 am – 1 pm)
            </option>
            <option value="Afternoon IST (2 pm – 5 pm)">
              Afternoon IST (2 pm – 5 pm)
            </option>
            <option value="Evening IST (5 pm – 7:30 pm)">
              Evening IST (5 pm – 7:30 pm)
            </option>
          </select>
        </div>

        <div>
          <label
            htmlFor="coord-locality"
            className="block text-xs font-semibold uppercase tracking-wider text-[#52564F]"
          >
            Property community
          </label>
          <select
            id="coord-locality"
            value={locality}
            onChange={(e) => setLocality(e.target.value)}
            className="mt-1.5 min-h-[44px] w-full rounded-[8px] border border-[#D8D3C7] bg-[#FFFFFF] px-3 text-sm text-[#1E211D]"
          >
            {JOKA_LEAD_LOCALITIES.map((loc) => (
              <option key={loc} value={loc}>
                {loc}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <input
          type="text"
          required
          aria-label="Your name"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          placeholder="Your name"
          className="min-h-[44px] w-full rounded-[8px] border border-[#D8D3C7] px-3.5 text-sm text-[#1E211D]"
        />
        <input
          type="tel"
          required
          aria-label="Phone or WhatsApp number"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="Phone or WhatsApp (+91 / intl)"
          className="min-h-[44px] w-full rounded-[8px] border border-[#D8D3C7] px-3.5 text-sm text-[#1E211D]"
        />
        <input
          type="email"
          required
          aria-label="Email address"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Email address"
          className="min-h-[44px] w-full rounded-[8px] border border-[#D8D3C7] px-3.5 text-sm text-[#1E211D]"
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
        className="inline-flex min-h-[46px] items-center gap-2 rounded-full bg-[#262924] px-7 text-sm font-semibold text-[#FFFFFF] hover:bg-[#3D5266] disabled:opacity-60"
      >
        <span>
          {submitting
            ? "Scheduling..."
            : "Book 15-minute Joka coordinator call"}
        </span>
        <ArrowRight className="h-4 w-4" aria-hidden="true" />
      </button>
    </form>
  );
}
