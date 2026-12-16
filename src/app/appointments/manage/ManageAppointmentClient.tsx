"use client";

import { CalendarDatePicker } from "@/components/forms/CalendarDatePicker";
import { postJson } from "@/lib/api/postJson";
import { Calendar, CheckCircle2, Clock } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";

interface AppointmentSummary {
  referenceId: string;
  appointmentType: string;
  fullName: string;
  locality: string;
  scheduledDate: string;
  timeSlot: string;
  status: string;
}

interface SlotItem {
  slot: string;
  available: boolean;
}

export function ManageAppointmentClient() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token")?.trim() || "";

  const [appointment, setAppointment] = useState<AppointmentSummary | null>(null);
  const [loading, setLoading] = useState(Boolean(token));
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [newDate, setNewDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    if (d.getDay() === 0) d.setDate(d.getDate() + 1);
    return d.toISOString().slice(0, 10);
  });
  const [slots, setSlots] = useState<SlotItem[]>([]);
  const [selectedSlot, setSelectedSlot] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!token) return;
    let active = true;
    fetch(`/api/appointments/manage?token=${encodeURIComponent(token)}`)
      .then((res) => res.json())
      .then((data: { ok?: boolean; appointment?: AppointmentSummary; error?: string }) => {
        if (!active) return;
        if (data.ok && data.appointment) {
          setAppointment(data.appointment);
        } else {
          setError(data.error || "We could not find an appointment for this link.");
        }
      })
      .catch(() => {
        if (active) setError("Could not load your appointment right now.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token]);

  useEffect(() => {
    let active = true;
    fetch(`/api/appointments/slots?date=${encodeURIComponent(newDate)}`)
      .then((res) => {
        if (!res.ok) throw new Error("Slots unavailable");
        return res.json();
      })
      .then((data: { slots?: SlotItem[] }) => {
        if (!active) return;
        const list = Array.isArray(data.slots) ? data.slots : [];
        setSlots(list);
        const first = list.find((s) => s.available);
        setSelectedSlot(first ? first.slot : "");
      })
      .catch(() => {
        if (active) {
          setSlots([]);
          setSelectedSlot("");
          setError("Could not load available times. Choose another day or reload to retry.");
        }
      });
    return () => {
      active = false;
    };
  }, [newDate]);

  async function handleReschedule(e: FormEvent) {
    e.preventDefault();
    if (!slots.some((item) => item.available && item.slot === selectedSlot)) return;
    setError(null);
    setNotice(null);
    setSaving(true);
    try {
      const reply = await postJson<{ ok: true; appointment: AppointmentSummary }>(
        "/api/appointments/manage",
        { token, action: "reschedule", scheduledDate: newDate, timeSlot: selectedSlot },
        "Could not reschedule your appointment.",
        "PATCH"
      );
      setAppointment(reply.appointment);
      setNotice(`Your appointment has been moved to ${newDate} (${selectedSlot}).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not reschedule right now.");
    } finally {
      setSaving(false);
    }
  }

  async function handleCancel() {
    setError(null);
    setNotice(null);
    setSaving(true);
    try {
      const reply = await postJson<{ ok: true; appointment: AppointmentSummary }>(
        "/api/appointments/manage",
        { token, action: "cancel" },
        "Could not cancel your appointment.",
        "PATCH"
      );
      setAppointment(reply.appointment);
      setNotice("Your appointment has been cancelled.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not cancel right now.");
    } finally {
      setSaving(false);
    }
  }

  if (!token) {
    return (
      <div className="rounded-[12px] border border-[#DDD9D0] bg-[#FFFFFF] p-6 text-base text-[#5C635A]">
        Open the personal appointment link sent in your confirmation email to reschedule or cancel.
      </div>
    );
  }

  if (loading) {
    return (
      <div className="rounded-[12px] border border-[#DDD9D0] bg-[#FFFFFF] p-6 text-base text-[#5C635A]">
        Loading your appointment...
      </div>
    );
  }

  if (!appointment) {
    return (
      <div className="rounded-[12px] border border-[#B5453A] bg-[#F8ECEB] p-6 text-base text-[#92352C]">
        {error || "Appointment link was not found."}
      </div>
    );
  }

  const canModify = appointment.status !== "cancelled" && appointment.status !== "completed";

  return (
    <div className="space-y-6 rounded-[12px] border border-[#DDD9D0] bg-[#FFFFFF] p-6 sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#DDD9D0] pb-5">
        <div>
          <p className="type-eyebrow text-[#3D5266]">Reference {appointment.referenceId}</p>
          <h2 className="mt-1 text-2xl font-semibold text-[#262924]">
            {appointment.scheduledDate} · {appointment.timeSlot}
          </h2>
          <p className="mt-1 text-base text-[#5C635A]">
            {appointment.fullName} · {appointment.locality}
          </p>
        </div>
        <span className="rounded-full bg-[#EEF1F4] px-3.5 py-1 text-xs font-semibold capitalize text-[#3D5266]">
          {appointment.status}
        </span>
      </div>

      {notice && (
        <div className="flex items-center gap-2 rounded-[10px] border border-[#3D7A5A]/40 bg-[#ECF2EE] px-4 py-3 text-sm text-[#2F6248]">
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{notice}</span>
        </div>
      )}
      {error && (
        <p role="alert" className="rounded-[10px] border border-[#B5453A] bg-[#F8ECEB] px-4 py-3 text-sm text-[#92352C]">
          {error}
        </p>
      )}

      {canModify && (
        <form onSubmit={handleReschedule} className="space-y-4">
          <h3 className="text-lg font-semibold text-[#262924]">Pick a new date and time</h3>
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <span className="field-label mb-2">
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="h-4 w-4 text-[#3D5266]" aria-hidden="true" />
                  1. Choose a new date
                </span>
              </span>
              <CalendarDatePicker value={newDate} onChange={(day) => {
                if (day === newDate) return;
                setSlots([]);
                setSelectedSlot("");
                setError(null);
                setNewDate(day);
              }} />
            </div>

            <div>
              <span className="field-label mb-2">
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="h-4 w-4 text-[#3D5266]" aria-hidden="true" />
                  2. Available slots (IST)
                </span>
              </span>
              <div className="grid grid-cols-2 gap-2">
                {slots.map((item) => (
                  <button
                    key={item.slot}
                    type="button"
                    disabled={!item.available}
                    onClick={() => setSelectedSlot(item.slot)}
                    className={`type-figure min-h-[42px] rounded-[8px] border px-3 text-center text-xs font-semibold ${
                      !item.available
                        ? "cursor-not-allowed border-[#DDD9D0] bg-[#EAE6DD]/60 text-[#767D73] line-through"
                        : selectedSlot === item.slot
                          ? "border-[#262924] bg-[#262924] text-[#FFFFFF]"
                          : "border-[#DDD9D0] bg-[#FFFFFF] text-[#262924]"
                    }`}
                  >
                    {item.slot}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-3 pt-2">
            <button type="submit" disabled={saving || !selectedSlot} className="btn btn-dark">
              {saving ? "Updating..." : "Save new time"}
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleCancel()}
              className="btn btn-outline"
            >
              Cancel appointment
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
