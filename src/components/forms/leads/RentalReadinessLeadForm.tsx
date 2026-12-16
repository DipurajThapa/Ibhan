"use client";

import {
  JOKA_LEAD_LOCALITIES,
  type LeadWorkflowResult,
} from "@/lib/crm/types";
import { ArrowRight, Check } from "lucide-react";
import { useState, type FormEvent } from "react";
import { LeadWorkflowReceipt, submitLeadPayload } from "./LeadSubmissionShell";
import { WhatsAppConsentField } from "./WhatsAppConsentField";

export function RentalReadinessLeadForm() {
  const [locality, setLocality] = useState<string>(JOKA_LEAD_LOCALITIES[0]);
  const [configuration, setConfiguration] = useState("3 BHK Apartment");
  const [furnishing, setFurnishing] = useState("Semi-furnished");
  const [timeline, setTimeline] = useState("Within 30 days");
  const [ownerLocation, setOwnerLocation] = useState<"kolkata" | "other-india" | "nri">("other-india");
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
        leadType: "rental_assessment",
        persona: "landlord",
        sourcePage: "/rental-management#rental-assessment",
        fullName,
        phone,
        email,
        locality,
        configuration,
        ownerLocation,
        whatsappConsent,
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
      <div className="rounded-[12px] border border-[#DDD9D0] bg-[#FFFFFF] p-6 sm:p-8 lg:col-span-5">
        <p className="type-eyebrow text-[#3D5266]">Before We List Your Flat</p>
        <h3 className="mt-2 text-xl font-semibold text-[#262924]">
          What we will go through with you
        </h3>
        <ul className="mt-5 space-y-3 border-t border-[#EAE6DD] pt-5 text-sm text-[#1E211D]">
          {[
            "A likely rent range for your society, flat size and furnishing",
            "Small repairs worth doing before viewings, once we have seen the flat",
            "What your society office is likely to ask for",
            "How rent is paid straight to your bank or NRO account",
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
              setWhatsappConsent(false);
              setEmail("");
            }}
          />
        ) : (
          <form
            onSubmit={handleSubmit}
            data-testid="rental-lead-form"
            className="space-y-4 rounded-[12px] border border-[#DDD9D0] bg-[#FFFFFF] p-6 sm:p-8"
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
                  className="field-label"
                >
                  Society / Locality
                </label>
                <select
                  id="rental-locality"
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

              <div>
                <label
                  htmlFor="rental-config"
                  className="field-label"
                >
                  Configuration
                </label>
                <select
                  id="rental-config"
                  value={configuration}
                  onChange={(e) => setConfiguration(e.target.value)}
                  className="field"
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
                  className="field-label"
                >
                  Furnishing
                </label>
                <select
                  id="rental-furnishing"
                  value={furnishing}
                  onChange={(e) => setFurnishing(e.target.value)}
                  className="field"
                >
                  <option value="Unfurnished">Unfurnished</option>
                  <option value="Semi-furnished">Semi-furnished</option>
                  <option value="Fully furnished">Fully furnished</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="rental-timeline"
                  className="field-label"
                >
                  Target move-in
                </label>
                <select
                  id="rental-timeline"
                  value={timeline}
                  onChange={(e) => setTimeline(e.target.value)}
                  className="field"
                >
                  <option value="Ready immediately">Ready immediately</option>
                  <option value="Within 30 days">Within 30 days</option>
                  <option value="1 to 3 months">1 to 3 months</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="rental-owner-loc"
                  className="field-label"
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
                  className="field"
                >
                  <option value="nri">Outside India (NRI)</option>
                  <option value="other-india">Other Indian city</option>
                  <option value="kolkata">Kolkata</option>
                </select>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <label className="field-label">
                Your name
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Your full name"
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
                  placeholder="Mobile / WhatsApp"
                  className="field"
                />
              </label>
              <label className="field-label">
                Email address
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Email address"
                  className="field"
                />
              </label>
            </div>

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
              className="inline-flex min-h-[46px] items-center gap-2 rounded-full bg-[#262924] px-7 text-sm font-semibold text-[#FFFFFF] hover:bg-[#3D5266] disabled:opacity-60"
            >
              <span>
                {submitting
                  ? "Submitting..."
                  : "Ask about renting out"}
              </span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
