"use client";

import { WhatsAppButton } from "@/components/sections/WhatsAppButton";
import type {
  OwnerLocation,
  PropertyStatus,
  PropertyType,
  ServiceScope,
} from "@/lib/submissions/types";
import { AlertTriangle, ArrowLeft, ArrowRight, CheckCircle2, ChevronDown } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useEffect, useState, type FormEvent, useRef } from "react";
import { flushSync } from "react-dom";
import { isValidPhone, normalizePhone, PHONE_ERROR } from "@/lib/api/validation";
import { focusOnMount } from "./focusOnMount";

const VALID_STATUSES: PropertyStatus[] = ["vacant", "occupied", "needs-tenant"];
const VALID_TYPES: PropertyType[] = [
  "apartment",
  "independent-house",
  "gated-villa",
];
const VALID_SERVICES: ServiceScope[] = [
  "property-management",
  "rental-management",
  "maintenance",
];

const SERVICE_LABELS: Record<ServiceScope, string> = {
  "property-management": "Property Management",
  "rental-management": "Rental Management",
  maintenance: "Maintenance & Repairs",
};

const STATUS_LABELS: Record<PropertyStatus, string> = {
  vacant: "Vacant home",
  occupied: "Occupied home",
  "needs-tenant": "Needs tenant",
};

type Step = 1 | 2 | 3;

