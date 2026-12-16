"use client";

import { postJson } from "@/lib/api/postJson";
import { WhatsAppButton } from "@/components/sections/WhatsAppButton";
import type {
  IssueCategory,
  RequestUrgency,
  TenantAttachment,
  TenantRequestRecord,
} from "@/lib/submissions/types";
import { AlertTriangle, CheckCircle2, Paperclip } from "lucide-react";
import { useState, type ChangeEvent, type FormEvent } from "react";
import { isValidPhone, normalizePhone, PHONE_ERROR } from "@/lib/api/validation";
import { focusOnMount } from "./focusOnMount";

const MAX_FILE_BYTES = 5 * 1024 * 1024;

interface TenantSupportFormProps {
  defaultUser?: {
    fullName: string;
    phone: string;
    propertyReference: string;
  };
  onRequestCreated?: (record: TenantRequestRecord) => void;
}

export function TenantSupportForm({
  defaultUser,
  onRequestCreated,
}: TenantSupportFormProps) {
  const [tenantName, setTenantName] = useState(defaultUser?.fullName || "");
  const [phone, setPhone] = useState(defaultUser?.phone || "");
  const [propertyReference, setPropertyReference] = useState(
    defaultUser?.propertyReference || ""
  );
  const [issueCategory, setIssueCategory] = useState<IssueCategory>("plumbing");
  const [urgency, setUrgency] = useState<RequestUrgency>("routine");
  const [preferredWindow, setPreferredWindow] = useState(
    "Weekday afternoon (2 pm – 6 pm)"
  );
  const [description, setDescription] = useState("");
  const [attachment, setAttachment] = useState<TenantAttachment | undefined>(
    undefined
  );
  const [websiteHoneypot, setWebsiteHoneypot] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [referenceId, setReferenceId] = useState<string | null>(null);

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    setError(null);
    const file = e.target.files?.[0];
    if (!file) {
      setAttachment(undefined);
      return;
    }

    if (file.size > MAX_FILE_BYTES) {
      setError("Please choose a photo smaller than 5 MB.");
      e.target.value = "";
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      const base64Content = result.includes(",") ? result.split(",")[1] : result;
      setAttachment({
        fileName: file.name,
        mimeType:
          file.type ||
          (/\.hei[cf]$/i.test(file.name) ? "image/heic" : "image/jpeg"),
        sizeBytes: file.size,
        base64Content,
      });
    };
    reader.readAsDataURL(file);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setPhoneError(null);

    if (!isValidPhone(normalizePhone(phone))) {
      setPhoneError(PHONE_ERROR);
      return;
    }

    if (!tenantName.trim() || !propertyReference.trim() || !description.trim()) {
      setError("Please fill in your name, flat number, and what needs attention.");
      return;
    }

    setSubmitting(true);
    try {
      const data = await postJson<{ referenceId: string; receivedAt?: string }>("/api/tenant-requests", {
          tenantName: tenantName.trim(),
          phone: phone.trim(),
          propertyReference: propertyReference.trim(),
          issueCategory,
          urgency,
          preferredWindow,
          description: description.trim(),
          attachment,
          website: websiteHoneypot,
        }, "Unable to send your request right now.");

      setReferenceId(data.referenceId);
      onRequestCreated?.({
        referenceId: data.referenceId,
        propertyReference: propertyReference.trim(),
        issueCategory,
        urgency,
        preferredWindow,
        description: description.trim(),
        status: "received",
        assignedTo: "",
        staffNotes: "",
        createdAt: data.receivedAt || new Date().toISOString(),
        updatedAt: data.receivedAt || new Date().toISOString(),
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not send your request."
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (referenceId) {
    const waText = `Resident Request ${referenceId} — ${tenantName} (${propertyReference}). Category: ${issueCategory}, Urgency: ${urgency}.`;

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
          Thank you, {tenantName}. A named coordinator will reply within 2
          working hours to confirm who is visiting and when. Your reference is{" "}
          <strong className="type-figure font-semibold text-[#262924]" data-testid="tenant-ref">
            {referenceId}
          </strong>
          .
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <WhatsAppButton
            variant="accent"
            label="Share on WhatsApp"
            message={waText}
          />
          <button
            type="button"
            onClick={() => {
              setReferenceId(null);
              setDescription("");
              setAttachment(undefined);
            }}
            className="min-h-[44px] rounded-full border border-[#767D73] bg-[#FFFFFF] px-5 text-base font-medium text-[#262924] transition-colors duration-150 hover:bg-[#EAE6DD]"
          >
            Send another request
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
      <div className="mb-6 border-b border-[#DDD9D0] pb-4">
        <p className="type-eyebrow text-[#3D5266]">Resident Support</p>
        <h2 className="mt-1 text-xl font-semibold text-[#262924]">
          Request a repair
        </h2>
        <p className="mt-1 text-base text-[#5C635A]">
          A named person replies within 2 working hours.
        </p>
      </div>

      {/* Honeypot */}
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

      <div className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="tenant-name"
              className="field-label"
            >
              Your name
            </label>
            <input
              id="tenant-name"
              type="text"
              required
              value={tenantName}
              onChange={(e) => setTenantName(e.target.value)}
              placeholder="Riya Sen"
              className="field"
            />
          </div>

          <div>
            <label
              htmlFor="tenant-phone"
              className="field-label"
            >
              Phone
            </label>
            <input
              id="tenant-phone"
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
              aria-describedby={phoneError ? "tenant-phone-error" : undefined}
              className="field"
            />
            {phoneError && (
              <p id="tenant-phone-error" role="alert" className="mt-1.5 flex items-center gap-1.5 text-sm text-[#92352C]">
                <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{phoneError}</span>
              </p>
            )}
          </div>
        </div>

        <div>
          <label
            htmlFor="tenant-property"
            className="field-label"
          >
            Flat
          </label>
          <input
            id="tenant-property"
            type="text"
            required
            value={propertyReference}
            onChange={(e) => setPropertyReference(e.target.value)}
            readOnly={Boolean(defaultUser?.propertyReference)}
            placeholder="e.g. Flat 3B, Godrej Se7en, Joka"
            className="field read-only:border-[#DDD9D0] read-only:bg-[#F5F3EE]"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label
              htmlFor="tenant-category"
              className="field-label"
            >
              Area of issue
            </label>
            <select
                id="tenant-category"
                value={issueCategory}
                onChange={(e) =>
                  setIssueCategory(e.target.value as IssueCategory)
                }
                className="field"
              >
                <option value="plumbing">Plumbing / Water</option>
                <option value="electrical">Electrical</option>
                <option value="appliance">Appliance / Fixture</option>
                <option value="carpentry-locks">Carpentry / Door / Lock</option>
                <option value="seepage-painting">Seepage / Wall</option>
                <option value="society-common">Society / Common Area</option>
                <option value="other">Other</option>
              </select>
          </div>

          <div>
            <label
              htmlFor="tenant-urgency"
              className="field-label"
            >
              Urgency
            </label>
            <select
                id="tenant-urgency"
                value={urgency}
                onChange={(e) => setUrgency(e.target.value as RequestUrgency)}
                className="field"
              >
                <option value="routine">Routine (24–48 hrs)</option>
                <option value="urgent">Urgent (active leak / power fault)</option>
              </select>
          </div>

          <div className="sm:col-span-2 lg:col-span-1">
            <label
              htmlFor="tenant-window"
              className="field-label"
            >
              Preferred visit time
            </label>
            <select
                id="tenant-window"
                value={preferredWindow}
                onChange={(e) => setPreferredWindow(e.target.value)}
                className="field"
              >
                <option value="Weekday morning (10 am – 1 pm)">
                  Weekday morning (10 am – 1 pm)
                </option>
                <option value="Weekday afternoon (2 pm – 6 pm)">
                  Weekday afternoon (2 pm – 6 pm)
                </option>
                <option value="Saturday (10 am – 5 pm)">
                  Saturday (10 am – 5 pm)
                </option>
              </select>
          </div>
        </div>

        <div>
          <label
            htmlFor="tenant-description"
            className="field-label"
          >
            What needs attention?
          </label>
          <textarea
            id="tenant-description"
            required
            rows={4}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Kitchen tap is leaking under the sink."
            className="field py-3 leading-[1.6]"
          />
        </div>

        <div>
          <span className="field-label mb-2">
            Photos (optional)
          </span>
          <input
            id="tenant-photo"
            type="file"
            // Leaving HEIC out makes iPhones convert photos to JPEG before upload.
            accept="image/jpeg,image/png,image/webp"
            onChange={handleFileChange}
            className="peer sr-only"
          />
          <label
            htmlFor="tenant-photo"
            className="inline-flex peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[#3D5266] min-h-[48px] w-full cursor-pointer items-center gap-2.5 rounded-[8px] border border-[#767D73] bg-[#FFFFFF] px-4 text-base text-[#1E211D] transition-colors duration-150 hover:bg-[#EAE6DD]"
          >
            <Paperclip className="h-4 w-4 shrink-0 text-[#3D5266]" aria-hidden="true" />
            <span className="truncate">
              {attachment
                ? `Added: ${attachment.fileName}`
                : "+ Add photos (up to 5 MB)"}
            </span>
          </label>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="min-h-[48px] w-full rounded-full bg-[#D4943A] px-7 text-base font-semibold text-[#1E211D] transition-colors duration-150 hover:bg-[#C0822D] disabled:opacity-60 sm:w-auto"
        >
          {submitting ? "Sending..." : "Send request"}
        </button>
      </div>
    </form>
  );
}
