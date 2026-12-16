"use client";

import { postJson } from "@/lib/api/postJson";
import { isValidPhone, normalizePhone, PHONE_ERROR } from "@/lib/api/validation";
import {
  ENQUIRY_LOCALITIES,
  type LeadCreateInput,
  type LeadWorkflowResult,
} from "@/lib/crm/types";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { focusOnMount } from "./focusOnMount";

/** What the page already knows about the enquiry, sent along with the answers. */
export type EnquiryDetails = Partial<
  Pick<LeadCreateInput, "leadType" | "persona" | "sourcePage" | "urgency" | "metadata">
> & { serviceScope?: string };

export interface EnquiryFormProps {
  id: string;
  endpoint?: "/api/leads" | "/api/enquiries" | "/api/callbacks";
  details: EnquiryDetails;
  /** One question that fits the page. The answer is stored under `name`. */
  choice?: {
    name: string;
    label: string;
    options: Array<{ label: string; send?: EnquiryDetails }>;
    initial?: number;
  };
  initialLocality?: string;
  askEmail?: boolean;
  askNotes?: boolean;
  submitLabel: string;
  /** When given, agreeing to WhatsApp is required, because the reply is sent there. */
  requiredConsentLabel?: string;
}

/** The one enquiry form: a question or two, a name and a number. */
export function EnquiryForm({
  id,
  endpoint = "/api/leads",
  details,
  choice,
  initialLocality,
  askEmail = false,
  askNotes = false,
  submitLabel,
  requiredConsentLabel,
}: EnquiryFormProps) {
  const [submitting, setSubmitting] = useState(false);
  const [phoneError, setPhoneError] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<(LeadWorkflowResult & { name: string }) | null>(null);
  const [restarted, setRestarted] = useState(false);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const form = e.currentTarget;
    const data = new FormData(form);
    const answer = (name: string) => String(data.get(name) ?? "").trim();

    if (!isValidPhone(normalizePhone(answer("phone")))) {
      setPhoneError(true);
      form.querySelector<HTMLInputElement>("[name=phone]")?.focus();
      return;
    }

    const chosen = choice?.options[Number(answer("choice"))];
    setSubmitting(true);
    try {
      const result = await postJson<LeadWorkflowResult>(
        endpoint,
        {
          ...details,
          ...chosen?.send,
          metadata: {
            ...details.metadata,
            ...(choice && chosen && { [choice.name]: chosen.label }),
          },
          locality: answer("locality"),
          fullName: answer("fullName"),
          phone: answer("phone"),
          email: answer("email"),
          notes: answer("notes"),
          whatsappConsent: data.has("whatsappConsent"),
          website: answer("website"),
        },
        "We could not send your request. Please try again, or message us on WhatsApp."
      );
      setSent({ ...result, name: answer("fullName") });
    } catch (err) {
      setError(err instanceof Error ? err.message : "We could not send your request.");
    } finally {
      setSubmitting(false);
    }
  }

  if (sent) {
    return (
      <EnquiryReceipt
        id={id}
        sent={sent}
        onRestart={() => {
          setRestarted(true);
          setSent(null);
        }}
      />
    );
  }

  return (
    <form onSubmit={handleSubmit} data-testid={`${id}-form`} className="space-y-5">
      {/* Hidden from people; a filled value marks the sender as a bot. */}
      <div className="hidden" aria-hidden="true">
        <input type="text" name="website" tabIndex={-1} autoComplete="off" />
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        {choice && (
          <div>
            <label htmlFor={`${id}-choice`} className="field-label">
              {choice.label}
            </label>
            <select
              id={`${id}-choice`}
              name="choice"
              required
              ref={restarted ? focusOnMount : undefined}
              defaultValue={choice.initial ?? ""}
              className="field"
            >
              <option value="" disabled>
                Choose one
              </option>
              {choice.options.map((option, index) => (
                <option key={option.label} value={index}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className={choice ? undefined : "sm:col-span-2"}>
          <label htmlFor={`${id}-locality`} className="field-label">
            Society or area
          </label>
          <select
            id={`${id}-locality`}
            name="locality"
            required
            ref={restarted && !choice ? focusOnMount : undefined}
            defaultValue={initialLocality ?? ""}
            className="field"
          >
            <option value="" disabled>
              Choose one
            </option>
            {ENQUIRY_LOCALITIES.map((place) => (
              <option key={place}>{place}</option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor={`${id}-name`} className="field-label">
            Your name
          </label>
          <input
            id={`${id}-name`}
            name="fullName"
            type="text"
            required
            minLength={2}
            autoComplete="name"
            className="field"
          />
        </div>

        <div>
          <label htmlFor={`${id}-phone`} className="field-label">
            Mobile or WhatsApp number
          </label>
          <input
            id={`${id}-phone`}
            name="phone"
            type="tel"
            required
            autoComplete="tel"
            placeholder="+91 98300 12345"
            onChange={() => setPhoneError(false)}
            aria-invalid={phoneError}
            aria-describedby={phoneError ? `${id}-phone-error` : undefined}
            className="field"
          />
          {phoneError && (
            <p id={`${id}-phone-error`} role="alert" className="mt-1.5 text-sm text-[#92352C]">
              {PHONE_ERROR}
            </p>
          )}
        </div>

        {askEmail && (
          <div className="sm:col-span-2">
            <label htmlFor={`${id}-email`} className="field-label">
              Email (optional)
            </label>
            <input
              id={`${id}-email`}
              name="email"
              type="email"
              autoComplete="email"
              className="field"
            />
          </div>
        )}

        {askNotes && (
          <div className="sm:col-span-2">
            <label htmlFor={`${id}-notes`} className="field-label">
              Anything we should know? (optional)
            </label>
            <textarea
              id={`${id}-notes`}
              name="notes"
              rows={3}
              maxLength={1000}
              className="field py-3 leading-[1.6]"
            />
          </div>
        )}
      </div>

      <label className="flex min-h-[44px] cursor-pointer items-center gap-3 text-base text-[#1E211D]">
        <input
          type="checkbox"
          name="whatsappConsent"
          required={Boolean(requiredConsentLabel)}
          className="h-5 w-5 shrink-0 accent-[#3D5266]"
        />
        <span>{requiredConsentLabel ?? "You can reply on WhatsApp"}</span>
      </label>

      {error && (
        <p
          role="alert"
          tabIndex={-1}
          ref={focusOnMount}
          className="rounded-[8px] border border-[#B5453A] bg-[#F8ECEB] px-4 py-3 text-base text-[#92352C]"
        >
          {error}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <button type="submit" disabled={submitting} className="btn btn-dark w-full sm:w-auto">
          <span>{submitting ? "Sending..." : submitLabel}</span>
          <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
        </button>
        <p className="text-sm text-[#5C635A]">We never share your number.</p>
      </div>
    </form>
  );
}

function EnquiryReceipt({
  id,
  sent,
  onRestart,
}: {
  id: string;
  sent: LeadWorkflowResult & { name: string };
  onRestart: () => void;
}) {
  return (
    <div data-testid={`${id}-receipt`}>
      <CheckCircle2 className="h-7 w-7 text-[#2F6248]" aria-hidden="true" />
      <h3
        ref={focusOnMount}
        tabIndex={-1}
        className="mt-3 text-xl font-semibold text-[#262924] outline-none"
      >
        Thank you, {sent.name}. We have your request.
      </h3>
      <dl className="mt-5 grid gap-4 border-y border-[#DDD9D0] py-5 text-base sm:grid-cols-3">
        <div>
          <dt className="text-sm text-[#5C635A]">Your reference</dt>
          <dd data-testid="enquiry-ref" className="type-figure font-semibold text-[#262924]">
            {sent.referenceId}
          </dd>
        </div>
        <div>
          <dt className="text-sm text-[#5C635A]">Your request is with</dt>
          <dd className="font-semibold text-[#262924]">{sent.assignedCoordinator}</dd>
        </div>
        <div>
          <dt className="text-sm text-[#5C635A]">What happens next</dt>
          <dd className="font-semibold text-[#262924]">{sent.slaSummary}</dd>
        </div>
      </dl>
      <div className="mt-6 flex flex-wrap gap-3">
        <a
          href={sent.whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="btn btn-dark"
        >
          <span>Continue on WhatsApp</span>
          <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
        </a>
        <button type="button" onClick={onRestart} className="btn btn-outline">
          Send another request
        </button>
      </div>
    </div>
  );
}
