"use client";

import { LitWindowMark } from "@/components/brand/BrandDevices";
import { WhatsAppButton } from "@/components/sections/WhatsAppButton";
import { AlertTriangle, ChevronDown } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { isValidPhone, normalizePhone, PHONE_ERROR } from "@/lib/api/validation";
import { focusOnMount } from "./focusOnMount";

const LOCALITY_OPTIONS = [
  "Godrej Se7en, Joka",
  "DTC Southern Heights, Joka",
  "PS The 102, Joka",
  "IIM Joka & Diamond Park",
  "Joka (Independent House / Other)",
] as const;

export function QuickOnboardingBar() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<"brief" | "callback">("brief");

  // Tab 1: Property brief router
  const [status, setStatus] = useState("vacant");
  const [propertyType, setPropertyType] = useState("apartment");
  const [service, setService] = useState("property-management");
  const [area, setArea] = useState<string>(LOCALITY_OPTIONS[0]);

  // Tab 2: Inline callback form
  const [callbackName, setCallbackName] = useState("");
  const [callbackPhone, setCallbackPhone] = useState("");
  const [callbackLocality, setCallbackLocality] = useState<string>(
    LOCALITY_OPTIONS[0]
  );
  const [callbackWhatsapp, setCallbackWhatsapp] = useState(false);
  const [websiteHoneypot, setWebsiteHoneypot] = useState("");
  const [callbackSubmitting, setCallbackSubmitting] = useState(false);
  const [callbackPhoneError, setCallbackPhoneError] = useState<string | null>(
    null
  );
  const [callbackError, setCallbackError] = useState<string | null>(null);
  const [callbackSuccess, setCallbackSuccess] = useState<{
    referenceId: string;
    fullName: string;
    nextStep: string;
  } | null>(null);

  function handleBriefSubmit(e: FormEvent) {
    e.preventDefault();
    const params = new URLSearchParams({
      status,
      type: propertyType,
      service,
      area,
    });
    router.push(`/contact?${params.toString()}`);
  }

  async function handleCallbackSubmit(e: FormEvent) {
    e.preventDefault();
    setCallbackError(null);
    setCallbackPhoneError(null);

    const trimmedName = callbackName.trim();
    if (!trimmedName) {
      setCallbackError("Please enter your name.");
      return;
    }

    if (!isValidPhone(normalizePhone(callbackPhone))) {
      setCallbackPhoneError(PHONE_ERROR);
      return;
    }

    setCallbackSubmitting(true);
    try {
      const response = await fetch("/api/callbacks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: trimmedName,
          phone: callbackPhone.trim(),
          locality: callbackLocality.trim() || LOCALITY_OPTIONS[0],
          whatsappConsent: callbackWhatsapp,
          sourcePage: "home",
          website: websiteHoneypot,
        }),
      });

      const data = await response.json();
      if (!response.ok || !data.ok) {
        if (String(data.error || "").toLowerCase().includes("mobile")) {
          setCallbackPhoneError(data.error);
          return;
        }
        throw new Error(
          data.error || "Could not record your callback request right now."
        );
      }

      setCallbackSuccess({
        referenceId: data.referenceId,
        fullName: trimmedName,
        nextStep: data.nextStep,
      });
    } catch (err) {
      setCallbackError(
        err instanceof Error
          ? err.message
          : "Could not record your callback request."
      );
    } finally {
      setCallbackSubmitting(false);
    }
  }

  return (
    <div
      id="quick-start"
      className="rounded-[12px] border border-[#DDD9D0] bg-[#FFFFFF] p-6 shadow-[0_8px_24px_rgba(38,41,36,0.04)] sm:p-8"
    >
      <div className="mb-6 flex flex-col justify-between gap-4 border-b border-[#DDD9D0] pb-5 sm:flex-row sm:items-center">
        <div>
          <p className="text-lg font-semibold text-[#262924]">
            Tell us about your Joka home
          </p>
          <p className="mt-0.5 text-sm text-[#5C635A]">
            {activeTab === "brief"
              ? "Four quick choices, then your contact details on the next page."
              : "Share your number and a coordinator replies within 2 working hours."}
          </p>
        </div>

        <div
          role="group"
          aria-label="Homepage enquiry options"
          className="inline-flex rounded-[8px] border border-[#DDD9D0] bg-[#F5F3EE] p-1"
        >
          <button
            type="button"
            aria-pressed={activeTab === "brief"}
            onClick={() => setActiveTab("brief")}
            className={`min-h-[40px] rounded-[6px] px-4 text-sm font-semibold transition-colors duration-150 ${
              activeTab === "brief"
                ? "bg-[#FFFFFF] text-[#262924] shadow-[0_1px_2px_rgba(38,41,36,0.05)]"
                : "text-[#5C635A] hover:text-[#262924]"
            }`}
          >
            Describe my home
          </button>
          <button
            type="button"
            aria-pressed={activeTab === "callback"}
            onClick={() => setActiveTab("callback")}
            className={`min-h-[40px] rounded-[6px] px-4 text-sm font-semibold transition-colors duration-150 ${
              activeTab === "callback"
                ? "bg-[#FFFFFF] text-[#262924] shadow-[0_1px_2px_rgba(38,41,36,0.05)]"
                : "text-[#5C635A] hover:text-[#262924]"
            }`}
          >
            Request a call back
          </button>
        </div>
      </div>

      {activeTab === "brief" ? (
        <form
          onSubmit={handleBriefSubmit}
          aria-label="Quick property onboarding launcher"
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1.15fr_1.15fr_auto] lg:items-end"
        >
          <div>
            <label
              htmlFor="quick-status"
              className="mb-2 block text-[13px] font-medium text-[#1E211D]"
            >
              Home status
            </label>
            <div className="relative">
              <select
                id="quick-status"
                name="status"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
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
              htmlFor="quick-type"
              className="mb-2 block text-[13px] font-medium text-[#1E211D]"
            >
              Property type
            </label>
            <div className="relative">
              <select
                id="quick-type"
                name="type"
                value={propertyType}
                onChange={(e) => setPropertyType(e.target.value)}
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

          <div>
            <label
              htmlFor="quick-service"
              className="mb-2 block text-[13px] font-medium text-[#1E211D]"
            >
              Service needed
            </label>
            <div className="relative">
              <select
                id="quick-service"
                name="service"
                value={service}
                onChange={(e) => setService(e.target.value)}
                className="h-12 w-full appearance-none rounded-[8px] border border-[#767D73] bg-[#FFFFFF] pl-3.5 pr-9 text-base text-[#1E211D]"
              >
                <option value="property-management">Property Management</option>
                <option value="rental-management">Rental Management</option>
                <option value="maintenance">Maintenance &amp; Repairs</option>
              </select>
              <ChevronDown
                aria-hidden="true"
                className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5C635A]"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="quick-area"
              className="mb-2 block text-[13px] font-medium text-[#1E211D]"
            >
              Locality
            </label>
            <div className="relative">
              <select
                id="quick-area"
                name="area"
                value={area}
                onChange={(e) => setArea(e.target.value)}
                className="h-12 w-full appearance-none rounded-[8px] border border-[#767D73] bg-[#FFFFFF] pl-3.5 pr-9 text-base text-[#1E211D]"
              >
                {LOCALITY_OPTIONS.map((loc) => (
                  <option key={loc} value={loc}>
                    {loc}
                  </option>
                ))}
              </select>
              <ChevronDown
                aria-hidden="true"
                className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5C635A]"
              />
            </div>
          </div>

          <button
            type="submit"
            className="h-12 w-full rounded-full bg-[#262924] px-7 text-base font-semibold text-[#F5F3EE] transition-colors duration-150 hover:bg-[#3D5266] sm:col-span-2 lg:col-span-1 lg:w-auto lg:whitespace-nowrap"
          >
            Start Enquiry
          </button>
        </form>
      ) : callbackSuccess ? (
        <div
          data-testid="callback-success"
          className="rounded-[12px] border border-[#DDD9D0] bg-[#F5F3EE] p-5"
        >
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <div className="mt-0.5 shrink-0">
                <LitWindowMark size={22} tone="light" />
              </div>
              <div>
                <h3
                  ref={focusOnMount}
                  tabIndex={-1}
                  className="text-lg font-semibold text-[#262924] outline-none"
                >
                  Call back request received.
                </h3>
                <p className="mt-1 text-base text-[#1E211D]">
                  Thank you, {callbackSuccess.fullName}.{" "}
                  {callbackSuccess.nextStep} Reference:{" "}
                  <strong className="type-figure font-semibold text-[#262924]">
                    {callbackSuccess.referenceId}
                  </strong>
                  .
                </p>
              </div>
            </div>
            <div className="flex shrink-0 flex-wrap gap-3">
              <WhatsAppButton
                variant="primary"
                label="Message on WhatsApp"
                message={`Hello Ibhan Property Management (Callback Ref: ${callbackSuccess.referenceId}), I am ${callbackSuccess.fullName} looking for support in ${callbackLocality}.`}
              />
              <button
                type="button"
                onClick={() => {
                  setCallbackSuccess(null);
                  setCallbackName("");
                  setCallbackPhone("");
                  setCallbackWhatsapp(false);
                }}
                className="min-h-[44px] rounded-full border border-[#767D73] bg-[#FFFFFF] px-4 text-sm font-medium text-[#262924] transition-colors duration-150 hover:bg-[#EAE6DD]"
              >
                Send another request
              </button>
            </div>
          </div>
        </div>
      ) : (
        <form
          onSubmit={handleCallbackSubmit}
          noValidate
          aria-label="Request a call back"
          className="space-y-4"
        >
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

          {callbackError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-[8px] border border-[#B5453A] bg-[#F8ECEB] px-4 py-3 text-base text-[#92352C]"
            >
              <AlertTriangle
                className="mt-0.5 h-5 w-5 shrink-0"
                aria-hidden="true"
              />
              <span>{callbackError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1.15fr_auto] lg:items-start">
            <div>
              <label
                htmlFor="callback-name"
                className="mb-2 block text-[13px] font-medium text-[#1E211D]"
              >
                Your name
              </label>
              <input
                id="callback-name"
                type="text"
                required
                value={callbackName}
                onChange={(e) => setCallbackName(e.target.value)}
                placeholder="Ananya Sen"
                className="h-12 w-full rounded-[8px] border border-[#767D73] bg-[#FFFFFF] px-3.5 text-base text-[#1E211D]"
              />
            </div>

            <div>
              <label
                htmlFor="callback-phone"
                className="mb-2 block text-[13px] font-medium text-[#1E211D]"
              >
                Mobile
              </label>
              <input
                id="callback-phone"
                type="tel"
                inputMode="tel"
                required
                value={callbackPhone}
                onChange={(e) => {
                  setCallbackPhone(e.target.value);
                  if (callbackPhoneError) setCallbackPhoneError(null);
                }}
                placeholder="+91 98300 12345"
                aria-invalid={Boolean(callbackPhoneError)}
                className={`h-12 w-full rounded-[8px] border bg-[#FFFFFF] px-3.5 text-base text-[#1E211D] ${
                  callbackPhoneError ? "border-[#B5453A]" : "border-[#767D73]"
                }`}
              />
              {callbackPhoneError && (
                <p className="mt-1.5 flex items-center gap-1.5 text-sm text-[#92352C]">
                  <AlertTriangle
                    className="h-4 w-4 shrink-0"
                    aria-hidden="true"
                  />
                  <span>{callbackPhoneError}</span>
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="callback-locality"
                className="mb-2 block text-[13px] font-medium text-[#1E211D]"
              >
                Flat location
              </label>
              <div className="relative">
                <select
                  id="callback-locality"
                  value={callbackLocality}
                  onChange={(e) => setCallbackLocality(e.target.value)}
                  className="h-12 w-full appearance-none rounded-[8px] border border-[#767D73] bg-[#FFFFFF] pl-3.5 pr-9 text-base text-[#1E211D]"
                >
                  {LOCALITY_OPTIONS.map((loc) => (
                    <option key={loc} value={loc}>
                      {loc}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  aria-hidden="true"
                  className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5C635A]"
                />
              </div>
            </div>

            <div className="lg:pt-[27px]">
              <button
                type="submit"
                disabled={callbackSubmitting}
                className="h-12 w-full rounded-full bg-[#262924] px-6 text-base font-semibold text-[#F5F3EE] transition-colors duration-150 hover:bg-[#373B34] disabled:opacity-60 lg:w-auto lg:whitespace-nowrap"
              >
                {callbackSubmitting ? "Sending..." : "Request a call"}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5 text-sm text-[#1E211D]">
              <input
                type="checkbox"
                checked={callbackWhatsapp}
                onChange={(e) => setCallbackWhatsapp(e.target.checked)}
                className="h-5 w-5 rounded-[4px] border-[#767D73] accent-[#3D5266]"
              />
              <span>Contact me on WhatsApp</span>
            </label>
            <span className="text-sm text-[#5C635A]">
              We never share your number.
            </span>
          </div>
        </form>
      )}
    </div>
  );
}