export function OwnerOnboardingForm() {
  const searchParams = useSearchParams();

  const stepHeading = useRef<HTMLHeadingElement>(null);
  const [step, setStep] = useState<Step>(1);
  const [propertyStatus, setPropertyStatus] = useState<PropertyStatus>(() => {
    const qStatus = searchParams.get("status") as PropertyStatus | null;
    return qStatus && VALID_STATUSES.includes(qStatus) ? qStatus : "vacant";
  });
  const [propertyType, setPropertyType] = useState<PropertyType>(() => {
    const qType = searchParams.get("type") as PropertyType | null;
    return qType && VALID_TYPES.includes(qType) ? qType : "apartment";
  });
  const [serviceScope, setServiceScope] = useState<ServiceScope>(() => {
    const qService = searchParams.get("service") as ServiceScope | null;
    return qService && VALID_SERVICES.includes(qService)
      ? qService
      : "property-management";
  });
  const [locality, setLocality] = useState(() => {
    const qArea = searchParams.get("area");
    return qArea && qArea.trim().length > 0 ? qArea.trim() : "Joka";
  });

  const [configuration, setConfiguration] = useState("");
  const [ownerLocation, setOwnerLocation] = useState<OwnerLocation>("kolkata");
  const [notes, setNotes] = useState("");

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [preferredContactTime, setPreferredContactTime] = useState(
    "Weekday daytime (10 am – 6 pm IST)"
  );
  const [whatsappConsent, setWhatsappConsent] = useState(false);
  const [websiteHoneypot, setWebsiteHoneypot] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [referenceId, setReferenceId] = useState<string | null>(null);

  function showStep(next: Step) {
    // Drawn at once so the new step's heading can take focus.
    flushSync(() => {
      setError(null);
      setStep(next);
    });
    stepHeading.current?.focus();
  }

  function goToStep(next: Step) {
    window.history.pushState({ enquiryStep: next }, "");
    showStep(next);
  }

  // The browser's Back button returns to the previous step, answers kept.
  useEffect(() => {
    const onPopState = (event: PopStateEvent) =>
      showStep(event.state?.enquiryStep ?? 1);
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);


  function handleNextFromStep1() {
    if (!locality.trim()) {
      setError("Please enter the locality or complex name in Joka.");
      return;
    }
    goToStep(2);
  }

  function handleNextFromStep2() {
    goToStep(3);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setPhoneError(null);

    if (!isValidPhone(normalizePhone(phone))) {
      setPhoneError(PHONE_ERROR);
      return;
    }

    if (!fullName.trim() || !email.trim()) {
      setError("Please enter your full name and email address.");
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch("/api/enquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          propertyStatus,
          propertyType,
          serviceScope,
          locality: locality.trim(),
          configuration: configuration.trim(),
          ownerLocation,
          notes: notes.trim(),
          fullName: fullName.trim(),
          phone: phone.trim(),
          email: email.trim(),
          whatsappConsent,
          preferredContactTime: whatsappConsent
            ? `${preferredContactTime} (WhatsApp OK)`
            : preferredContactTime,
          sourcePage: searchParams.has("service") || searchParams.has("area") ? "home-quick-brief" : "contact",
          website: websiteHoneypot,
        }),
      });

      const data = await response.json();
      if (!response.ok || !data.ok) {
        throw new Error(
          data.error || "Unable to send your brief right now. Please message us on WhatsApp."
        );
      }

      setReferenceId(data.referenceId);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong sending your brief."
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (referenceId) {
    const waSummary = `Hello Ibhan Property Management (Ref: ${referenceId}), I am ${fullName}. I sent an enquiry for ${SERVICE_LABELS[serviceScope]} (${STATUS_LABELS[propertyStatus]}) in ${locality}.`;

    return (
      <div className="rounded-[12px] border border-[#DDD9D0] bg-[#FFFFFF] p-6 sm:p-8">
        <div className="inline-flex h-12 w-12 items-center justify-center rounded-[8px] bg-[#ECF2EE] text-[#2F6248]">
          <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
        </div>
        <h2
          ref={focusOnMount}
          tabIndex={-1}
          className="mt-4 text-2xl font-semibold text-[#262924] outline-none"
        >
          Request received.
        </h2>
        <p className="measure-prose mt-2 text-base leading-[1.65] text-[#1E211D]">
          Thank you, {fullName}. A named property coordinator will reply within 2
          working hours (Monday to Saturday). Your reference is{" "}
          <strong className="type-figure font-semibold text-[#262924]" data-testid="enquiry-ref">
            {referenceId}
          </strong>
          .
        </p>

        <div className="mt-6 rounded-[8px] border border-[#DDD9D0] bg-[#F5F3EE] p-4 text-base text-[#1E211D]">
          <p className="font-semibold text-[#262924]">Summary recorded</p>
          <p className="mt-1 text-[#5C635A]">
            {SERVICE_LABELS[serviceScope]} · {STATUS_LABELS[propertyStatus]} ·{" "}
            {locality}
            {configuration && ` (${configuration})`}
          </p>
        </div>

        <div className="mt-6 flex flex-wrap gap-3">
          <WhatsAppButton
            variant="accent"
            label="Talk to us on WhatsApp"
            message={waSummary}
          />
          <button
            type="button"
            onClick={() => {
              setReferenceId(null);
              setStep(1);
            }}
            className="min-h-[44px] rounded-full border border-[#767D73] bg-[#FFFFFF] px-5 text-base font-medium text-[#262924] transition-colors duration-150 hover:bg-[#EAE6DD]"
          >
            Send another enquiry
          </button>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-[12px] border border-[#DDD9D0] bg-[#FFFFFF] p-6 sm:p-8"
    >
      {/* Step indicator */}
      <div className="mb-7 flex items-center justify-between border-b border-[#DDD9D0] pb-4">
        <div>
          <p className="type-eyebrow text-[#3D5266]">
            Step <span className="type-figure">{step}</span> of{" "}
            <span className="type-figure">3</span>
          </p>
          <h2
            ref={stepHeading}
            tabIndex={-1}
            className="mt-1 text-xl font-semibold text-[#262924] outline-none"
          >
            {step === 1 && "Tell us about your home"}
            {step === 2 && "Size and where you live"}
            {step === 3 && "How we can reach you"}
          </h2>
        </div>
        <div className="flex gap-1.5" aria-hidden="true">
          {[1, 2, 3].map((n) => (
            <span
              key={n}
              className={`h-2 w-7 rounded-full transition-colors duration-150 ${
                n <= step ? "bg-[#262924]" : "bg-[#DDD9D0]"
              }`}
            />
          ))}
        </div>
      </div>

      {/* Honeypot field hidden from human users */}
      <div className="hidden" aria-hidden="true">
        <label>
          Website
          <input
            type="text"
            tabIndex={-1}
            autoComplete="off"
            value={websiteHoneypot}
            onChange={(e) => setWebsiteHoneypot(e.target.value)}
          />
        </label>
      </div>

      {error && (
        <div
          role="alert"
          className="mb-5 flex items-start gap-2.5 rounded-[8px] border border-[#B5453A] bg-[#F8ECEB] px-4 py-3 text-base text-[#92352C]"
        >
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {step === 1 && (
        <div className="space-y-5">
          <div>
            <p id="owner-service" className="mb-2 text-[13px] font-medium text-[#1E211D]">
              Service needed
            </p>
            <div role="group" aria-labelledby="owner-service" className="grid gap-2.5 sm:grid-cols-3">
              {VALID_SERVICES.map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={serviceScope === option}
                  onClick={() => setServiceScope(option)}
                  className={`min-h-[48px] rounded-full border px-3.5 py-2.5 text-center text-base font-medium transition-colors duration-150 ${
                    serviceScope === option
                      ? "border-[#262924] bg-[#262924] text-[#F5F3EE]"
                      : "border-[#767D73] bg-[#FFFFFF] text-[#1E211D] hover:bg-[#EAE6DD]"
                  }`}
                >
                  {SERVICE_LABELS[option]}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="owner-status"
                className="mb-2 block text-[13px] font-medium text-[#1E211D]"
              >
                Current status
              </label>
              <div className="relative">
                <select
                  id="owner-status"
                  value={propertyStatus}
                  onChange={(e) =>
                    setPropertyStatus(e.target.value as PropertyStatus)
                  }
                  className="h-12 w-full appearance-none rounded-[8px] border border-[#767D73] bg-[#FFFFFF] pl-3.5 pr-9 text-base text-[#1E211D]"
                >
                  <option value="vacant">Vacant home</option>
                  <option value="occupied">Occupied home</option>
                  <option value="needs-tenant">Needs tenant</option>
                </select>
                <ChevronDown
                  aria-hidden="true"
                  className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5C635A]"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="owner-type"
                className="mb-2 block text-[13px] font-medium text-[#1E211D]"
              >
                Property type
              </label>
              <div className="relative">
                <select
                  id="owner-type"
                  value={propertyType}
                  onChange={(e) =>
                    setPropertyType(e.target.value as PropertyType)
                  }
                  className="h-12 w-full appearance-none rounded-[8px] border border-[#767D73] bg-[#FFFFFF] pl-3.5 pr-9 text-base text-[#1E211D]"
                >
                  <option value="apartment">Apartment / Flat</option>
                  <option value="independent-house">Independent House</option>
                  <option value="gated-villa">Gated Villa</option>
                </select>
                <ChevronDown
                  aria-hidden="true"
                  className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5C635A]"
                />
              </div>
            </div>
          </div>

          <div>
            <label
              htmlFor="owner-locality"
              className="mb-2 block text-[13px] font-medium text-[#1E211D]"
            >
              Flat location (Joka or South Kolkata)
            </label>
            <input
              id="owner-locality"
              type="text"
              required
              value={locality}
              onChange={(e) => setLocality(e.target.value)}
              placeholder="e.g. Godrej Se7en, DTC Southern Heights, PS The 102"
              className="h-12 w-full rounded-[8px] border border-[#767D73] bg-[#FFFFFF] px-3.5 text-base text-[#1E211D]"
            />
          </div>

          <div className="pt-2">
            <button
              type="button"
              onClick={handleNextFromStep1}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#D4943A] px-6 py-2.5 text-base font-semibold text-[#1E211D] transition-colors duration-150 hover:bg-[#C0822D]"
            >
              <span>Continue</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-5">
          <div>
            <label
              htmlFor="owner-config"
              className="mb-2 block text-[13px] font-medium text-[#1E211D]"
            >
              Size and layout (optional)
            </label>
            <input
              id="owner-config"
              type="text"
              value={configuration}
              onChange={(e) => setConfiguration(e.target.value)}
              placeholder="e.g. 3 BHK Flat, 2-storey house"
              className="h-12 w-full rounded-[8px] border border-[#767D73] bg-[#FFFFFF] px-3.5 text-base text-[#1E211D]"
            />
          </div>

          <div>
            <p id="owner-based" className="mb-2 text-[13px] font-medium text-[#1E211D]">
              Where are you based?
            </p>
            <div role="group" aria-labelledby="owner-based" className="grid gap-2.5 sm:grid-cols-3">
              {[
                { value: "kolkata", label: "In Kolkata" },
                { value: "other-india", label: "Another Indian city" },
                { value: "nri", label: "NRI / Overseas" },
              ].map((loc) => (
                <button
                  key={loc.value}
                  type="button"
                  aria-pressed={ownerLocation === loc.value}
                  onClick={() => setOwnerLocation(loc.value as OwnerLocation)}
                  className={`min-h-[48px] rounded-full border px-3.5 py-2.5 text-base font-medium transition-colors duration-150 ${
                    ownerLocation === loc.value
                      ? "border-[#262924] bg-[#262924] text-[#F5F3EE]"
                      : "border-[#767D73] bg-[#FFFFFF] text-[#1E211D] hover:bg-[#EAE6DD]"
                  }`}
                >
                  {loc.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label
              htmlFor="owner-notes"
              className="mb-2 block text-[13px] font-medium text-[#1E211D]"
            >
              Anything we should know? (Optional)
            </label>
            <textarea
              id="owner-notes"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Vacant for 6 months, pre-monsoon check needed, or lease renewal coming up."
              className="w-full rounded-[8px] border border-[#767D73] bg-[#FFFFFF] p-3.5 text-base leading-[1.6] text-[#1E211D]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => window.history.back()}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[#767D73] bg-[#FFFFFF] px-5 text-base font-medium text-[#262924] transition-colors duration-150 hover:bg-[#EAE6DD]"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Back</span>
            </button>
            <button
              type="button"
              onClick={handleNextFromStep2}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#D4943A] px-6 py-2.5 text-base font-semibold text-[#1E211D] transition-colors duration-150 hover:bg-[#C0822D]"
            >
              <span>Continue</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="owner-name"
                className="mb-2 block text-[13px] font-medium text-[#1E211D]"
              >
                Your name
              </label>
              <input
                id="owner-name"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Ananya Sen"
                className="h-12 w-full rounded-[8px] border border-[#767D73] bg-[#FFFFFF] px-3.5 text-base text-[#1E211D]"
              />
            </div>

            <div>
              <label
                htmlFor="owner-phone"
                className="mb-2 block text-[13px] font-medium text-[#1E211D]"
              >
                Mobile
              </label>
              <input
                id="owner-phone"
                type="tel"
                inputMode="tel"
                required
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value);
                  if (phoneError) setPhoneError(null);
                }}
                placeholder="+91 98300 12345"
                aria-invalid={Boolean(phoneError)}
                aria-describedby={phoneError ? "owner-phone-error" : undefined}
                className={`h-12 w-full rounded-[8px] border bg-[#FFFFFF] px-3.5 text-base text-[#1E211D] ${
                  phoneError ? "border-[#B5453A]" : "border-[#767D73]"
                }`}
              />
              {phoneError && (
                <p id="owner-phone-error" role="alert" className="mt-1.5 flex items-center gap-1.5 text-sm text-[#92352C]">
                  <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{phoneError}</span>
                </p>
              )}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="owner-email"
                className="mb-2 block text-[13px] font-medium text-[#1E211D]"
              >
                Email
              </label>
              <input
                id="owner-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                className="h-12 w-full rounded-[8px] border border-[#767D73] bg-[#FFFFFF] px-3.5 text-base text-[#1E211D]"
              />
            </div>

            <div>
              <label
                htmlFor="owner-time"
                className="mb-2 block text-[13px] font-medium text-[#1E211D]"
              >
                Preferred time
              </label>
              <div className="relative">
                <select
                  id="owner-time"
                  value={preferredContactTime}
                  onChange={(e) => setPreferredContactTime(e.target.value)}
                  className="h-12 w-full appearance-none rounded-[8px] border border-[#767D73] bg-[#FFFFFF] pl-3.5 pr-9 text-base text-[#1E211D]"
                >
                  <option value="Weekday daytime (10 am – 6 pm IST)">
                    Weekday daytime (10 am – 6 pm IST)
                  </option>
                  <option value="Late afternoon (4 pm – 6:30 pm IST)">
                    Late afternoon (4 pm – 6:30 pm IST)
                  </option>
                  <option value="Saturday morning (10 am – 2 pm IST)">
                    Saturday morning (10 am – 2 pm IST)
                  </option>
                  <option value="WhatsApp message first">
                    WhatsApp message first
                  </option>
                </select>
                <ChevronDown
                  aria-hidden="true"
                  className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5C635A]"
                />
              </div>
            </div>
          </div>

          <label className="flex min-h-[44px] cursor-pointer items-center gap-3 text-base text-[#1E211D]">
            <input
              type="checkbox"
              checked={whatsappConsent}
              onChange={(e) => setWhatsappConsent(e.target.checked)}
              className="h-5 w-5 rounded-[4px] border-[#767D73] accent-[#3D5266]"
            />
            <span>Contact me on WhatsApp</span>
          </label>

          <div className="flex flex-wrap items-center gap-4 pt-2">
            <button
              type="button"
              onClick={() => window.history.back()}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[#767D73] bg-[#FFFFFF] px-5 text-base font-medium text-[#262924] transition-colors duration-150 hover:bg-[#EAE6DD]"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Back</span>
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#D4943A] px-7 py-2.5 text-base font-semibold text-[#1E211D] transition-colors duration-150 hover:bg-[#C0822D] disabled:opacity-60"
            >
              {submitting ? "Sending..." : "Send"}
            </button>
            <span className="text-sm text-[#5C635A]">
              We never share your number.
            </span>
          </div>
        </div>
      )}
    </form>
  );
}
