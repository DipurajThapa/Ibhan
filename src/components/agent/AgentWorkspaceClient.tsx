"use client";

import { fetchOrExplain } from "@/lib/api/postJson";
import type { AuthUser } from "@/lib/auth/session";
import type { ConsultationRecord } from "@/lib/repositories/agentsRepository";
import { Calendar, ClipboardList, LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { PropertyProfileEditor } from "@/components/properties/PropertyProfileEditor";

interface AgentLeadRow {
  id: number;
  reference_id: string;
  full_name: string;
  phone: string;
  locality: string;
  lead_type: string;
  stage: string;
  priority: string;
  next_action: string;
}

interface AgentAppointmentRow {
  id: number;
  reference_id: string;
  lead_id: number | null;
  appointment_type: string;
  full_name: string;
  phone: string;
  locality: string;
  scheduled_date: string;
  time_slot: string;
  status: string;
}

export function AgentWorkspaceClient({ user }: { user: AuthUser }) {
  const router = useRouter();
  const [properties, setProperties] = useState<Array<{ id: number; code: string; society: string }>>([]);
  const [profileFlat, setProfileFlat] = useState("");
  const [leads, setLeads] = useState<AgentLeadRow[]>([]);
  const [appointments, setAppointments] = useState<AgentAppointmentRow[]>([]);
  const [consultations, setConsultations] = useState<ConsultationRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [visitAptId, setVisitAptId] = useState<number | null>(null);
  const [visitForm, setVisitForm] = useState({
    attended: true,
    interestLevel: "high" as "high" | "medium" | "low" | "not_interested",
    feedback: "",
    objections: "",
    alternativeRequirements: "",
    nextAction: "",
  });
  const [inspectionForm, setInspectionForm] = useState({
    propertyId: "",
    visitDate: new Date().toISOString().slice(0, 10),
    meterReading: "",
    roomsAired: true,
    tapsRun: true,
    drainsClear: true,
    summary: "",
  });

  const [form, setForm] = useState({
    leadId: "",
    appointmentId: "",
    outcome: "Interested, sending proposal",
    requirements: "",
    objections: "",
    quotedPackage: "Vacant flat care (monthly)",
    nextAction: "",
    followUpDate: "",
  });

  useEffect(() => {
    let active = true;
    fetchOrExplain("/api/agent/workspace")
      .then((res) => {
        if (!res.ok) throw new Error("Could not open the workspace. Sign in again or contact the administrator.");
        return res.json();
      })
      .then(
        (data: {
          properties?: typeof properties;
          leads?: AgentLeadRow[];
          appointments?: AgentAppointmentRow[];
          consultations?: ConsultationRecord[];
        }) => {
          if (!active) return;
          setProperties(data.properties || []);
          setLeads(data.leads || []);
          setAppointments(data.appointments || []);
          setConsultations(data.consultations || []);
          if (data.leads?.[0]) {
            setForm((prev) => ({ ...prev, leadId: String(data.leads![0].id) }));
          }
        }
      )
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : "Could not load workspace.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleSaveInspection(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setSaving(true);
    try {
      const res = await fetchOrExplain("/api/agent/inspections", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          propertyId: Number(inspectionForm.propertyId),
          visitDate: inspectionForm.visitDate,
          meterReading: inspectionForm.meterReading,
          checklist: {
            roomsAired: inspectionForm.roomsAired,
            tapsRun: inspectionForm.tapsRun,
            drainsClear: inspectionForm.drainsClear,
          },
          summary: inspectionForm.summary,
        }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error || "Could not publish inspection report.");
      }
      setNotice("Property inspection report published to the Owner Portal.");
      setInspectionForm((prev) => ({ ...prev, meterReading: "", summary: "" }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save inspection.");
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveVisitOutcome(e: FormEvent) {
    e.preventDefault();
    if (!visitAptId) return;
    setError(null);
    setNotice(null);
    setSaving(true);
    try {
      const res = await fetchOrExplain(`/api/agent/visits/${visitAptId}/outcome`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(visitForm),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error || "Could not save visit outcome.");
      }
      setNotice("Property visit outcome recorded and pipeline updated.");
      setAppointments((prev) =>
        prev.map((a) =>
          a.id === visitAptId
            ? { ...a, status: visitForm.attended ? "completed" : "no_show" }
            : a
        )
      );
      setVisitAptId(null);
      setVisitForm({
        attended: true,
        interestLevel: "high",
        feedback: "",
        objections: "",
        alternativeRequirements: "",
        nextAction: "",
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save visit outcome.");
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveConsultation(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setSaving(true);
    try {
      const res = await fetchOrExplain("/api/agent/consultations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          leadId: Number(form.leadId),
          appointmentId: form.appointmentId ? Number(form.appointmentId) : undefined,
          outcome: form.outcome,
          requirements: form.requirements,
          objections: form.objections,
          quotedPackage: form.quotedPackage,
          nextAction: form.nextAction,
          followUpDate: form.followUpDate,
        }),
      });
      const body = (await res.json()) as {
        ok?: boolean;
        consultation?: ConsultationRecord;
        error?: string;
      };
      if (!res.ok || !body.consultation) {
        throw new Error(body.error || "Could not save consultation notes.");
      }
      setConsultations((prev) => [body.consultation!, ...prev]);
      setNotice("Consultation outcome saved and follow-up task created.");
      setForm((prev) => ({
        ...prev,
        requirements: "",
        objections: "",
        nextAction: "",
      }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed.");
    } finally {
      setSaving(false);
    }
  }

  async function handleSignOut() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.refresh();
  }

  return (
    <div data-testid="agent-workspace" className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#DDD9D0] pb-6">
        <div>
          <p className="type-eyebrow text-[#3D5266]">Ibhan Coordinator Workspace</p>
          <h1 className="mt-1 text-3xl font-semibold text-[#262924]">
            Assigned Leads &amp; Consultations
          </h1>
          <p className="mt-1 text-sm text-[#5C635A]">
            Signed in as {user.fullName} ({user.email})
          </p>
        </div>
        <button
          type="button"
          onClick={() => void handleSignOut()}
          className="inline-flex min-h-[42px] items-center gap-2 rounded-full border border-[#767D73] bg-[#FFFFFF] px-4 text-sm font-semibold text-[#262924] hover:bg-[#EAE6DD]"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          <span>Sign out</span>
        </button>
      </div>

      {notice && (
        <div className="rounded-[10px] border border-[#3D7A5A]/40 bg-[#ECF2EE] px-4 py-3 text-sm text-[#2F6248]">
          {notice}
        </div>
      )}
      {error && (
        <div className="rounded-[10px] border border-[#B5453A] bg-[#F8ECEB] px-4 py-3 text-sm text-[#92352C]">
          {error}
        </div>
      )}

      {loading ? (
        <p className="text-base text-[#5C635A]">Loading your assigned schedule...</p>
      ) : (
        <div className="grid gap-8 lg:grid-cols-12">
          {/* Left: Structured Consultation Outcome Form */}
          <div className="rounded-[12px] border border-[#DDD9D0] bg-[#FFFFFF] p-6 lg:col-span-6">
            <div className="flex items-center gap-2">
              <ClipboardList className="h-5 w-5 text-[#3D5266]" aria-hidden="true" />
              <h2 className="text-xl font-semibold text-[#262924]">
                Record consultation outcome
              </h2>
            </div>

            <form onSubmit={handleSaveConsultation} className="mt-5 space-y-4">
              <div>
                <label htmlFor="consult-lead" className="field-label">
                  Assigned lead
                </label>
                <select
                  id="consult-lead"
                  required
                  value={form.leadId}
                  onChange={(e) => setForm({ ...form, leadId: e.target.value })}
                  className="field"
                >
                  <option value="" disabled>
                    Select a lead
                  </option>
                  {leads.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.reference_id} · {l.full_name} ({l.locality})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="consult-outcome" className="field-label">
                    Discussion outcome
                  </label>
                  <input
                    id="consult-outcome"
                    required
                    value={form.outcome}
                    onChange={(e) => setForm({ ...form, outcome: e.target.value })}
                    className="field"
                  />
                </div>
                <div>
                  <label htmlFor="consult-package" className="field-label">
                    Recommended package
                  </label>
                  <input
                    id="consult-package"
                    value={form.quotedPackage}
                    onChange={(e) => setForm({ ...form, quotedPackage: e.target.value })}
                    className="field"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="consult-req" className="field-label">
                  Owner requirements
                </label>
                <textarea
                  id="consult-req"
                  rows={2}
                  value={form.requirements}
                  onChange={(e) => setForm({ ...form, requirements: e.target.value })}
                  className="field py-2"
                />
              </div>

              <div>
                <label htmlFor="consult-obj" className="field-label">
                  Questions or concerns raised
                </label>
                <textarea
                  id="consult-obj"
                  rows={2}
                  value={form.objections}
                  onChange={(e) => setForm({ ...form, objections: e.target.value })}
                  className="field py-2"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="consult-next" className="field-label">
                    Agreed next action
                  </label>
                  <input
                    id="consult-next"
                    value={form.nextAction}
                    onChange={(e) => setForm({ ...form, nextAction: e.target.value })}
                    placeholder="Send agreement draft by Friday"
                    className="field"
                  />
                </div>
                <div>
                  <label htmlFor="consult-date" className="field-label">
                    Follow-up date
                  </label>
                  <input
                    id="consult-date"
                    type="date"
                    required={form.nextAction.trim().length > 0}
                    value={form.followUpDate}
                    onChange={(e) => setForm({ ...form, followUpDate: e.target.value })}
                    className="field"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={saving || !form.leadId}
                className="btn btn-dark w-full sm:w-auto"
              >
                {saving ? "Saving..." : "Save consultation outcome"}
              </button>
            </form>
          </div>

          {/* Right: Upcoming Appointments, Completed Visits & Site Inspections */}
          <div className="space-y-6 lg:col-span-6">
            <div className="rounded-[12px] border border-[#DDD9D0] bg-[#FFFFFF] p-6">
              <div className="flex items-center gap-2">
                <Calendar className="h-5 w-5 text-[#3D5266]" aria-hidden="true" />
                <h2 className="text-lg font-semibold text-[#262924]">
                  Upcoming appointments (
                  {
                    appointments.filter(
                      (a) => a.status === "scheduled" || a.status === "confirmed"
                    ).length
                  }
                  )
                </h2>
              </div>
              {appointments.filter(
                (a) => a.status === "scheduled" || a.status === "confirmed"
              ).length === 0 ? (
                <p className="mt-3 text-sm text-[#5C635A]">No upcoming appointments in your queue.</p>
              ) : (
                <ul className="mt-3 divide-y divide-[#EAE6DD] text-sm">
                  {appointments
                    .filter((a) => a.status === "scheduled" || a.status === "confirmed")
                    .map((apt) => (
                    <li key={apt.id} className="py-3">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <p className="font-semibold text-[#262924]">
                            {apt.scheduled_date} · {apt.time_slot} ({apt.status})
                          </p>
                          <p className="text-[#5C635A]">
                            {apt.full_name} · {apt.phone} · {apt.locality}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setVisitAptId(visitAptId === apt.id ? null : apt.id)
                          }
                          className="rounded-full border border-[#DDD9D0] bg-[#F5F3EE] px-3 py-1 text-xs font-semibold text-[#262924] hover:bg-[#EAE6DD]"
                        >
                          {visitAptId === apt.id ? "Close" : "Record visit outcome"}
                        </button>
                      </div>

                      {visitAptId === apt.id && (
                        <form
                          onSubmit={handleSaveVisitOutcome}
                          className="mt-3 space-y-3 rounded-[10px] border border-[#DDD9D0] bg-[#F5F3EE] p-3.5"
                        >
                          <div className="grid gap-3 sm:grid-cols-2">
                            <label className="flex items-center gap-2 text-xs font-semibold text-[#262924]">
                              <input
                                type="checkbox"
                                checked={visitForm.attended}
                                onChange={(e) =>
                                  setVisitForm({ ...visitForm, attended: e.target.checked })
                                }
                                className="h-4 w-4 accent-[#3D5266]"
                              />
                              <span>Prospect attended visit</span>
                            </label>
                            <select
                              value={visitForm.interestLevel}
                              onChange={(e) =>
                                setVisitForm({
                                  ...visitForm,
                                  interestLevel: e.target.value as
                                    | "high"
                                    | "medium"
                                    | "low"
                                    | "not_interested",
                                })
                              }
                              className="min-h-[36px] rounded-[6px] border border-[#DDD9D0] bg-[#FFFFFF] px-2.5 text-xs"
                            >
                              <option value="high">Interest: High</option>
                              <option value="medium">Interest: Medium</option>
                              <option value="low">Interest: Low</option>
                              <option value="not_interested">Not interested</option>
                            </select>
                          </div>
                          <input
                            type="text"
                            placeholder="Feedback or objections (budget, commute, layout)"
                            value={visitForm.objections}
                            onChange={(e) =>
                              setVisitForm({ ...visitForm, objections: e.target.value })
                            }
                            className="field min-h-[38px] text-xs"
                          />
                          <div className="grid gap-2 sm:grid-cols-2">
                            <input
                              type="text"
                              placeholder="Alternative flat requirements (optional)"
                              value={visitForm.alternativeRequirements}
                              onChange={(e) =>
                                setVisitForm({
                                  ...visitForm,
                                  alternativeRequirements: e.target.value,
                                })
                              }
                              className="field min-h-[38px] text-xs"
                            />
                            <input
                              type="text"
                              placeholder="Next action (e.g. Share offer terms)"
                              value={visitForm.nextAction}
                              onChange={(e) =>
                                setVisitForm({ ...visitForm, nextAction: e.target.value })
                              }
                              className="field min-h-[38px] text-xs"
                            />
                          </div>
                          <button
                            type="submit"
                            disabled={saving}
                            className="btn btn-dark min-h-[36px] px-4 py-1.5 text-xs"
                          >
                            {saving ? "Saving..." : "Save visit outcome"}
                          </button>
                        </form>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-[12px] border border-[#DDD9D0] bg-[#FFFFFF] p-6">
              <h2 className="text-lg font-semibold text-[#262924]">
                Completed or past visits (
                {
                  appointments.filter(
                    (a) => a.status !== "scheduled" && a.status !== "confirmed"
                  ).length
                }
                )
              </h2>
              {appointments.filter(
                (a) => a.status !== "scheduled" && a.status !== "confirmed"
              ).length === 0 ? (
                <p className="mt-2 text-sm text-[#5C635A]">No completed visits yet.</p>
              ) : (
                <ul className="mt-3 divide-y divide-[#EAE6DD] text-sm">
                  {appointments
                    .filter((a) => a.status !== "scheduled" && a.status !== "confirmed")
                    .slice(0, 6)
                    .map((apt) => (
                      <li key={apt.id} className="py-2.5">
                        <p className="font-semibold text-[#262924]">
                          {apt.scheduled_date} · {apt.time_slot} ({apt.status.replace(/_/g, " ")})
                        </p>
                        <p className="text-xs text-[#5C635A]">
                          {apt.full_name} · {apt.locality}
                        </p>
                      </li>
                    ))}
                </ul>
              )}
            </div>

            <div className="rounded-[12px] border border-[#DDD9D0] bg-[#FFFFFF] p-6">
              <h2 className="text-lg font-semibold text-[#262924]">Update flat details</h2>
              <p className="mt-1 text-xs text-[#5C635A]">
                Size, furnishing and similar facts save straight away. Rent, deposit, tenant
                preference and availability wait for the owner to confirm.
              </p>
              <select
                aria-label="Flat to update"
                value={profileFlat}
                onChange={(e) => setProfileFlat(e.target.value)}
                className="field mt-3"
              >
                <option value="">{properties.length ? "Select property" : "No assigned properties"}</option>
                {properties.map((property) => (
                  <option key={property.id} value={property.id}>{property.code} · {property.society}</option>
                ))}
              </select>
              {profileFlat && <PropertyProfileEditor key={profileFlat} propertyId={Number(profileFlat)} />}
            </div>

            <div className="rounded-[12px] border border-[#DDD9D0] bg-[#FFFFFF] p-6">
              <h2 className="text-lg font-semibold text-[#262924]">
                Log site inspection report
              </h2>
              <form onSubmit={handleSaveInspection} className="mt-3 space-y-3 text-sm">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="insp-prop" className="field-label">
                      Assigned property
                    </label>
                    <select
                      id="insp-prop"
                      required
                      value={inspectionForm.propertyId}
                      onChange={(e) =>
                        setInspectionForm({ ...inspectionForm, propertyId: e.target.value })
                      }
                      className="field"
                    >
                      <option value="">{properties.length ? "Select property" : "No assigned properties"}</option>
                      {properties.map((property) => (
                        <option key={property.id} value={property.id}>{property.code} · {property.society}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="insp-date" className="field-label">
                      Visit date
                    </label>
                    <input
                      id="insp-date"
                      type="date"
                      required
                      value={inspectionForm.visitDate}
                      onChange={(e) =>
                        setInspectionForm({ ...inspectionForm, visitDate: e.target.value })
                      }
                      className="field"
                    />
                  </div>
                </div>
                <input
                  type="text"
                  placeholder="Electricity meter reading (e.g. 14820 kWh)"
                  value={inspectionForm.meterReading}
                  onChange={(e) =>
                    setInspectionForm({ ...inspectionForm, meterReading: e.target.value })
                  }
                  className="field"
                />
                <div className="flex flex-wrap gap-4 text-xs text-[#262924]">
                  <label className="flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={inspectionForm.roomsAired}
                      onChange={(e) =>
                        setInspectionForm({ ...inspectionForm, roomsAired: e.target.checked })
                      }
                      className="h-4 w-4 accent-[#3D5266]"
                    />
                    <span>Rooms aired</span>
                  </label>
                  <label className="flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={inspectionForm.tapsRun}
                      onChange={(e) =>
                        setInspectionForm({ ...inspectionForm, tapsRun: e.target.checked })
                      }
                      className="h-4 w-4 accent-[#3D5266]"
                    />
                    <span>Taps &amp; flushes run</span>
                  </label>
                  <label className="flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={inspectionForm.drainsClear}
                      onChange={(e) =>
                        setInspectionForm({ ...inspectionForm, drainsClear: e.target.checked })
                      }
                      className="h-4 w-4 accent-[#3D5266]"
                    />
                    <span>Balcony drains clear</span>
                  </label>
                </div>
                <textarea
                  rows={2}
                  required
                  placeholder="Inspection summary for owner (dampness, fittings, keys)"
                  value={inspectionForm.summary}
                  onChange={(e) =>
                    setInspectionForm({ ...inspectionForm, summary: e.target.value })
                  }
                  className="field py-2"
                />
                <button
                  type="submit"
                  disabled={saving}
                  className="btn btn-dark min-h-[38px] px-4 py-1.5 text-xs"
                >
                  {saving ? "Publishing..." : "Publish inspection report"}
                </button>
              </form>
            </div>

            <div className="rounded-[12px] border border-[#DDD9D0] bg-[#FFFFFF] p-6">
              <h2 className="text-lg font-semibold text-[#262924]">
                Recent consultation notes ({consultations.length})
              </h2>
              {consultations.length === 0 ? (
                <p className="mt-3 text-sm text-[#5C635A]">No consultation notes logged yet.</p>
              ) : (
                <ul className="mt-3 divide-y divide-[#EAE6DD] text-sm">
                  {consultations.map((c) => (
                    <li key={c.id} className="py-3">
                      <p className="font-semibold text-[#262924]">{c.outcome}</p>
                      {c.quotedPackage && (
                        <p className="text-xs text-[#3D5266]">Package: {c.quotedPackage}</p>
                      )}
                      {c.nextAction && (
                        <p className="mt-1 text-xs text-[#5C635A]">Next: {c.nextAction}</p>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
