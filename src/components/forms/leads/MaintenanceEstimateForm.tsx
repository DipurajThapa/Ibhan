"use client";

import {
  JOKA_LEAD_LOCALITIES,
  type LeadWorkflowResult,
} from "@/lib/crm/types";
import { ArrowRight } from "lucide-react";
import { useState, type FormEvent } from "react";
import { LeadWorkflowReceipt, submitLeadPayload } from "./LeadSubmissionShell";
import { WhatsAppConsentField } from "./WhatsAppConsentField";

export function MaintenanceEstimateForm() {
  const [workCategory, setWorkCategory] = useState("Pre-Monsoon Waterproofing & Drains");
  const [urgency, setUrgency] = useState<"routine" | "urgent">("routine");
  const [locality, setLocality] = useState<string>(JOKA_LEAD_LOCALITIES[0]);
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [notes, setNotes] = useState("");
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
        leadType: "maintenance_estimate",
        persona: "maintenance_owner",
        sourcePage: "/property-management#maintenance",
        fullName,
        phone,
        locality,
        urgency,
        whatsappConsent,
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
          setWhatsappConsent(false);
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
        <p className="type-eyebrow text-[#3D5266]">Written Repair Quote</p>
        <h3 className="mt-1 text-lg font-semibold text-[#262924]">
          Ask for a visit and a written quote
        </h3>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 [&>*:first-child]:sm:col-span-2">
        <div>
          <label
            htmlFor="maint-work"
            className="field-label"
          >
            Type of repair
          </label>
          <select
            id="maint-work"
            value={workCategory}
            onChange={(e) => setWorkCategory(e.target.value)}
            className="field"
          >
            <option value="Pre-Monsoon Waterproofing & Drains">
              Pre-Monsoon Check
            </option>
            <option value="Plumbing & Angle Valves">Plumbing &amp; Water</option>
            <option value="Seepage & Painting">Seepage &amp; Painting</option>
            <option value="Electrical & AC">Electrical &amp; AC</option>
            <option value="Carpentry & Locks">Carpentry &amp; Locks</option>
            <option value="Pre-Handover Snag Check">Defects check before handover</option>
          </select>
        </div>

        <div>
          <label
            htmlFor="maint-urgency"
            className="field-label"
          >
            Urgency
          </label>
          <select
            id="maint-urgency"
            value={urgency}
            onChange={(e) =>
              setUrgency(e.target.value === "urgent" ? "urgent" : "routine")
            }
            className="field"
          >
            <option value="routine">Routine (3–5 days)</option>
            <option value="urgent">Urgent (within 48 hours)</option>
          </select>
        </div>

        <div>
          <label
            htmlFor="maint-locality"
            className="field-label"
          >
            Community
          </label>
          <select
            id="maint-locality"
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
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="field-label">
          Your name
          <input
            type="text"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Owner name"
            className="field"
          />
        </label>
        <label className="field-label">
          Mobile or WhatsApp number
          <input
            type="tel"
            required
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="Mobile / WhatsApp (+91...)"
            className="field"
          />
        </label>
      </div>

      <label className="field-label">
        What needs fixing?
        <textarea
          rows={2}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Briefly describe the fault or pre-monsoon check needed..."
          className="field py-2.5"
        />
      </label>

      <WhatsAppConsentField
        checked={whatsappConsent}
        onChange={setWhatsappConsent}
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
        <span>{submitting ? "Sending..." : "Request written quote"}</span>
        <ArrowRight className="h-4 w-4" aria-hidden="true" />
      </button>
    </form>
  );
}
