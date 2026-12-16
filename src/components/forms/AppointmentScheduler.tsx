"use client";

import { CalendarDatePicker } from "@/components/forms/CalendarDatePicker";
import { readUtmAttribution, trackFunnelEvent } from "@/lib/analytics/trackEvent";
import { postJson } from "@/lib/api/postJson";
import { isValidPhone, normalizePhone, PHONE_ERROR } from "@/lib/api/validation";
import { ENQUIRY_LOCALITIES } from "@/lib/crm/types";
import {
  clearSavedProfile,
  loadSavedProfile,
  saveCustomerProfile,
} from "@/lib/forms/rememberProfile";
import type { AppointmentRecord, AppointmentType } from "@/lib/repositories/appointmentsRepository";
import { Calendar, CheckCircle2, Clock } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { focusOnMount } from "./focusOnMount";

interface SlotItem {
  slot: string;
  available: boolean;
}

interface AppointmentSchedulerProps {
  appointmentType: AppointmentType;
  listingSlug?: string;
  leadReferenceId?: string;
  defaultLocality?: string;
  defaultName?: string;
  defaultPhone?: string;
  defaultEmail?: string;
  sourcePage: string;
  compact?: boolean;
  submitLabel?: string;
}

function nextWorkingDate(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  if (d.getDay() === 0) d.setDate(d.getDate() + 1);
  return d.toISOString().slice(0, 10);
}

