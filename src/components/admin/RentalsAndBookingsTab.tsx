"use client";

import {
  OperationsAndOnboardingPanel,
  type PipelineHandoverRow,
  type PipelineOfferRow,
  type PipelineOnboardingTaskRow,
  type PipelineOwnerLeadRow,
  type PipelinePropertyRow,
} from "@/components/admin/OperationsAndOnboardingPanel";
import { fetchOrExplain, postJson } from "@/lib/api/postJson";
import type { AutomationJobRecord } from "@/lib/automation/jobRunner";
import type { FunnelAnalyticsSummary } from "@/lib/analytics/funnelAnalytics";
import type { AppointmentRecord } from "@/lib/repositories/appointmentsRepository";
import type { RentalListing as BaseRentalListing } from "@/lib/repositories/rentalListingsRepository";

type RentalListing = BaseRentalListing & { ownerAuthorityRecorded?: boolean };
import type { SecurityAuditEntry } from "@/lib/security/auditLog";
import type { WebhookDeliveryRecord } from "@/lib/submissions/webhook";
import { Calendar, ExternalLink, Home, RefreshCw, Shield, Trash2 } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";

interface PipelineData {
  stageCounts: Record<string, number>;
  applications: Array<{
    id: number;
    reference_id: string;
    listing_id: number;
    lead_id: number | null;
    applicant_name: string;
    applicant_email?: string;
    applicant_phone: string;
    desired_move_in: string;
    status: string;
    verification_status: string;
    listing_title: string;
    society: string;
  }>;
  reservations: Array<{
    id: number;
    listing_id: number;
    expires_at: string;
    status: string;
    listing_title: string;
  }>;
  offers?: PipelineOfferRow[];
  handovers?: PipelineHandoverRow[];
  ownerLeads?: PipelineOwnerLeadRow[];
  properties?: PipelinePropertyRow[];
  onboardingTasks?: PipelineOnboardingTaskRow[];
  automationJobs?: AutomationJobRecord[];
}

const STAGE_LABELS: Array<{ key: string; label: string }> = [
  { key: "new_enquiry", label: "01 New enquiry" },
  { key: "contacted", label: "02 Contacted" },
  { key: "qualified", label: "03 Qualified" },
  { key: "visit_scheduled", label: "04 Visit scheduled" },
  { key: "visit_completed", label: "05 Visit completed" },
  { key: "negotiation", label: "06 Negotiation" },
  { key: "application_approval", label: "07 Application & Approval" },
  { key: "property_reserved", label: "08 Property Reserved" },
  { key: "agreement_payment_pending", label: "09 Agreement & Payment" },
  { key: "closed_won", label: "10 Closed Won" },
];

const PLAIN_STATUS: Record<string, string> = {
  submitted: "Submitted",
  screening: "Screening",
  owner_approved: "Approved by owner",
  rejected: "Declined by owner",
  withdrawn: "Withdrawn",
  onboarded: "Tenancy created",
  hold_pending_approval: "Held for owner approval",
  reserved: "Reserved",
  published: "Published",
  draft: "Draft",
  rented: "Rented",
};

interface RentalsAndBookingsTabProps {
  analytics: FunnelAnalyticsSummary | null;
  securityEvents: SecurityAuditEntry[];
  webhookDeliveries?: WebhookDeliveryRecord[];
}

