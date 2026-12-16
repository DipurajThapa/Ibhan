"use client";

import { AppointmentScheduler } from "@/components/forms/AppointmentScheduler";
import { readUtmAttribution, trackFunnelEvent } from "@/lib/analytics/trackEvent";
import { postJson } from "@/lib/api/postJson";
import { loadSavedProfile, saveCustomerProfile } from "@/lib/forms/rememberProfile";
import { CheckCircle2 } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";

interface RentalPropertySidebarProps {
  listingSlug: string;
  society: string;
  locality: string;
}

export function RentalPropertySidebar({
  listingSlug,
  society,
  locality,
}: RentalPropertySidebarProps) {
  const [mode, setMode] = useState<"visit" | "apply">("visit");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [applicationRef, setApplicationRef] = useState<string | null>(null);
  const [applicantName, setApplicantName] = useState("");
  const [applicantPhone, setApplicantPhone] = useState("");
  const [applicantEmail, setApplicantEmail] = useState("");
  const [rememberMe, setRememberMe] = useState(false);

  useEffect(() => {
    trackFunnelEvent("listing_view", listingSlug);
  }, [listingSlug]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      const saved = loadSavedProfile();
      if (!saved) return;
      if (saved.fullName) setApplicantName(saved.fullName);
      if (saved.phone) setApplicantPhone(saved.phone);
      if (saved.email) setApplicantEmail(saved.email);
    });
    return () => {
      active = false;
    };
  }, []);

  async function handleApply(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    const data = new FormData(e.currentTarget);
    try {
      const res = await postJson<{
        ok: true;
        application: { referenceId: string };
      }>(
        "/api/rentals/apply",
        {
          listingSlug,
          applicantName: String(data.get("applicantName") || "").trim(),
          applicantPhone: String(data.get("applicantPhone") || "").trim(),
          applicantEmail: String(data.get("applicantEmail") || "").trim(),
          occupantCount: Number(data.get("occupantCount") || 1),
          occupation: String(data.get("occupation") || "").trim(),
          desiredMoveIn: String(data.get("desiredMoveIn") || "").trim(),
          notes: String(data.get("notes") || "").trim(),
          attribution: readUtmAttribution(),
          website: String(data.get("website") || ""),
        },
        "Could not submit your rental application right now."
      );
      trackFunnelEvent("form_submit", `rental-apply:${listingSlug}`);
      if (rememberMe) {
        saveCustomerProfile({
          fullName: String(data.get("applicantName") || ""),
          phone: String(data.get("applicantPhone") || ""),
          email: String(data.get("applicantEmail") || ""),
          locality,
        });
      }
      setApplicationRef(res.application.referenceId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not submit your application.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-5">
      <div
        role="group"
        aria-label="Choose visit or application"
        className="grid grid-cols-2 gap-2 rounded-[10px] border border-[#DDD9D0] bg-[#FFFFFF] p-1"
      >
        <button
          type="button"
          onClick={() => setMode("visit")}
          className={`min-h-[40px] rounded-[8px] text-sm font-semibold transition-colors ${
            mode === "visit"
              ? "bg-[#262924] text-[#FFFFFF]"
              : "text-[#262924] hover:bg-[#F5F3EE]"
          }`}
        >
          Book a visit
        </button>
        <button
          type="button"
          onClick={() => setMode("apply")}
          className={`min-h-[40px] rounded-[8px] text-sm font-semibold transition-colors ${
            mode === "apply"
              ? "bg-[#262924] text-[#FFFFFF]"
              : "text-[#262924] hover:bg-[#F5F3EE]"
          }`}
        >
          Apply for this flat
        </button>
      </div>

      {mode === "visit" ? (
        <div>
          <h2 className="text-2xl font-semibold text-[#262924]">
            Book a guided property visit
          </h2>
          <p className="mt-2 text-sm leading-[1.6] text-[#5C635A]">
            Pick a Monday to Saturday slot. Our Joka coordinator meets you at{" "}
            {society} with the keys and walks you through the flat and society rules.
          </p>
          <div className="mt-5">
            <AppointmentScheduler
              appointmentType="property_visit"
              listingSlug={listingSlug}
              defaultLocality={locality}
              sourcePage={`/rentals/${listingSlug}`}
              submitLabel="Book property visit"
            />
          </div>
        </div>
      ) : applicationRef ? (
        <div
          data-testid="rental-application-receipt"
          className="rounded-[12px] border border-[#3D7A5A]/40 bg-[#ECF2EE] p-5"
        >
          <div className="flex items-start gap-3">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#2F6248]" aria-hidden="true" />
            <div>
              <h3 className="text-lg font-semibold text-[#262924]">
                Application received ({applicationRef})
              </h3>
              <p className="mt-1 text-sm text-[#1E211D]">
                Our Joka rentals coordinator will review your details, confirm ID
                verification steps, and share your application with the flat owner.
              </p>
            </div>
          </div>
        </div>
      ) : (
        <div>
          <h2 className="text-2xl font-semibold text-[#262924]">
            Submit your rental application
          </h2>
          <p className="mt-2 text-sm leading-[1.6] text-[#5C635A]">
            Ready to move forward? Share your details below so our coordinator can
            verify documents and request owner approval.
          </p>

          <form onSubmit={handleApply} className="mt-5 space-y-4">
            <div className="hidden" aria-hidden="true">
              <input type="text" name="website" tabIndex={-1} autoComplete="off" />
            </div>
            <div>
              <label htmlFor="app-name" className="field-label">
                Full name
              </label>
              <input
                id="app-name"
                name="applicantName"
                required
                value={applicantName}
                onChange={(e) => setApplicantName(e.target.value)}
                className="field"
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="app-phone" className="field-label">
                  Mobile or WhatsApp number
                </label>
                <input
                  id="app-phone"
                  name="applicantPhone"
                  type="tel"
                  required
                  value={applicantPhone}
                  onChange={(e) => setApplicantPhone(e.target.value)}
                  placeholder="+91 98300 12345"
                  className="field"
                />
              </div>
              <div>
                <label htmlFor="app-email" className="field-label">
                  Email address
                </label>
                <input
                  id="app-email"
                  name="applicantEmail"
                  type="email"
                  required
                  value={applicantEmail}
                  onChange={(e) => setApplicantEmail(e.target.value)}
                  className="field"
                />
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="app-occupants" className="field-label">
                  Number of occupants
                </label>
                <input
                  id="app-occupants"
                  name="occupantCount"
                  type="number"
                  min={1}
                  max={10}
                  defaultValue={2}
                  className="field"
                />
              </div>
              <div>
                <label htmlFor="app-movein" className="field-label">
                  Preferred move-in date
                </label>
                <input id="app-movein" name="desiredMoveIn" type="date" className="field" />
              </div>
            </div>
            <div>
              <label htmlFor="app-occupation" className="field-label">
                Occupation / employer
              </label>
              <input
                id="app-occupation"
                name="occupation"
                placeholder="e.g., Senior Analyst, TCS"
                className="field"
              />
            </div>
            <div>
              <label htmlFor="app-notes" className="field-label">
                Notes or questions (optional)
              </label>
              <textarea id="app-notes" name="notes" rows={2} className="field py-2" />
            </div>

            {error && (
              <p role="alert" className="rounded-[8px] border border-[#B5453A] bg-[#F8ECEB] px-4 py-3 text-sm text-[#92352C]">
                {error}
              </p>
            )}

            <label className="flex cursor-pointer items-center gap-2.5 text-xs text-[#5C635A]">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="h-4 w-4 accent-[#3D5266]"
              />
              <span>Remember my details on this device for faster bookings</span>
            </label>

            <button type="submit" disabled={submitting} className="btn btn-dark w-full">
              {submitting ? "Submitting..." : "Submit rental application"}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