export function AppointmentScheduler({
  appointmentType,
  listingSlug,
  leadReferenceId,
  defaultLocality = "",
  defaultName = "",
  defaultPhone = "",
  defaultEmail = "",
  sourcePage,
  compact = false,
  submitLabel = "Confirm appointment slot",
}: AppointmentSchedulerProps) {
  const [date, setDate] = useState<string>(nextWorkingDate);
  const [slots, setSlots] = useState<SlotItem[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(true);
  const [selectedSlot, setSelectedSlot] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState<{
    appointment: AppointmentRecord;
    whatsappUrl: string;
  } | null>(null);

  const [fullName, setFullName] = useState(defaultName);
  const [phone, setPhone] = useState(defaultPhone);
  const [email, setEmail] = useState(defaultEmail);
  const [locality, setLocality] = useState(defaultLocality);
  const [rememberMe, setRememberMe] = useState(false);
  const [usedSavedProfile, setUsedSavedProfile] = useState(false);

  // Hydrate saved customer details if previously consented on this device
  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      const saved = loadSavedProfile();
      if (!saved) return;
      let filled = false;
      if (!defaultName && saved.fullName) {
        setFullName(saved.fullName);
        filled = true;
      }
      if (!defaultPhone && saved.phone) {
        setPhone(saved.phone);
        filled = true;
      }
      if (!defaultEmail && saved.email) {
        setEmail(saved.email);
        filled = true;
      }
      if (!defaultLocality && saved.locality) {
        setLocality(saved.locality);
        filled = true;
      }
      if (filled) setUsedSavedProfile(true);
    });
    return () => {
      active = false;
    };
  }, [defaultEmail, defaultLocality, defaultName, defaultPhone]);

  useEffect(() => {
    let active = true;
    fetch(`/api/appointments/slots?date=${encodeURIComponent(date)}`)
      .then((res) => res.json())
      .then((data: { ok?: boolean; slots?: SlotItem[] }) => {
        if (!active) return;
        const list = Array.isArray(data.slots) ? data.slots : [];
        setSlots(list);
        const firstFree = list.find((s) => s.available);
        setSelectedSlot(firstFree ? firstFree.slot : "");
      })
      .catch(() => {
        if (active) {
          setSlots([]);
          setSelectedSlot("");
        }
      })
      .finally(() => {
        if (active) setLoadingSlots(false);
      });
    return () => {
      active = false;
    };
  }, [date]);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const data = new FormData(e.currentTarget);
    const cleanName = fullName.trim() || defaultName.trim();
    const cleanPhone = normalizePhone(phone || defaultPhone);
    const cleanEmail = (email || defaultEmail).trim();
    const cleanLocality = (defaultLocality || locality).trim();

    if (!selectedSlot) {
      setError("Please select an available time slot.");
      return;
    }
    if (!isValidPhone(cleanPhone)) {
      setError(PHONE_ERROR);
      return;
    }

    setSubmitting(true);
    try {
      const reply = await postJson<{
        ok: true;
        appointment: AppointmentRecord;
        whatsappUrl: string;
      }>(
        "/api/appointments",
        {
          appointmentType,
          listingSlug,
          leadReferenceId,
          fullName: cleanName,
          phone: cleanPhone,
          email: cleanEmail,
          locality: cleanLocality,
          scheduledDate: date,
          timeSlot: selectedSlot,
          notes: String(data.get("notes") ?? "").trim(),
          sourcePage,
          attribution: readUtmAttribution(),
          website: data.get("website"),
        },
        "Could not book that slot right now."
      );
      if (rememberMe) {
        saveCustomerProfile({
          fullName: cleanName,
          phone: cleanPhone,
          email: cleanEmail,
          locality: cleanLocality,
        });
      }
      trackFunnelEvent("booking_completed", listingSlug || appointmentType);
      setConfirmed({
        appointment: reply.appointment,
        whatsappUrl: reply.whatsappUrl,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not book that slot right now.");
    } finally {
      setSubmitting(false);
    }
  }

  if (confirmed) {
    return (
      <div
        data-testid="appointment-receipt"
        className="rounded-[12px] border border-[#3D7A5A]/40 bg-[#ECF2EE] p-5 text-[#1E211D]"
      >
        <div className="flex items-start gap-3">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#2F6248]" aria-hidden="true" />
          <div>
            <h3
              ref={focusOnMount}
              tabIndex={-1}
              className="text-lg font-semibold text-[#262924] outline-none"
            >
              Slot booked for {confirmed.appointment.scheduledDate} · {confirmed.appointment.timeSlot}
            </h3>
            <p className="mt-1 text-sm text-[#1E211D]">
              Reference{" "}
              <span className="type-figure font-semibold">
                {confirmed.appointment.referenceId}
              </span>
              . Our Joka coordinator will confirm and send a reminder before your slot.
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <a
                href={confirmed.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[40px] items-center rounded-full bg-[#262924] px-4 text-sm font-semibold text-[#FFFFFF] hover:bg-[#3D5266]"
              >
                Send confirmation on WhatsApp
              </a>
              {confirmed.appointment.manageToken && (
                <a
                  href={`/appointments/manage?token=${encodeURIComponent(confirmed.appointment.manageToken)}`}
                  className="text-sm font-medium text-[#3D5266] underline underline-offset-4"
                >
                  Reschedule or cancel
                </a>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} data-testid="appointment-form" className="space-y-5">
      <div className="hidden" aria-hidden="true">
        <input type="text" name="website" tabIndex={-1} autoComplete="off" />
      </div>

      {/* Step 1: Visual Calendar Picker */}
      <div>
        <span className="field-label mb-2">
          <span className="inline-flex items-center gap-1.5">
            <Calendar className="h-4 w-4 text-[#3D5266]" aria-hidden="true" />
            1. Choose a date
          </span>
        </span>
        <CalendarDatePicker
          value={date}
          onChange={(nextDate) => {
            setLoadingSlots(true);
            setSelectedSlot("");
            setDate(nextDate);
          }}
        />
      </div>

      {/* Step 2: Clean 2-column Time Slot Grid */}
      <div>
        <span className="field-label mb-2">
          <span className="inline-flex items-center gap-1.5">
            <Clock className="h-4 w-4 text-[#3D5266]" aria-hidden="true" />
            2. Pick a time slot (IST)
          </span>
        </span>
        {loadingSlots ? (
          <p className="text-sm text-[#5C635A]">Checking open slots...</p>
        ) : slots.every((s) => !s.available) ? (
          <p className="text-sm text-[#92352C]">
            No slots open on this date. Pick another day on the calendar above.
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            {slots.map((item) => {
              const active = selectedSlot === item.slot;
              return (
                <button
                  key={item.slot}
                  type="button"
                  disabled={!item.available}
                  onClick={() => setSelectedSlot(item.slot)}
                  className={`type-figure min-h-[42px] rounded-[8px] border px-3 text-center text-xs font-semibold transition-colors ${
                    !item.available
                      ? "cursor-not-allowed border-[#DDD9D0] bg-[#EAE6DD]/60 text-[#767D73] line-through"
                      : active
                        ? "border-[#262924] bg-[#262924] text-[#FFFFFF]"
                        : "border-[#DDD9D0] bg-[#FFFFFF] text-[#262924] hover:border-[#3D5266]"
                  }`}
                >
                  {item.slot}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Step 3: Contact Details (only non-redundant fields) */}
      {!compact && (
        <div className="space-y-3.5 border-t border-[#DDD9D0] pt-4">
          {usedSavedProfile && (
            <div className="flex items-center justify-between rounded-[8px] bg-[#EDF0F2] px-3 py-2 text-xs text-[#3D5266]">
              <span>Filled with your saved details from last time.</span>
              <button
                type="button"
                onClick={() => {
                  clearSavedProfile();
                  setFullName(defaultName);
                  setPhone(defaultPhone);
                  setEmail(defaultEmail);
                  setLocality(defaultLocality);
                  setUsedSavedProfile(false);
                }}
                className="font-semibold underline underline-offset-2"
              >
                Clear
              </button>
            </div>
          )}

          <div className="grid gap-3.5 sm:grid-cols-2">
            <div>
              <label htmlFor={`apt-name-${appointmentType}`} className="field-label">
                Your name
              </label>
              <input
                id={`apt-name-${appointmentType}`}
                name="fullName"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="field"
              />
            </div>
            <div>
              <label htmlFor={`apt-phone-${appointmentType}`} className="field-label">
                Mobile or WhatsApp number
              </label>
              <input
                id={`apt-phone-${appointmentType}`}
                name="phone"
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98300 12345"
                className="field"
              />
            </div>
          </div>

          <div className={defaultLocality ? undefined : "grid gap-3.5 sm:grid-cols-2"}>
            <div>
              <label htmlFor={`apt-email-${appointmentType}`} className="field-label">
                Email (for confirmation &amp; reminders)
              </label>
              <input
                id={`apt-email-${appointmentType}`}
                name="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="field"
              />
            </div>

            {!defaultLocality && (
              <div>
                <label htmlFor={`apt-locality-${appointmentType}`} className="field-label">
                  Society or area
                </label>
                <select
                  id={`apt-locality-${appointmentType}`}
                  name="locality"
                  required
                  value={locality}
                  onChange={(e) => setLocality(e.target.value)}
                  className="field"
                >
                  <option value="" disabled>
                    Choose one
                  </option>
                  {ENQUIRY_LOCALITIES.map((place) => (
                    <option key={place} value={place}>
                      {place}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <label className="flex cursor-pointer items-center gap-2.5 text-xs text-[#5C635A]">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="h-4 w-4 accent-[#3D5266]"
            />
            <span>Remember my details on this device so I do not have to retype them</span>
          </label>
        </div>
      )}

      {error && (
        <p
          role="alert"
          className="rounded-[8px] border border-[#B5453A] bg-[#F8ECEB] px-4 py-3 text-sm text-[#92352C]"
        >
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={submitting || !selectedSlot}
        className="btn btn-dark w-full"
      >
        {submitting ? "Booking slot..." : submitLabel}
      </button>
    </form>
  );
}
