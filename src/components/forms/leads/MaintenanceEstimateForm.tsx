"use client";

import {
  JOKA_LEAD_LOCALITIES,
  type LeadWorkflowResult,
} from "@/lib/crm/types";
import { ArrowRight } from "lucide-react";
import { useState, type FormEvent } from "react";
import { LeadWorkflowReceipt, submitLeadPayload } from "./LeadSubmissionShell";

export function MaintenanceEstimateForm() {
  const [workCategory, setWorkCategory] = useState("Pre-Monsoon Waterproofing & Drains");
  const [urgency, setUrgency] = useState<"routine" | "urgent">("routine");
  const [locality, setLocality] = useState<string>(JOKA_LEAD_LOCALITIES[0]);
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [notes, setNotes] = useState("");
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
        leadType: "maintenance_estimate",
        persona: "maintenance_owner",
        sourcePage: "/property-management#maintenance",
        fullName,
        phone,
        locality,
        urgency,
        whatsappConsent: true,
        notes,
        metadata: {
          workCategory,
          urgency,
        },
        website,
      });
      setResult(res);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not send repair request."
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
        testId="pm-maintenance-lead-receipt"
        onReset={() => {
          setResult(null);
          setFullName("");
          setPhone("");
          setNotes("");
        }}
      />
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      data-testid="pm-maintenance-lead-form"
      className="space-y-4 rounded-[12px] border border-[#DDD9D0] bg-[#FFFFFF] p-6"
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

      <div>
        <p className="type-eyebrow text-[#5B7186]">Written Repair Quote</p>
        <h3 className="mt-1 text-lg font-semibold text-[#262924]">
          Book a diagnostic visit before approving work
        </h3>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div>
          <label
            htmlFor="maint-work"
            className="block text-xs font-medium text-[#52564F]"
          >
            Trade / inspection
          </label>
          <select
            id="maint-work"
            value={workCategory}
            onChange={(e) => setWorkCategory(e.target.value)}
            className="mt-1 min-h-[42px] w-full rounded-[8px] border border-[#D8D3C7] bg-[#FFFFFF] px-3 text-sm text-[#1E211D]"
          >
            <option value="Pre-Monsoon Waterproofing & Drains">
              Pre-Monsoon Check
            </option>
            <option value="Plumbing & Angle Valves">Plumbing &amp; Water</option>
            <option value="Seepage & Painting">Seepage &amp; Painting</option>
            <option value="Electrical & AC">Electrical &amp; AC</option>
            <option value="Carpentry & Locks">Carpentry &amp; Locks</option>
            <option value="Pre-Handover Snag Check">Pre-Handover Snags</option>
          </select>
        </div>

        <div>
          <label
            htmlFor="maint-urgency"
            className="block text-xs font-medium text-[#52564F]"
          >
            Urgency
          </label>
          <select
            id="maint-urgency"
            value={urgency}
            onChange={(e) =>
              setUrgency(e.target.value === "urgent" ? "urgent" : "routine")
            }
            className="mt-1 min-h-[42px] w-full rounded-[8px] border border-[#D8D3C7] bg-[#FFFFFF] px-3 text-sm text-[#1E211D]"
          >
            <option value="routine">Routine (3–5 days)</option>
            <option value="urgent">Urgent (within 48 hours)</option>
          </select>
        </div>

        <div>
          <label
            htmlFor="maint-locality"
            className="block text-xs font-medium text-[#52564F]"
          >
            Community
          </label>
          <select
            id="maint-locality"
            value={locality}
            onChange={(e) => setLocality(e.target.value)}
            className="mt-1 min-h-[42px] w-full rounded-[8px] border border-[#D8D3C7] bg-[#FFFFFF] px-3 text-sm text-[#1E211D]"
          >
            {JOKA_LEAD_LOCALITIES.map((loc) => (
              <option key={loc} value={loc}>
                {loc}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <input
          type="text"
          required
          aria-label="Your name"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          placeholder="Owner name"
          className="min-h-[42px] w-full rounded-[8px] border border-[#D8D3C7] px-3 text-sm text-[#1E211D]"
        />
        <input
          type="tel"
          required
          aria-label="Mobile or WhatsApp number"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="Mobile / WhatsApp (+91...)"
          className="min-h-[42px] w-full rounded-[8px] border border-[#D8D3C7] px-3 text-sm text-[#1E211D]"
        />
      </div>

      <textarea
        rows={2}
        aria-label="Issue description"
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        placeholder="Briefly describe the fault or pre-monsoon check needed..."
        className="w-full rounded-[8px] border border-[#D8D3C7] p-3 text-sm text-[#1E211D]"
      />

      {error && (
        <p role="alert" className="text-sm font-medium text-[#8F2D22]">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#262924] px-6 text-sm font-semibold text-[#F5F3EE] transition-colors duration-150 hover:bg-[#3D5266] disabled:opacity-60"
      >
        <span>{submitting ? "Logging visit..." : "Request written quote"}</span>
        <ArrowRight className="h-4 w-4" aria-hidden="true" />
      </button>
    </form>
  );
}
