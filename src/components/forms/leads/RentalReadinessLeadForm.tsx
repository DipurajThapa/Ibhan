"use client";

import {
  JOKA_LEAD_LOCALITIES,
  type LeadWorkflowResult,
} from "@/lib/crm/types";
import { ArrowRight, Check } from "lucide-react";
import { useState, type FormEvent } from "react";
import { LeadWorkflowReceipt, submitLeadPayload } from "./LeadSubmissionShell";

export function RentalReadinessLeadForm() {
  const [locality, setLocality] = useState<string>(JOKA_LEAD_LOCALITIES[0]);
  const [configuration, setConfiguration] = useState("3 BHK Apartment");
  const [furnishing, setFurnishing] = useState("Semi-furnished");
  const [timeline, setTimeline] = useState("Within 30 days");
  const [ownerLocation, setOwnerLocation] = useState<"kolkata" | "other-india" | "nri">("other-india");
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
        leadType: "rental_assessment",
        persona: "landlord",
        sourcePage: "/rental-management#rental-assessment",
        fullName,
        phone,
        email,
        locality,
        configuration,
        ownerLocation,
        whatsappConsent: true,
        metadata: {
          furnishing,
          targetHandover: timeline,
        },
        website,
      });
      setResult(res);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not submit rental assessment."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
      <div className="rounded-[14px] border border-[#D8D3C7] bg-[#FFFFFF] p-6 sm:p-8 lg:col-span-5">
        <p className="type-eyebrow text-[#5B7186]">Before We List Your Flat</p>
        <h3 className="mt-2 text-xl font-semibold text-[#262924]">
          What you receive after submitting
        </h3>
        <ul className="mt-5 space-y-3 border-t border-[#EAE6DD] pt-5 text-sm text-[#1E211D]">
          {[
            "Practical rent expectation range for your exact Joka tower and furnishing",
            "Pre-listing snag check so small plumbing or electrical fixes do not delay move-in",
            "Society NOC & MyGate / RWA onboarding requirements list",
            "Direct-to-owner bank & NRO payment workflow summary",
          ].map((point) => (
            <li key={point} className="flex items-start gap-2.5">
              <Check
                className="mt-0.5 h-4 w-4 shrink-0 text-[#3D5266]"
                aria-hidden="true"
              />
              <span>{point}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="lg:col-span-7">
        {result ? (
          <LeadWorkflowReceipt
            result={result}
            recipientName={fullName}
            testId="rental-lead-receipt"
            onReset={() => {
              setResult(null);
              setFullName("");
              setPhone("");
              setEmail("");
            }}
          />
        ) : (
          <form
            onSubmit={handleSubmit}
            data-testid="rental-lead-form"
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

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="rental-locality"
                  className="block text-xs font-semibold uppercase tracking-wider text-[#52564F]"
                >
                  Society / Locality
                </label>
                <select
                  id="rental-locality"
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
                  htmlFor="rental-config"
                  className="block text-xs font-semibold uppercase tracking-wider text-[#52564F]"
                >
                  Configuration
                </label>
                <select
                  id="rental-config"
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
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label
                  htmlFor="rental-furnishing"
                  className="block text-xs font-semibold uppercase tracking-wider text-[#52564F]"
                >
                  Furnishing
                </label>
                <select
                  id="rental-furnishing"
                  value={furnishing}
                  onChange={(e) => setFurnishing(e.target.value)}
                  className="mt-1.5 min-h-[44px] w-full rounded-[8px] border border-[#D8D3C7] bg-[#FFFFFF] px-3 text-sm text-[#1E211D]"
                >
                  <option value="Unfurnished">Unfurnished</option>
                  <option value="Semi-furnished">Semi-furnished</option>
                  <option value="Fully furnished">Fully furnished</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="rental-timeline"
                  className="block text-xs font-semibold uppercase tracking-wider text-[#52564F]"
                >
                  Target move-in
                </label>
                <select
                  id="rental-timeline"
                  value={timeline}
                  onChange={(e) => setTimeline(e.target.value)}
                  className="mt-1.5 min-h-[44px] w-full rounded-[8px] border border-[#D8D3C7] bg-[#FFFFFF] px-3 text-sm text-[#1E211D]"
                >
                  <option value="Ready immediately">Ready immediately</option>
                  <option value="Within 30 days">Within 30 days</option>
                  <option value="1 to 3 months">1 to 3 months</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="rental-owner-loc"
                  className="block text-xs font-semibold uppercase tracking-wider text-[#52564F]"
                >
                  Owner location
                </label>
                <select
                  id="rental-owner-loc"
                  value={ownerLocation}
                  onChange={(e) =>
                    setOwnerLocation(
                      e.target.value as "kolkata" | "other-india" | "nri"
                    )
                  }
                  className="mt-1.5 min-h-[44px] w-full rounded-[8px] border border-[#D8D3C7] bg-[#FFFFFF] px-3 text-sm text-[#1E211D]"
                >
                  <option value="nri">Outside India (NRI)</option>
                  <option value="other-india">Other Indian city</option>
                  <option value="kolkata">Kolkata</option>
                </select>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <input
                type="text"
                required
                aria-label="Owner full name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Your full name"
                className="min-h-[44px] w-full rounded-[8px] border border-[#D8D3C7] px-3.5 text-sm text-[#1E211D]"
              />
              <input
                type="tel"
                required
                aria-label="Owner mobile or WhatsApp"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Mobile / WhatsApp"
                className="min-h-[44px] w-full rounded-[8px] border border-[#D8D3C7] px-3.5 text-sm text-[#1E211D]"
              />
              <input
                type="email"
                required
                aria-label="Owner email address"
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
                  ? "Submitting..."
                  : "Request rent & readiness brief"}
              </span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