export function RentalsAndBookingsTab({
  analytics,
  securityEvents,
  webhookDeliveries = [],
}: RentalsAndBookingsTabProps) {
  const [retryingId, setRetryingId] = useState<number | null>(null);
  const [deliveries, setDeliveries] = useState<WebhookDeliveryRecord[]>(webhookDeliveries);
  const [listings, setListings] = useState<RentalListing[]>([]);
  const [appointments, setAppointments] = useState<AppointmentRecord[]>([]);
  const [pipeline, setPipeline] = useState<PipelineData | null>(null);
  const [payments, setPayments] = useState<
    Array<{
      id: number;
      referenceId: string;
      leadId: number | null;
      purpose: string;
      recipientType: string;
      amountInr: number;
      customerUtr: string;
      status: string;
    }>
  >([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [applicantEmailDraft, setApplicantEmailDraft] = useState("");
  const [newTenantPassword, setNewTenantPassword] = useState("");

  const [form, setForm] = useState({
    title: "",
    society: "Godrej Se7en",
    locality: "Godrej Se7en, Joka",
    configuration: "2 BHK",
    areaSqft: "980",
    furnishing: "semi-furnished",
    monthlyRent: "",
    securityDeposit: "",
    maintenanceCharges: "",
    availableFrom: "",
    eligibility: "Families or working professionals",
    description: "",
    amenitiesText: "Lift, 24x7 Security, Power Backup, Covered Parking",
    nearbyText: "Joka Metro, IIM Calcutta, Diamond Park",
    coverPhotoUrl: "",
    coverPhotoAlt: "",
    extraPhotoUrl: "",
    extraPhotoAlt: "",
    verified: false,
    status: "draft" as "draft" | "published" | "rented",
    authorityOwnerName: "",
    authorityEvidence: "",
  });
  // Listing whose "record owner authority" form is open, with its draft values.
  const [authorityDraft, setAuthorityDraft] = useState<{
    listingId: number;
    grantedByName: string;
    evidenceNote: string;
  } | null>(null);
  const [lifecycleAction, setLifecycleAction] = useState(() => ({
    applicationId: "",
    listingId: "",
    leadId: "",
    proposedRent: "",
    proposedDeposit: "",
    moveInDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
    lostReason: "budget_mismatch",
    brokerageAmount: "",
  }));

  const loadData = useCallback(async () => {
    try {
      const [listRes, aptRes, pipeRes, payRes] = await Promise.all([
        fetchOrExplain("/api/admin/listings"),
        fetchOrExplain("/api/admin/crm/appointments"),
        fetchOrExplain("/api/admin/rentals/pipeline"),
        fetchOrExplain("/api/admin/payments"),
      ]);
      const [listData, aptData, pipeData, payData] = (await Promise.all([
        listRes.json(),
        aptRes.json(),
        pipeRes.json(),
        payRes.json(),
      ])) as [
        { listings?: RentalListing[] },
        { appointments?: AppointmentRecord[] },
        PipelineData & { ok?: boolean },
        { payments?: typeof payments },
      ];
      setListings(listData.listings || []);
      setAppointments(aptData.appointments || []);
      if (pipeData.ok) setPipeline(pipeData);
      setPayments(payData.payments || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load rentals and bookings.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetchOrExplain("/api/admin/listings"),
      fetchOrExplain("/api/admin/crm/appointments"),
      fetchOrExplain("/api/admin/rentals/pipeline"),
      fetchOrExplain("/api/admin/payments"),
    ])
      .then(([listRes, aptRes, pipeRes, payRes]) =>
        Promise.all([listRes.json(), aptRes.json(), pipeRes.json(), payRes.json()])
      )
      .then(([listData, aptData, pipeData, payData]) => {
        if (!active) return;
        setListings((listData as { listings?: RentalListing[] }).listings || []);
        setAppointments(
          (aptData as { appointments?: AppointmentRecord[] }).appointments || []
        );
        if ((pipeData as { ok?: boolean }).ok) {
          setPipeline(pipeData as PipelineData);
        }
        setPayments((payData as { payments?: typeof payments }).payments || []);
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof Error ? err.message : "Could not load rentals and bookings."
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleCreateListing(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setSaving(true);
    try {
      const res = await fetchOrExplain("/api/admin/listings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: form.title,
          society: form.society,
          locality: form.locality,
          configuration: form.configuration,
          areaSqft: Number(form.areaSqft || 0),
          furnishing: form.furnishing,
          monthlyRent: Number(form.monthlyRent),
          securityDeposit: Number(form.securityDeposit || 0),
          maintenanceCharges: form.maintenanceCharges,
          availableFrom: form.availableFrom,
          eligibility: form.eligibility,
          description: form.description,
          amenities: form.amenitiesText.split(",").map((s) => s.trim()).filter(Boolean),
          nearby: form.nearbyText.split(",").map((s) => s.trim()).filter(Boolean),
          photos: [
            ...(form.coverPhotoUrl.trim()
              ? [{ src: form.coverPhotoUrl.trim(), alt: form.coverPhotoAlt.trim() || `${form.configuration} in ${form.society}` }]
              : []),
            ...(form.extraPhotoUrl.trim()
              ? [{ src: form.extraPhotoUrl.trim(), alt: form.extraPhotoAlt.trim() || `${form.society} interior view` }]
              : []),
          ],
          verified: form.verified,
          status: form.verified ? form.status : "draft",
          ...(form.authorityOwnerName.trim() || form.authorityEvidence.trim()
            ? {
                ownerAuthority: {
                  grantedByName: form.authorityOwnerName,
                  evidenceNote: form.authorityEvidence,
                },
              }
            : {}),
        }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error || "Could not create listing.");
      }
      setNotice("Rental listing saved.");
      setForm((prev) => ({
        ...prev,
        title: "",
        monthlyRent: "",
        securityDeposit: "",
        description: "",
        coverPhotoUrl: "",
        coverPhotoAlt: "",
        extraPhotoUrl: "",
        extraPhotoAlt: "",
        authorityOwnerName: "",
        authorityEvidence: "",
      }));
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create listing.");
    } finally {
      setSaving(false);
    }
  }

  async function runLifecycleAction(
    endpoint: string,
    payload: Record<string, unknown>,
    successMsg: string,
    method: "POST" | "PATCH" = "POST"
  ) {
    setError(null);
    setNotice(null);
    setSaving(true);
    try {
      await postJson(endpoint, payload, "Action could not be completed.", method);
      setNotice(successMsg);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed.");
    } finally {
      setSaving(false);
    }
  }

  async function updateListing(
    id: number,
    patch: Partial<RentalListing> & {
      ownerAuthority?: { grantedByName: string; evidenceNote: string };
    }
  ): Promise<boolean> {
    setError(null);
    setNotice(null);
    try {
      await postJson(`/api/admin/listings/${id}`, patch, "Could not save this change.", "PATCH");
      setNotice("Listing updated.");
      await loadData();
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed.");
      return false;
    }
  }

  async function deleteListing(id: number) {
    if (!window.confirm("Permanently delete this listing?")) return;
    setError(null);
    setNotice(null);
    try {
      await postJson(`/api/admin/listings/${id}`, undefined, "Could not save this change.", "DELETE");
      setNotice("Listing deleted.");
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed.");
    }
  }

  async function updateAppointment(
    id: number,
    patch: { status?: string; reminderStatus?: string }
  ) {
    setError(null);
    setNotice(null);
    try {
      await postJson(`/api/admin/crm/appointments/${id}`, patch, "Could not save this change.", "PATCH");
      setNotice("Appointment updated.");
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update appointment.");
    }
  }

  async function handleRetryWebhook(id: number) {
    setError(null);
    setNotice(null);
    setRetryingId(id);
    try {
      const res = await fetchOrExplain(`/api/admin/webhooks/${id}/retry`, {
        method: "POST",
      });
      const body = (await res.json()) as { ok?: boolean; status?: string; error?: string };
      setDeliveries((prev) =>
        prev.map((d) =>
          d.id === id
            ? {
                ...d,
                attempts: d.attempts + 1,
                status: body.status || (body.ok ? "delivered" : "failed"),
                lastError: body.error || "",
              }
            : d
        )
      );
      if (body.ok) {
        setNotice(`Webhook delivery #${id} succeeded.`);
      } else {
        setError(body.error || `Retry failed for delivery #${id}.`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not retry webhook.");
    } finally {
      setRetryingId(null);
    }
  }

  return (
    <div className="space-y-8">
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

      {/* 0. 10-Stage Rental Pipeline Sync Overview */}
      {pipeline && (
        <section className="rounded-[12px] border border-[#DDD9D0] bg-[#FFFFFF] p-6">
          <h2 className="text-xl font-semibold text-[#262924]">
            10-Stage Rental Conversion Pipeline
          </h2>
          <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-5">
            {STAGE_LABELS.map((stage) => (
              <div
                key={stage.key}
                className="rounded-[8px] border border-[#DDD9D0] bg-[#F5F3EE]/60 px-3 py-2.5"
              >
                <p className="text-xs text-[#5C635A]">{stage.label}</p>
                <p className="type-figure mt-0.5 text-lg font-semibold text-[#262924]">
                  {pipeline.stageCounts[stage.key] || 0}
                </p>
              </div>
            ))}
          </div>

          {pipeline.applications.length > 0 && (
            <div className="mt-5 border-t border-[#DDD9D0] pt-4">
              <h3 className="text-sm font-semibold text-[#262924]">
                Rental Applications ({pipeline.applications.length})
              </h3>
              <ul className="mt-2 divide-y divide-[#EAE6DD] text-xs">
                {pipeline.applications.map((app) => (
                  <li
                    key={app.id}
                    className="flex flex-col justify-between gap-2 py-2.5 sm:flex-row sm:items-center"
                  >
                    <div>
                      <p className="font-semibold text-[#262924]">
                        {app.reference_id} · {app.applicant_name} ({app.applicant_phone})
                      </p>
                      <p className="text-[#5C635A]">
                        {app.listing_title} ({app.society}) ·{" "}
                        {PLAIN_STATUS[app.status] || app.status} · Verification:{" "}
                        {app.verification_status}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {app.verification_status !== "verified" && (
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => void runLifecycleAction(
                            `/api/admin/rental-applications/${app.id}`,
                            { action: "verify", verificationStatus: "verified" },
                            "Verification recorded.",
                            "PATCH"
                          )}
                          className="rounded-full border border-[#DDD9D0] bg-[#FFFFFF] px-2.5 py-1 font-semibold text-[#262924]"
                        >
                          Verify ID
                        </button>
                      )}
                      {app.status === "submitted" && (
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => void runLifecycleAction(
                            `/api/admin/rental-applications/${app.id}`,
                            { action: "approve" },
                            "Owner approval recorded.",
                            "PATCH"
                          )}
                          className="rounded-full bg-[#262924] px-2.5 py-1 font-semibold text-[#FFFFFF]"
                        >
                          Owner Approve
                        </button>
                      )}
                      {(app.status === "submitted" ||
                        app.status === "screening" ||
                        app.status === "owner_approved") && (
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() =>
                            void runLifecycleAction(
                              `/api/admin/rental-applications/${app.id}`,
                              { action: "withdraw", notes: "Withdrawn by prospect or staff" },
                              "Application withdrawn and any open hold released.",
                              "PATCH"
                            )
                          }
                          className="rounded-full border border-[#B5453A]/40 px-2.5 py-1 font-semibold text-[#92352C]"
                        >
                          Withdraw
                        </button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}

      {/* 1. Scheduled Appointments */}
      <section className="rounded-[12px] border border-[#DDD9D0] bg-[#FFFFFF] p-6">
        <div className="flex items-center gap-2.5">
          <Calendar className="h-5 w-5 text-[#3D5266]" aria-hidden="true" />
          <h2 className="text-xl font-semibold text-[#262924]">
            Scheduled Consultations &amp; Property Visits ({appointments.length})
          </h2>
        </div>

        {loading ? (
          <p className="mt-4 text-sm text-[#5C635A]">Loading appointments...</p>
        ) : appointments.length === 0 ? (
          <p className="mt-4 text-sm text-[#5C635A]">
            No consultations or property visits booked yet.
          </p>
        ) : (
          <div className="mt-4 divide-y divide-[#DDD9D0] border-t border-[#DDD9D0]">
            {appointments.map((apt) => (
              <div
                key={apt.id}
                className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center"
              >
                <div>
                  <p className="text-sm font-semibold text-[#262924]">
                    {apt.scheduledDate} · {apt.timeSlot} — {apt.fullName} ({apt.phone})
                  </p>
                  <p className="text-xs text-[#5C635A]">
                    {apt.referenceId} · {apt.appointmentType.replace(/_/g, " ")} · {apt.locality}
                    {apt.listingSlug ? ` · Listing: ${apt.listingSlug}` : ""}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label={`Status for ${apt.referenceId}`}
                    value={apt.status}
                    onChange={(e) => void updateAppointment(apt.id, { status: e.target.value })}
                    className="min-h-[36px] rounded-[8px] border border-[#DDD9D0] bg-[#F5F3EE] px-2.5 text-xs font-medium text-[#262924]"
                  >
                    <option value="scheduled">Scheduled</option>
                    <option value="confirmed">Confirmed</option>
                    <option value="completed">Completed</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                  <select
                    aria-label={`Reminder for ${apt.referenceId}`}
                    value={apt.reminderStatus}
                    onChange={(e) =>
                      void updateAppointment(apt.id, { reminderStatus: e.target.value })
                    }
                    className="min-h-[36px] rounded-[8px] border border-[#DDD9D0] bg-[#FFFFFF] px-2.5 text-xs font-medium text-[#262924]"
                  >
                    <option value="pending">Reminder pending</option>
                    <option value="sent">Reminder sent</option>
                    <option value="skipped">Reminder skipped</option>
                  </select>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 2. Verified Rental Listings CMS */}
      <section className="rounded-[12px] border border-[#DDD9D0] bg-[#FFFFFF] p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <Home className="h-5 w-5 text-[#3D5266]" aria-hidden="true" />
            <h2 className="text-xl font-semibold text-[#262924]">
              Verified Rental Listings ({listings.length})
            </h2>
          </div>
          <Link
            href="/rentals"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#3D5266] underline underline-offset-4"
          >
            <span>Open public /rentals</span>
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        <form onSubmit={handleCreateListing} className="mt-5 grid gap-4 rounded-[10px] border border-[#DDD9D0] bg-[#F5F3EE]/60 p-5 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <label className="field-label">Listing title</label>
            <input
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g., Sunlit 2 BHK overlooking courtyard"
              className="field"
            />
          </div>
          <div>
            <label className="field-label">Society</label>
            <input
              required
              value={form.society}
              onChange={(e) => setForm({ ...form, society: e.target.value })}
              className="field"
            />
          </div>
          <div>
            <label className="field-label">Configuration</label>
            <input
              required
              value={form.configuration}
              onChange={(e) => setForm({ ...form, configuration: e.target.value })}
              className="field"
            />
          </div>
          <div>
            <label className="field-label">Monthly rent (₹)</label>
            <input
              required
              type="number"
              min={1000}
              value={form.monthlyRent}
              onChange={(e) => setForm({ ...form, monthlyRent: e.target.value })}
              className="field"
            />
          </div>
          <div>
            <label className="field-label">Security deposit (₹)</label>
            <input
              type="number"
              min={0}
              value={form.securityDeposit}
              onChange={(e) => setForm({ ...form, securityDeposit: e.target.value })}
              className="field"
            />
          </div>
          <div className="sm:col-span-3">
            <label className="field-label">Description</label>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="field py-2.5"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="field-label">Cover photo path or URL</label>
            <input
              type="text"
              placeholder="/images/joka-inspection-care.webp"
              value={form.coverPhotoUrl}
              onChange={(e) => setForm({ ...form, coverPhotoUrl: e.target.value })}
              className="field"
            />
          </div>
          <div>
            <label className="field-label">Cover photo caption</label>
            <input
              type="text"
              placeholder="Living room with balcony light"
              value={form.coverPhotoAlt}
              onChange={(e) => setForm({ ...form, coverPhotoAlt: e.target.value })}
              className="field"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="field-label">Second photo path or URL (optional)</label>
            <input
              type="text"
              placeholder="/images/pm-vacant-airing.webp"
              value={form.extraPhotoUrl}
              onChange={(e) => setForm({ ...form, extraPhotoUrl: e.target.value })}
              className="field"
            />
          </div>
          <div>
            <label className="field-label">Second photo caption</label>
            <input
              type="text"
              placeholder="Bedroom or kitchen view"
              value={form.extraPhotoAlt}
              onChange={(e) => setForm({ ...form, extraPhotoAlt: e.target.value })}
              className="field"
            />
          </div>
          <div>
            <label className="field-label">Owner who gave authority to rent</label>
            <input
              type="text"
              data-testid="listing-authority-owner"
              value={form.authorityOwnerName}
              onChange={(e) => setForm({ ...form, authorityOwnerName: e.target.value })}
              className="field"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="field-label">
              How they gave it (needed to publish; e.g. signed letter or dated WhatsApp)
            </label>
            <input
              type="text"
              data-testid="listing-authority-evidence"
              value={form.authorityEvidence}
              onChange={(e) => setForm({ ...form, authorityEvidence: e.target.value })}
              className="field"
            />
          </div>
          <label className="flex items-center gap-2.5 text-sm text-[#1E211D] sm:col-span-2">
            <input
              type="checkbox"
              checked={form.verified}
              onChange={(e) => setForm({ ...form, verified: e.target.checked })}
              className="h-4 w-4 accent-[#3D5266]"
            />
            <span>Owner &amp; property details verified (required before publishing)</span>
          </label>
          <div className="flex items-center justify-end gap-2">
            <select
              value={form.status}
              onChange={(e) =>
                setForm({ ...form, status: e.target.value as "draft" | "published" | "rented" })
              }
              className="min-h-[42px] rounded-[8px] border border-[#DDD9D0] bg-[#FFFFFF] px-3 text-sm"
            >
              <option value="draft">Draft</option>
              <option value="published">Published</option>
              <option value="rented">Rented</option>
            </select>
            <button type="submit" disabled={saving} className="btn btn-dark">
              {saving ? "Saving..." : "Add listing"}
            </button>
          </div>
        </form>

        {listings.length > 0 && (
          <div className="mt-5 divide-y divide-[#DDD9D0] border-t border-[#DDD9D0]">
            {listings.map((item) => (
              <div
                key={item.id}
                className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center"
              >
                <div>
                  <p className="text-base font-semibold text-[#262924]">
                    {item.title} · ₹{item.monthlyRent.toLocaleString("en-IN")}/mo
                  </p>
                  <p className="text-xs text-[#5C635A]">
                    {item.society} · {item.configuration} ·{" "}
                    {item.verified ? "Evidence verified" : "Unverified"} ·{" "}
                    {item.ownerAuthorityRecorded ? "Owner authority recorded" : "No owner authority"} ·{" "}
                    {item.photos?.length || 0} photo(s) · Status:{" "}
                    {PLAIN_STATUS[item.status] || item.status}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {item.status === "published" && item.verified && (
                    <Link
                      href={`/rentals/${item.slug}`}
                      className="rounded-full border border-[#DDD9D0] px-3 py-1.5 text-xs font-medium text-[#3D5266]"
                    >
                      View live
                    </Link>
                  )}
                  {!item.verified && (
                    <button
                      type="button"
                      onClick={() =>
                        void updateListing(item.id, {
                          verified: true,
                          status: "draft",
                        })
                      }
                      className="rounded-full border border-[#DDD9D0] bg-[#EEF1F4] px-3 py-1.5 text-xs font-semibold text-[#262924]"
                    >
                      Verify evidence
                    </button>
                  )}
                  {item.verified && item.status === "draft" && item.ownerAuthorityRecorded && (
                    <button
                      type="button"
                      onClick={() =>
                        void updateListing(item.id, {
                          status: "published",
                        })
                      }
                      className="rounded-full border border-[#DDD9D0] bg-[#F5F3EE] px-3 py-1.5 text-xs font-semibold text-[#262924]"
                    >
                      Publish listing
                    </button>
                  )}
                  {item.verified && item.status === "draft" && !item.ownerAuthorityRecorded && (
                    authorityDraft?.listingId === item.id ? (
                      <form
                        className="flex flex-wrap items-center gap-2"
                        onSubmit={(e) => {
                          e.preventDefault();
                          void updateListing(item.id, {
                            status: "published",
                            ownerAuthority: {
                              grantedByName: authorityDraft.grantedByName,
                              evidenceNote: authorityDraft.evidenceNote,
                            },
                          }).then((saved) => {
                            if (saved) setAuthorityDraft(null);
                          });
                        }}
                      >
                        <input
                          type="text"
                          required
                          aria-label="Owner who gave authority to rent"
                          placeholder="Owner name"
                          value={authorityDraft.grantedByName}
                          onChange={(e) =>
                            setAuthorityDraft({ ...authorityDraft, grantedByName: e.target.value })
                          }
                          className="min-h-[34px] rounded-[8px] border border-[#DDD9D0] px-2 text-xs"
                        />
                        <input
                          type="text"
                          required
                          minLength={10}
                          aria-label="How the owner gave authority to rent"
                          placeholder="How they gave authority"
                          value={authorityDraft.evidenceNote}
                          onChange={(e) =>
                            setAuthorityDraft({ ...authorityDraft, evidenceNote: e.target.value })
                          }
                          className="min-h-[34px] rounded-[8px] border border-[#DDD9D0] px-2 text-xs"
                        />
                        <button
                          type="submit"
                          className="rounded-full border border-[#DDD9D0] bg-[#F5F3EE] px-3 py-1.5 text-xs font-semibold text-[#262924]"
                        >
                          Record and publish
                        </button>
                      </form>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          setAuthorityDraft({ listingId: item.id, grantedByName: "", evidenceNote: "" })
                        }
                        className="rounded-full border border-[#DDD9D0] bg-[#FAF2EA] px-3 py-1.5 text-xs font-semibold text-[#7A4B0E]"
                      >
                        Record owner authority to publish
                      </button>
                    )
                  )}
                  {(String(item.status) === "hold_pending_approval" ||
                    String(item.status) === "reserved") && (
                    <span className="rounded-full bg-[#FAF2EA] px-3 py-1.5 text-xs font-semibold text-[#7A4B0E]">
                      Held / Reserved
                    </span>
                  )}
                  {item.status === "published" && (
                    <button
                      type="button"
                      onClick={() =>
                        void updateListing(item.id, {
                          status: "rented",
                        })
                      }
                      className="rounded-full border border-[#DDD9D0] bg-[#F5F3EE] px-3 py-1.5 text-xs font-semibold text-[#262924]"
                    >
                      Mark rented
                    </button>
                  )}
                  <button
                    type="button"
                    aria-label={`Delete ${item.title}`}
                    onClick={() => void deleteListing(item.id)}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#DDD9D0] text-[#92352C] hover:bg-[#F8ECEB]"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 2B. Rental Deal Lifecycle Controls (Offers, Reservations, Closure & Lost Reason) */}
      <section className="rounded-[12px] border border-[#DDD9D0] bg-[#FFFFFF] p-6">
        <h2 className="text-lg font-semibold text-[#262924]">
          Rental Lifecycle Actions (Offers, Holds, Closure &amp; Loss)
        </h2>
        <p className="mt-1 text-sm text-[#5C635A]">
          Record tenant offers, place time-bound property holds, or close a lead as lost with a structured reason directly from here.
        </p>

        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <div>
            <label className="field-label">Applicant / Deal</label>
            <select
              aria-label="Applicant or deal"
              value={lifecycleAction.applicationId}
              onChange={(e) => {
                const appId = e.target.value;
                const found = pipeline?.applications.find((a) => String(a.id) === appId);
                setApplicantEmailDraft(found?.applicant_email || "");
                setNewTenantPassword("");
                setLifecycleAction({
                  ...lifecycleAction,
                  applicationId: appId,
                  proposedRent: "",
                  proposedDeposit: "",
                  moveInDate: found?.desired_move_in || "",
                  lostReason: "budget_mismatch",
                  listingId: found ? String(found.listing_id) : "",
                  leadId: found?.lead_id ? String(found.lead_id) : "",
                });
              }}
              className="field"
            >
              <option value="">Choose applicant</option>
              {(pipeline?.applications || []).map((app) => (
                <option key={app.id} value={app.id}>
                  {app.reference_id} · {app.applicant_name} ({app.society})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="field-label">Agreed rent &amp; deposit (₹)</label>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                placeholder="Rent ₹"
                aria-label="Agreed rent in rupees"
                value={lifecycleAction.proposedRent}
                onChange={(e) =>
                  setLifecycleAction({ ...lifecycleAction, proposedRent: e.target.value })
                }
                className="field"
              />
              <input
                type="number"
                placeholder="Deposit ₹"
                aria-label="Deposit in rupees"
                value={lifecycleAction.proposedDeposit}
                onChange={(e) =>
                  setLifecycleAction({ ...lifecycleAction, proposedDeposit: e.target.value })
                }
                className="field"
              />
            </div>
          </div>
          <div>
            <label className="field-label">Commencement / Move-in date</label>
            <input
              type="date"
              aria-label="Move-in date"
              value={lifecycleAction.moveInDate}
              onChange={(e) =>
                setLifecycleAction({ ...lifecycleAction, moveInDate: e.target.value })
              }
              className="field"
            />
          </div>
          {lifecycleAction.applicationId && (
            <div className="sm:col-span-3">
              <label className="field-label">Applicant email (required for agreement link)</label>
              <input
                type="email"
                value={applicantEmailDraft}
                onChange={(e) => setApplicantEmailDraft(e.target.value)}
                placeholder="applicant@example.com"
                className="field max-w-md"
              />
            </div>
          )}
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={saving || !lifecycleAction.listingId || !lifecycleAction.leadId}
            onClick={() =>
              void runLifecycleAction(
                "/api/admin/rentals/offers",
                {
                  listingId: Number(lifecycleAction.listingId),
                  leadId: Number(lifecycleAction.leadId),
                  proposedRent: Number(lifecycleAction.proposedRent || 0),
                  proposedDeposit: Number(lifecycleAction.proposedDeposit || 0),
                  proposedMoveIn: lifecycleAction.moveInDate || undefined,
                },
                "Rental offer recorded for owner decision."
              )
            }
            className="rounded-[8px] border border-[#DDD9D0] bg-[#F5F3EE] px-3.5 py-2 text-xs font-semibold text-[#262924] hover:bg-[#EAE6DD] disabled:opacity-50"
          >
            Record rental offer
          </button>

          <button
            type="button"
            disabled={saving || !lifecycleAction.listingId || !lifecycleAction.leadId}
            onClick={() =>
              void runLifecycleAction(
                "/api/admin/rentals/reservations",
                {
                  listingId: Number(lifecycleAction.listingId),
                  applicationId: lifecycleAction.applicationId
                    ? Number(lifecycleAction.applicationId)
                    : undefined,
                  leadId: Number(lifecycleAction.leadId),
                  hoursValid: 48,
                },
                "48-hour property reservation placed."
              )
            }
            className="rounded-[8px] border border-[#DDD9D0] bg-[#EEF1F4] px-3.5 py-2 text-xs font-semibold text-[#262924] hover:bg-[#DDE4EB] disabled:opacity-50"
          >
            Place 48h property hold
          </button>

          <button
            type="button"
            disabled={saving || !lifecycleAction.applicationId || !lifecycleAction.leadId}
            onClick={() => {
              const app = pipeline?.applications.find(
                (a) => String(a.id) === lifecycleAction.applicationId
              );
              if (!app) return;
              void runLifecycleAction(
                "/api/admin/agreements",
                {
                  leadId: Number(lifecycleAction.leadId),
                  applicationId: app.id,
                  templateType: "leave_and_license",
                  customerName: app.applicant_name,
                  customerEmail: applicantEmailDraft.trim() || app.applicant_email,
                  customerPhone: app.applicant_phone,
                  propertySummary: `${app.listing_title}, ${app.society}`,
                  monthlyFee: Number(lifecycleAction.proposedRent || 0),
                  securityDeposit: Number(lifecycleAction.proposedDeposit || 0),
                },
                "Agreement created. Signing email queued for delivery."
              );
            }}
            className="rounded-[8px] border border-[#DDD9D0] bg-[#FFFFFF] px-3.5 py-2 text-xs font-semibold text-[#262924] hover:bg-[#F5F3EE] disabled:opacity-50"
          >
            Issue Leave &amp; License
          </button>

          <button
            type="button"
            disabled={
              saving ||
              !lifecycleAction.applicationId ||
              !lifecycleAction.leadId ||
              !lifecycleAction.moveInDate
            }
            onClick={async () => {
              setSaving(true);
              setError(null);
              setNotice(null);
              try {
                const body = await postJson<{
                  ok: true;
                  tenancyId: number;
                  initialPassword?: string;
                }>(
                  "/api/admin/rentals/close",
                  {
                    applicationId: Number(lifecycleAction.applicationId),
                    leadId: Number(lifecycleAction.leadId),
                    startDate: lifecycleAction.moveInDate,
                  },
                  "Could not close rental deal."
                );
                if (body.initialPassword) setNewTenantPassword(body.initialPassword);
                setNotice(
                  `Rental deal closed (Tenancy #${body.tenancyId}) and handover checklist started.`
                );
                await loadData();
              } catch (err) {
                setError(err instanceof Error ? err.message : "Could not close rental deal.");
              } finally {
                setSaving(false);
              }
            }}
            className="rounded-[8px] bg-[#262924] px-3.5 py-2 text-xs font-semibold text-[#FFFFFF] hover:bg-[#3A3E37] disabled:opacity-50"
          >
            Close rental deal
          </button>

          <div className="flex items-center gap-2">
            <select
              aria-label="Reason for closing as lost"
              value={lifecycleAction.lostReason}
              onChange={(e) =>
                setLifecycleAction({ ...lifecycleAction, lostReason: e.target.value })
              }
              className="min-h-[34px] rounded-[8px] border border-[#DDD9D0] bg-[#FFFFFF] px-2.5 text-xs"
            >
              <option value="budget_mismatch">Budget mismatch</option>
              <option value="location_mismatch">Location mismatch</option>
              <option value="property_unavailable">Property no longer available</option>
              <option value="rented_elsewhere">Customer rented elsewhere</option>
              <option value="owner_rejected">Owner rejected application</option>
            </select>
            <button
              type="button"
              disabled={saving || !lifecycleAction.leadId}
              onClick={() =>
                void runLifecycleAction(
                  `/api/admin/crm/leads/${Number(lifecycleAction.leadId)}/lost`,
                  {
                    reason: lifecycleAction.lostReason,
                  },
                  "Lead closed as lost and pending follow-ups retired."
                )
              }
              className="rounded-[8px] border border-[#B5453A]/40 bg-[#F8ECEB] px-3.5 py-2 text-xs font-semibold text-[#92352C] hover:bg-[#F3DDD9] disabled:opacity-50"
            >
              Close lead as lost
            </button>
          </div>
        </div>

        {newTenantPassword && (
          <p className="mt-4 rounded-[8px] border border-[#3D7A5A]/40 bg-[#ECF2EE] p-3 text-xs text-[#1E211D]">
            One-time Resident Portal password for new tenant (share securely now):{" "}
            <strong className="type-figure">{newTenantPassword}</strong>
          </p>
        )}

        {payments.filter((p) => p.status !== "verified").length > 0 && (
          <div className="mt-5 border-t border-[#DDD9D0] pt-4">
            <h3 className="text-sm font-semibold text-[#262924]">
              Pending Bank Statement Verifications
            </h3>
            <ul className="mt-2 divide-y divide-[#EAE6DD] text-xs">
              {payments
                .filter((p) => p.status !== "verified")
                .map((pay) => (
                  <li
                    key={pay.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-2.5"
                  >
                    <div>
                      <span className="font-semibold text-[#262924]">
                        {pay.referenceId} · {pay.purpose.replace(/_/g, " ")} · ₹
                        {pay.amountInr.toLocaleString("en-IN")}
                      </span>{" "}
                      <span className="text-[#5C635A]">
                        (Payee: {pay.recipientType === "owner" ? "Owner" : "Ibhan"} · UTR:{" "}
                        {pay.customerUtr || "awaiting"} · {pay.status.replace(/_/g, " ")})
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={saving || pay.status !== "reference_submitted"}
                        onClick={async () => {
                          setSaving(true);
                          setError(null);
                          try {
                            const res = await fetchOrExplain(`/api/admin/payments/${pay.id}`, {
                              method: "PATCH",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({ action: "verify" }),
                            });
                            if (!res.ok) throw new Error("Verification failed.");
                            setNotice(`Payment ${pay.referenceId} verified on bank statement.`);
                            await loadData();
                          } catch (err) {
                            setError(err instanceof Error ? err.message : "Could not verify.");
                          } finally {
                            setSaving(false);
                          }
                        }}
                        className="rounded-full bg-[#2F6248] px-3 py-1 text-xs font-semibold text-[#FFFFFF] hover:bg-[#244D38] disabled:opacity-40"
                      >
                        Verify on bank statement
                      </button>
                      {pay.status === "reference_submitted" && (
                        <button
                          type="button"
                          disabled={saving}
                          onClick={async () => {
                            setSaving(true);
                            setError(null);
                            try {
                              const res = await fetchOrExplain(`/api/admin/payments/${pay.id}`, {
                                method: "PATCH",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({
                                  action: "reject",
                                  notes: "UTR did not match bank statement",
                                }),
                              });
                              if (!res.ok) throw new Error("Rejection failed.");
                              setNotice(`Payment ${pay.referenceId} rejected; customer can re-submit UTR.`);
                              await loadData();
                            } catch (err) {
                              setError(err instanceof Error ? err.message : "Could not reject.");
                            } finally {
                              setSaving(false);
                            }
                          }}
                          className="rounded-full border border-[#B5453A]/40 px-3 py-1 text-xs font-semibold text-[#92352C] hover:bg-[#F8ECEB]"
                        >
                          Reject UTR
                        </button>
                      )}
                    </div>
                  </li>
                ))}
            </ul>
          </div>
        )}
      </section>

      {pipeline && (
        <OperationsAndOnboardingPanel
          offers={pipeline.offers || []}
          handovers={pipeline.handovers || []}
          ownerLeads={pipeline.ownerLeads || []}
          properties={pipeline.properties || []}
          onboardingTasks={pipeline.onboardingTasks || []}
          automationJobs={pipeline.automationJobs || []}
          onRefresh={loadData}
          onNotice={setNotice}
          onError={setError}
        />
      )}

      {/* 3. Zero-PII Funnel Analytics & Security Audit Log */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-[12px] border border-[#DDD9D0] bg-[#FFFFFF] p-6">
          <h2 className="text-lg font-semibold text-[#262924]">
            First-Party Funnel Analytics (Zero-PII)
          </h2>
          {analytics ? (
            <div className="mt-4 space-y-4">
              <p className="text-sm text-[#5C635A]">
                Total tracked events:{" "}
                <span className="type-figure font-semibold text-[#262924]">
                  {analytics.totalEvents}
                </span>
              </p>
              <div className="grid grid-cols-2 gap-3">
                {Object.entries(analytics.byEvent).map(([name, count]) => (
                  <div
                    key={name}
                    className="rounded-[8px] border border-[#DDD9D0] bg-[#F5F3EE]/60 px-3 py-2"
                  >
                    <p className="text-xs text-[#5C635A]">{name.replace(/_/g, " ")}</p>
                    <p className="type-figure text-lg font-semibold text-[#262924]">{count}</p>
                  </div>
                ))}
              </div>
              {analytics.byCampaign && analytics.byCampaign.length > 0 && (
                <div className="pt-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#5C635A]">
                    Campaign &amp; Channel Attribution (Zero-PII)
                  </p>
                  <div className="mt-2 overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-[#DDD9D0] text-[#5C635A]">
                          <th className="py-1.5 pr-2 font-semibold">Source</th>
                          <th className="py-1.5 pr-2 font-semibold">Campaign</th>
                          <th className="py-1.5 pr-2 text-right font-semibold">Views</th>
                          <th className="py-1.5 pr-2 text-right font-semibold">Starts</th>
                          <th className="py-1.5 pr-2 text-right font-semibold">Submits</th>
                          <th className="py-1.5 text-right font-semibold">Bookings</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EAE6DD]">
                        {analytics.byCampaign.map((row) => (
                          <tr key={`${row.source}:${row.campaign}`}>
                            <td className="py-1.5 pr-2 font-medium text-[#262924]">{row.source}</td>
                            <td className="py-1.5 pr-2 text-[#5C635A]">{row.campaign}</td>
                            <td className="type-figure py-1.5 pr-2 text-right">{row.views}</td>
                            <td className="type-figure py-1.5 pr-2 text-right">{row.formStarts}</td>
                            <td className="type-figure py-1.5 pr-2 text-right font-semibold">{row.submits}</td>
                            <td className="type-figure py-1.5 text-right font-semibold text-[#2F6248]">
                              {row.bookings}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <p className="mt-3 text-sm text-[#5C635A]">No funnel events recorded yet.</p>
          )}
        </section>

        <section className="rounded-[12px] border border-[#DDD9D0] bg-[#FFFFFF] p-6">
          <div className="flex items-center gap-2">
            <Shield className="h-4 w-4 text-[#3D5266]" aria-hidden="true" />
            <h2 className="text-lg font-semibold text-[#262924]">
              Recent Security &amp; Operational Events
            </h2>
          </div>
          {securityEvents.length === 0 ? (
            <p className="mt-3 text-sm text-[#5C635A]">No security events recorded.</p>
          ) : (
            <ul className="mt-4 max-h-[260px] divide-y divide-[#EAE6DD] overflow-y-auto text-xs">
              {securityEvents.map((ev) => (
                <li key={ev.id} className="py-2">
                  <span className="font-semibold text-[#262924]">{ev.eventType}</span> ·{" "}
                  <span className="text-[#5C635A]">{ev.actor}</span> → {ev.target}
                  {ev.details && <p className="text-[#5C635A]">{ev.details}</p>}
                </li>
              ))}
            </ul>
          )}

          {deliveries.length > 0 && (
            <div className="mt-5 border-t border-[#DDD9D0] pt-4">
              <h3 className="text-sm font-semibold text-[#262924]">
                Webhook Deliveries ({deliveries.length})
              </h3>
              <ul className="mt-2 divide-y divide-[#EAE6DD] text-xs">
                {deliveries.map((d) => (
                  <li key={d.id} className="flex items-center justify-between gap-2 py-2">
                    <div className="min-w-0">
                      <p className="font-medium text-[#262924]">
                        {d.kind} · {d.referenceId} ({d.status}, {d.attempts} tries)
                      </p>
                      {d.lastError && <p className="truncate text-[#92352C]">{d.lastError}</p>}
                    </div>
                    {d.status !== "delivered" && (
                      <button
                        type="button"
                        disabled={retryingId === d.id}
                        onClick={() => void handleRetryWebhook(d.id)}
                        className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#DDD9D0] bg-[#F5F3EE] px-2.5 py-1 text-xs font-semibold text-[#262924] hover:bg-[#EAE6DD]"
                      >
                        <RefreshCw className="h-3 w-3" aria-hidden="true" />
                        <span>{retryingId === d.id ? "Retrying..." : "Retry"}</span>
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
