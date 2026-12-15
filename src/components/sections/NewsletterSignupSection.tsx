"use client";

import { AlertTriangle, CheckCircle2, ChevronDown } from "lucide-react";
import Link from "next/link";
import { useState, type FormEvent } from "react";

interface NewsletterSignupSectionProps {
  sourcePage?: string;
  surface?: "linen" | "white";
}

export function NewsletterSignupSection({
  sourcePage = "home",
  surface = "linen",
}: NewsletterSignupSectionProps) {
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [topicInterest, setTopicInterest] = useState("all");
  const [consent, setConsent] = useState(false);
  const [websiteHoneypot, setWebsiteHoneypot] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [consentError, setConsentError] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [successState, setSuccessState] = useState<{
    message: string;
    unsubscribePath?: string;
    email: string;
  } | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setEmailError(null);
    setConsentError(null);
    setServerError(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setEmailError("Please enter a valid email address.");
      return;
    }

    if (!consent) {
      setConsentError(
        "Please tick the consent box so we can send monthly Owner Notes."
      );
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch("/api/newsletter/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: trimmedEmail,
          fullName: fullName.trim(),
          topicInterest,
          consent,
          sourcePage,
          website: websiteHoneypot,
        }),
      });

      const data = await response.json();
      if (!response.ok || !data.ok) {
        throw new Error(data.error || "Could not subscribe right now.");
      }

      setSuccessState({
        message: data.message,
        unsubscribePath: data.unsubscribePath,
        email: data.email || trimmedEmail,
      });
    } catch (err) {
      setServerError(
        err instanceof Error
          ? err.message
          : "Could not save your subscription right now."
      );
    } finally {
      setSubmitting(false);
    }
  }

  const sectionBg = surface === "white" ? "bg-[#FFFFFF]" : "bg-[#F5F3EE]";
  const cardBg = surface === "white" ? "bg-[#F5F3EE]" : "bg-[#FFFFFF]";

  return (
    <section
      id="owner-notes"
      className={`border-t border-[#DDD9D0] ${sectionBg} py-16 sm:py-24`}
    >
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
        <div
          className={`rounded-[12px] border border-[#DDD9D0] ${cardBg} p-6 sm:p-10 lg:p-12`}
        >
          <div className="border-b border-[#DDD9D0] pb-6">
            <p className="type-eyebrow text-[#3D5266]">Owner Notes</p>
            <h2 className="type-section mt-3 text-[#262924]">
              Monthly Owner Notes for Joka homeowners
            </h2>
            <p className="measure-prose mt-3 text-base leading-[1.65] text-[#5C635A]">
              One brief monthly email covering monsoon checks, society rules,
              and tenancy reminders. Unsubscribe at any time, or read our{" "}
              <Link
                href="/privacy"
                className="font-medium text-[#3D5266] underline decoration-[#3D5266]/60 underline-offset-4 hover:decoration-[#3D5266]"
              >
                privacy notice
              </Link>
              .
            </p>
          </div>

          <div className="mt-6">
            {successState ? (
              <div
                data-testid="newsletter-success"
                className="rounded-[12px] border border-[#3D7A5A]/40 bg-[#ECF2EE] p-6"
              >
                <div className="flex items-start gap-3">
                  <CheckCircle2
                    className="mt-0.5 h-6 w-6 shrink-0 text-[#2F6248]"
                    aria-hidden="true"
                  />
                  <div>
                    <h3 className="text-xl font-semibold text-[#262924]">
                      Subscribed to Owner Notes.
                    </h3>
                    <p className="mt-2 text-base leading-[1.6] text-[#1E211D]">
                      {successState.message}
                    </p>
                    <div className="mt-4 flex flex-wrap items-center gap-4 text-sm">
                      <button
                        type="button"
                        onClick={() => {
                          setSuccessState(null);
                          setEmail("");
                          setFullName("");
                          setConsent(false);
                        }}
                        className="font-medium text-[#3D5266] underline decoration-[#3D5266]/60 underline-offset-4 hover:decoration-[#3D5266]"
                      >
                        Add another address
                      </button>
                      {successState.unsubscribePath && (
                        <Link
                          href={successState.unsubscribePath}
                          className="font-medium text-[#5C635A] underline decoration-[#767D73] underline-offset-4 hover:text-[#262924]"
                        >
                          Manage or unsubscribe
                        </Link>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} noValidate className="space-y-5">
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

                {serverError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2.5 rounded-[8px] border border-[#B5453A] bg-[#F8ECEB] px-4 py-3 text-base text-[#92352C]"
                  >
                    <AlertTriangle
                      className="mt-0.5 h-5 w-5 shrink-0"
                      aria-hidden="true"
                    />
                    <span>{serverError}</span>
                  </div>
                )}

                <div className="grid gap-4 md:grid-cols-3">
                  <div>
                    <label
                      htmlFor="newsletter-email"
                      className="mb-2 block text-[13px] font-medium text-[#1E211D]"
                    >
                      Email address
                    </label>
                    <input
                      id="newsletter-email"
                      name="email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (emailError) setEmailError(null);
                      }}
                      placeholder="name@example.com"
                      aria-invalid={Boolean(emailError)}
                      className={`h-12 w-full rounded-[8px] border bg-[#FFFFFF] px-3.5 text-base text-[#1E211D] ${
                        emailError ? "border-[#B5453A]" : "border-[#767D73]"
                      }`}
                    />
                    {emailError && (
                      <p className="mt-1.5 flex items-center gap-1.5 text-sm text-[#92352C]">
                        <AlertTriangle
                          className="h-4 w-4 shrink-0"
                          aria-hidden="true"
                        />
                        <span>{emailError}</span>
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="newsletter-name"
                      className="mb-2 block text-[13px] font-medium text-[#1E211D]"
                    >
                      First name (optional)
                    </label>
                    <input
                      id="newsletter-name"
                      name="fullName"
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Ananya"
                      className="h-12 w-full rounded-[8px] border border-[#767D73] bg-[#FFFFFF] px-3.5 text-base text-[#1E211D]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="newsletter-topic"
                      className="mb-2 block text-[13px] font-medium text-[#1E211D]"
                    >
                      Topic
                    </label>
                    <div className="relative">
                      <select
                        id="newsletter-topic"
                        name="topicInterest"
                        value={topicInterest}
                        onChange={(e) => setTopicInterest(e.target.value)}
                        className="h-12 w-full appearance-none rounded-[8px] border border-[#767D73] bg-[#FFFFFF] pl-3.5 pr-9 text-base text-[#1E211D]"
                      >
                        <option value="all">All Owner Notes</option>
                        <option value="vacant-care">
                          Vacant &amp; distant home care
                        </option>
                        <option value="rental-management">
                          Rental readiness &amp; society rules
                        </option>
                        <option value="maintenance">
                          Maintenance &amp; monsoon checklists
                        </option>
                      </select>
                      <ChevronDown
                        aria-hidden="true"
                        className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5C635A]"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex flex-col justify-between gap-4 pt-1 md:flex-row md:items-center">
                  <div>
                    <label className="flex min-h-[44px] cursor-pointer items-center gap-3 text-base text-[#1E211D]">
                      <input
                        id="newsletter-consent"
                        type="checkbox"
                        checked={consent}
                        onChange={(e) => {
                          setConsent(e.target.checked);
                          if (consentError) setConsentError(null);
                        }}
                        className="h-5 w-5 shrink-0 rounded-[4px] border-[#767D73] accent-[#3D5266]"
                      />
                      <span>
                        Send me monthly Owner Notes from Ibhan. I can
                        unsubscribe at any time.
                      </span>
                    </label>
                    {consentError && (
                      <p className="mt-1 flex items-center gap-1.5 text-sm text-[#92352C]">
                        <AlertTriangle
                          className="h-4 w-4 shrink-0"
                          aria-hidden="true"
                        />
                        <span>{consentError}</span>
                      </p>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex min-h-[48px] shrink-0 items-center justify-center rounded-[8px] bg-[#262924] px-6 text-base font-semibold text-[#F5F3EE] transition-colors duration-150 hover:bg-[#373B34] disabled:opacity-60"
                  >
                    {submitting ? "Subscribing..." : "Subscribe to Owner Notes"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
