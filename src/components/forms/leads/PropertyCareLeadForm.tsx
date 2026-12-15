"use client";

import {
  JOKA_LEAD_LOCALITIES,
  type LeadWorkflowResult,
} from "@/lib/crm/types";
import { ArrowRight } from "lucide-react";
import { useState, type FormEvent } from "react";
import { LeadWorkflowReceipt, submitLeadPayload } from "./LeadSubmissionShell";

export function PropertyCareLeadForm() {
  const [locality, setLocality] = useState<string>(JOKA_LEAD_LOCALITIES[0]);
  const [homeStatus, setHomeStatus] = useState("Vacant investment flat");
  const [configuration, setConfiguration] = useState("3 BHK Apartment");
  const [ownerLocation, setOwnerLocation] = useState<"kolkata" | "other-india" | "nri">("nri");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [whatsappConsent, setWhatsappConsent] = useState(true);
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
        leadType: "vacant_care_assessment",
        persona: ownerLocation === "nri" ? "nri_owner" : "vacant_investor",
        sourcePage: "/property-management#property-assessment",
        fullName,
        phone,
        email,
        locality,
        propertyType:
          configuration === "Independent House"
            ? "independent-house"
            : "apartment",
        configuration,
        ownerLocation,
        whatsappConsent,
        metadata: {
          homeStatus,
          configuration,
        },
        website,
      });
      setResult(res);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not submit assessment."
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
        testId="pm-care-lead-receipt"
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
      data-testid="pm-care-lead-form"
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
            htmlFor="pm-care-locality"
            className="block text-xs font-semibold uppercase tracking-wider text-[#52564F]"
          >
            Joka community
          </label>
          <select
            id="pm-care-locality"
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

        <div>
          <label
            htmlFor="pm-care-status"
            className="block text-xs font-semibold uppercase tracking-wider text-[#52564F]"
          >
            Current status
          </label>
          <select
            id="pm-care-status"
            value={homeStatus}
            onChange={(e) => setHomeStatus(e.target.value)}
            className="mt-1.5 min-h-[44px] w-full rounded-[8px] border border-[#D8D3C7] bg-[#FFFFFF] px-3 text-sm text-[#1E211D]"
          >
            <option value="Vacant investment flat">Vacant investment flat</option>
            <option value="Newly handed over">Newly handed over</option>
            <option value="Occupied by parents / family">
              Occupied by parents / family
            </option>
          </select>
        </div>

        <div>
          <label
            htmlFor="pm-care-config"
            className="block text-xs font-semibold uppercase tracking-wider text-[#52564F]"
          >
            Configuration
          </label>
          <select
            id="pm-care-config"
            value={configuration}
            onChange={(e) => setConfiguration(e.target.value)}
            className="mt-1.5 min-h-[44px] w-full rounded-[8px] border border-[#D8D3C7] bg-[#FFFFFF] px-3 text-sm text-[#1E211D]"
          >
            <option value="2 BHK Apartment">2 BHK Apartment</option>
            <option value="3 BHK Apartment">3 BHK Apartment</option>
            <option value="4 BHK / Duplex">4 BHK / Duplex</option>
            <option value="Independent House">Independent House</option>
          </select>
        </div>

        <div>
          <label
            htmlFor="pm-care-location"
            className="block text-xs font-semibold uppercase tracking-wider text-[#52564F]"
          >
            Where do you stay?
          </label>
          <select
            id="pm-care-location"
            value={ownerLocation}
            onChange={(e) =>
              setOwnerLocation(
                e.target.value as "kolkata" | "other-india" | "nri"
              )
            }
            className="mt-1.5 min-h-[44px] w-full rounded-[8px] border border-[#D8D3C7] bg-[#FFFFFF] px-3 text-sm text-[#1E211D]"
          >
            <option value="nri">Outside India (NRI)</option>
            <option value="other-india">Another Indian city</option>
            <option value="kolkata">Kolkata</option>
          </select>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <label
            htmlFor="pm-care-name"
            className="block text-xs font-semibold uppercase tracking-wider text-[#52564F]"
          >
            Owner name
          </label>
          <input
            id="pm-care-name"
            type="text"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Your full name"
            className="mt-1.5 min-h-[44px] w-full rounded-[8px] border border-[#D8D3C7] px-3.5 text-sm text-[#1E211D]"
          />
        </div>

        <div>
          <label
            htmlFor="pm-care-phone"
            className="block text-xs font-semibold uppercase tracking-wider text-[#52564F]"
          >
            Mobile / WhatsApp
          </label>
          <input
            id="pm-care-phone"
            type="tel"
            required
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+91 98300 00000"
            className="mt-1.5 min-h-[44px] w-full rounded-[8px] border border-[#D8D3C7] px-3.5 text-sm text-[#1E211D]"
          />
        </div>

        <div>
          <label
            htmlFor="pm-care-email"
            className="block text-xs font-semibold uppercase tracking-wider text-[#52564F]"
          >
            Email address
          </label>
          <input
            id="pm-care-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="owner@example.com"
            className="mt-1.5 min-h-[44px] w-full rounded-[8px] border border-[#D8D3C7] px-3.5 text-sm text-[#1E211D]"
          />
        </div>
      </div>

      <div className="flex flex-col justify-between gap-4 pt-1 sm:flex-row sm:items-center">
        <label className="flex items-center gap-2.5 text-sm text-[#52564F]">
          <input
            type="checkbox"
            checked={whatsappConsent}
            onChange={(e) => setWhatsappConsent(e.target.checked)}
          />
          <span>Send visit plan &amp; scope notes on WhatsApp</span>
        </label>

        <button
          type="submit"
          disabled={submitting}
          className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-full bg-[#262924] px-7 text-sm font-semibold text-[#FFFFFF] transition-colors duration-150 hover:bg-[#3D5266] disabled:opacity-60"
        >
          <span>
            {submitting ? "Generating care plan..." : "Request property care assessment"}
          </span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {error && (
        <p role="alert" className="text-sm font-medium text-[#8F2D22]">
          {error}
        </p>
      )}
    </form>
  );
}
