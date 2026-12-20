"use client";

import { fetchOrExplain } from "@/lib/api/postJson";
import type { AuthUser } from "@/lib/auth/session";
import { RENTAL_AUTHORITY_TEXT } from "@/lib/rules/rentalAuthority";
import { REPAIR_LIMIT_DECIDER } from "@/lib/rules/repairLimit";
import { PropertyProfileEditor } from "@/components/properties/PropertyProfileEditor";
import { Check, ClipboardCheck, FileText, Home, LogOut, ReceiptText } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";

interface OwnerDashboardPayload {
  properties: Array<{
    id: number;
    code: string;
    society: string;
    locality: string;
    unit_number: string;
    service_package: string;
    visit_frequency: string;
    status: string;
  }>;
  summaries: Array<{
    property_id: number;
    pending_approvals: number;
    last_visit_date: string;
    latest_statement_month: string;
    active_rent_inr: number | null;
  }>;
  inspections: Array<{
    id: number;
    property_id: number;
    visit_date: string;
    meter_reading: string;
    summary: string;
  }>;
  approvals: Array<{
    id: number;
    property_id: number;
    title: string;
    description: string;
    quoted_amount_inr: number;
    vendor_name: string;
    status: "pending" | "approved" | "rejected";
    decided_by?: string;
    decision_notes?: string;
  }>;
  statements: Array<{
    id: number;
    property_id: number;
    period_month: string;
    rent_received_inr: number;
    management_fee_inr: number;
    approved_repairs_inr: number;
    inspections_count: number;
    summary_notes: string;
  }>;
  agreements: Array<{
    id: number;
    reference_id: string;
    property_summary: string;
    monthly_fee: number;
    status: string;
    signed_at: string;
  }>;
  payments: Array<{
    id: number;
    reference_id: string;
    purpose: string;
    amount_inr: number;
    status: string;
    receipt_number: string;
  }>;
}

export function OwnerPortalClient({ user }: { user: AuthUser }) {
  const router = useRouter();
  const [data, setData] = useState<OwnerDashboardPayload | null>(null);
  // Full portfolio from the unfiltered load; `data` may be narrowed to one flat.
  const [portfolio, setPortfolio] = useState<
    Pick<OwnerDashboardPayload, "properties" | "summaries"> | null
  >(null);
  const [selectedFlat, setSelectedFlat] = useState("");
  const [editingFlat, setEditingFlat] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [decidingId, setDecidingId] = useState<number | null>(null);
  const [submittingListing, setSubmittingListing] = useState(false);
  const [listingForm, setListingForm] = useState({
    propertyId: "",
    title: "",
    monthlyRent: "",
    securityDeposit: "",
    furnishing: "semi-furnished",
    description: "",
    rentalAuthorityAccepted: false,
  });

  useEffect(() => {
    let active = true;
    const url = selectedFlat
      ? `/api/owner/dashboard?propertyId=${encodeURIComponent(selectedFlat)}`
      : "/api/owner/dashboard";
    fetchOrExplain(url)
      .then((res) => res.json())
      .then((payload: OwnerDashboardPayload & { ok?: boolean; error?: string }) => {
        if (!active) return;
        if (payload.ok) {
          setData(payload);
          if (!selectedFlat) {
            setPortfolio({ properties: payload.properties, summaries: payload.summaries ?? [] });
          }
          if (payload.properties?.[0]) {
            setListingForm((prev) => ({
              ...prev,
              propertyId: prev.propertyId || String(payload.properties[0].id),
            }));
          }
        } else {
          setError(payload.error || "Could not load your Owner Portal.");
        }
      })
      .catch(() => {
        if (active) setError("Could not load your Owner Portal right now.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedFlat]);

  const allProperties = portfolio?.properties ?? data?.properties ?? [];
  const summaryByProperty = new Map(
    (portfolio?.summaries ?? []).map((summary) => [summary.property_id, summary])
  );

  async function decideApproval(id: number, decision: "approved" | "rejected") {
    setError(null);
    setNotice(null);
    setDecidingId(id);
    try {
      const res = await fetchOrExplain(`/api/owner/approvals/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error || "Could not save your decision.");
      }
      setData((prev) =>
        prev
          ? {
              ...prev,
              approvals: prev.approvals.map((a) =>
                a.id === id ? { ...a, status: decision } : a
              ),
            }
          : prev
      );
      setNotice(
        decision === "approved"
          ? "Repair quote approved. Our coordinator will schedule and supervise the technician."
          : "Repair quote declined. No paid work will start."
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not record decision.");
    } finally {
      setDecidingId(null);
    }
  }

  async function handleSubmitOwnerListing(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setSubmittingListing(true);
    try {
      const res = await fetchOrExplain("/api/owner/listings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          propertyId: Number(listingForm.propertyId),
          title: listingForm.title,
          monthlyRent: Number(listingForm.monthlyRent),
          securityDeposit: Number(listingForm.securityDeposit || 0),
          furnishing: listingForm.furnishing,
          description: listingForm.description,
          rentalAuthorityAccepted: listingForm.rentalAuthorityAccepted,
        }),
      });
      const body = (await res.json()) as { ok?: boolean; message?: string; error?: string };
      if (!res.ok || !body.ok) {
        throw new Error(body.error || "Could not submit your rental listing.");
      }
      setNotice(
        body.message ||
          "Your rental listing has been sent to our Joka team for verification and publication."
      );
      setListingForm((prev) => ({
        ...prev,
        title: "",
        monthlyRent: "",
        securityDeposit: "",
        description: "",
        rentalAuthorityAccepted: false,
      }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not submit listing.");
    } finally {
      setSubmittingListing(false);
    }
  }

  async function handleSignOut() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.refresh();
  }

  return (
    <div data-testid="owner-portal" className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#DDD9D0] pb-6">
        <div>
          <p className="type-eyebrow text-[#3D5266]">Ibhan Owner Portal</p>
          <h1 className="mt-1 text-3xl font-semibold text-[#262924]">
            Your Joka homes and reports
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

      {loading || !data ? (
        <p className="text-base text-[#5C635A]">Loading your property records...</p>
      ) : (
        <div className="space-y-8">
          {/* Managed Properties */}
          <section className="rounded-[12px] border border-[#DDD9D0] bg-[#FFFFFF] p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Home className="h-5 w-5 text-[#3D5266]" aria-hidden="true" />
                <h2 className="text-xl font-semibold text-[#262924]">
                  Managed properties ({allProperties.length})
                </h2>
              </div>
              {allProperties.length > 1 && (
                <label className="flex items-center gap-2 text-sm text-[#262924]">
                  <span>Show records for</span>
                  <select
                    data-testid="owner-flat-filter"
                    value={selectedFlat}
                    onChange={(e) => setSelectedFlat(e.target.value)}
                    className="min-h-[40px] rounded-[8px] border border-[#767D73] bg-[#FFFFFF] px-3"
                  >
                    <option value="">All flats</option>
                    {allProperties.map((p) => (
                      <option key={p.id} value={String(p.id)}>
                        {p.unit_number ? `Flat ${p.unit_number}` : p.code}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>
            {allProperties.length === 0 ? (
              <p className="mt-3 text-sm text-[#5C635A]">
                No properties are linked to this account yet.
              </p>
            ) : (
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                {allProperties.map((p) => {
                  const summary = summaryByProperty.get(p.id);
                  return (
                    <div
                      key={p.id}
                      data-testid="owner-property-card"
                      className="rounded-[10px] border border-[#DDD9D0] bg-[#F5F3EE]/60 p-4"
                    >
                      <p className="type-eyebrow text-[#3D5266]">
                        {p.code} · {p.status}
                      </p>
                      <p className="mt-1 text-base font-semibold text-[#262924]">
                        {p.unit_number ? `Flat ${p.unit_number}, ` : ""}
                        {p.locality}
                      </p>
                      <p className="mt-1 text-xs text-[#5C635A]">
                        Package: {p.service_package.replace(/_/g, " ")} · Visits: {p.visit_frequency}
                      </p>
                      {summary && (
                        <p className="mt-2 text-xs text-[#262924]">
                          {summary.pending_approvals > 0
                            ? `${summary.pending_approvals} quote${summary.pending_approvals === 1 ? "" : "s"} awaiting you`
                            : "No quotes awaiting you"}
                          {" · "}
                          Last visit: {summary.last_visit_date || "none yet"}
                          {" · "}
                          Latest statement: {summary.latest_statement_month || "none yet"}
                          {summary.active_rent_inr != null &&
                            ` · Rent Rs. ${summary.active_rent_inr.toLocaleString("en-IN")}`}
                        </p>
                      )}
                      <button
                        type="button"
                        onClick={() => setEditingFlat(editingFlat === p.id ? null : p.id)}
                        className="mt-2 text-xs font-semibold text-[#3D5266] underline"
                      >
                        {editingFlat === p.id ? "Close flat details" : "Flat details and changes"}
                      </button>
                      {editingFlat === p.id && <PropertyProfileEditor propertyId={p.id} />}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Owner Rental Listing Submission */}
          {allProperties.length > 0 && (
            <section className="rounded-[12px] border border-[#DDD9D0] bg-[#FFFFFF] p-6">
              <h2 className="text-xl font-semibold text-[#262924]">
                List your property for rent
              </h2>
              <p className="mt-1 text-sm text-[#5C635A]">
                Submit your expected rent and terms directly. Our Joka staff verify photos
                and society details before publishing on Rental Properties.
              </p>
              <form
                onSubmit={handleSubmitOwnerListing}
                className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
              >
                <div>
                  <label htmlFor="owner-list-prop" className="field-label">
                    Property
                  </label>
                  <select
                    id="owner-list-prop"
                    required
                    value={listingForm.propertyId}
                    onChange={(e) =>
                      setListingForm({ ...listingForm, propertyId: e.target.value })
                    }
                    className="field"
                  >
                    {allProperties.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.unit_number ? `Flat ${p.unit_number}, ` : ""}
                        {p.locality}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="owner-list-title" className="field-label">
                    Listing headline
                  </label>
                  <input
                    id="owner-list-title"
                    required
                    value={listingForm.title}
                    onChange={(e) =>
                      setListingForm({ ...listingForm, title: e.target.value })
                    }
                    placeholder="e.g., Bright 2 BHK facing inner garden"
                    className="field"
                  />
                </div>
                <div>
                  <label htmlFor="owner-list-rent" className="field-label">
                    Expected monthly rent (₹)
                  </label>
                  <input
                    id="owner-list-rent"
                    type="number"
                    min={1000}
                    required
                    value={listingForm.monthlyRent}
                    onChange={(e) =>
                      setListingForm({ ...listingForm, monthlyRent: e.target.value })
                    }
                    className="field"
                  />
                </div>
                <div>
                  <label htmlFor="owner-list-dep" className="field-label">
                    Security deposit (₹)
                  </label>
                  <input
                    id="owner-list-dep"
                    type="number"
                    min={0}
                    value={listingForm.securityDeposit}
                    onChange={(e) =>
                      setListingForm({ ...listingForm, securityDeposit: e.target.value })
                    }
                    className="field"
                  />
                </div>
                <div>
                  <label htmlFor="owner-list-furn" className="field-label">
                    Furnishing
                  </label>
                  <select
                    id="owner-list-furn"
                    value={listingForm.furnishing}
                    onChange={(e) =>
                      setListingForm({ ...listingForm, furnishing: e.target.value })
                    }
                    className="field"
                  >
                    <option value="unfurnished">Unfurnished</option>
                    <option value="semi-furnished">Semi-furnished</option>
                    <option value="fully-furnished">Fully furnished</option>
                  </select>
                </div>
                <div className="sm:col-span-2 lg:col-span-3">
                  <label htmlFor="owner-list-desc" className="field-label">
                    Notes for prospective tenants
                  </label>
                  <textarea
                    id="owner-list-desc"
                    rows={2}
                    value={listingForm.description}
                    onChange={(e) =>
                      setListingForm({ ...listingForm, description: e.target.value })
                    }
                    className="field py-2"
                  />
                </div>
                <label className="flex items-start gap-2.5 text-sm text-[#262924] sm:col-span-2 lg:col-span-3">
                  <input
                    type="checkbox"
                    data-testid="owner-rental-authority"
                    required
                    checked={listingForm.rentalAuthorityAccepted}
                    onChange={(e) =>
                      setListingForm({ ...listingForm, rentalAuthorityAccepted: e.target.checked })
                    }
                    className="mt-0.5 h-4 w-4 accent-[#3D5266]"
                  />
                  <span>{RENTAL_AUTHORITY_TEXT}</span>
                </label>
                <div className="sm:col-span-2 lg:col-span-3">
                  <button
                    type="submit"
                    disabled={submittingListing}
                    className="btn btn-dark"
                  >
                    {submittingListing ? "Submitting..." : "Submit listing for verification"}
                  </button>
                </div>
              </form>
            </section>
          )}

          {/* Repair Quote Approvals */}
          <section className="rounded-[12px] border border-[#DDD9D0] bg-[#FFFFFF] p-6">
            <div className="flex items-center gap-2">
              <Check className="h-5 w-5 text-[#3D5266]" aria-hidden="true" />
              <h2 className="text-xl font-semibold text-[#262924]">
                Repair quote approvals ({data.approvals.length})
              </h2>
            </div>
            {data.approvals.length === 0 ? (
              <p className="mt-3 text-sm text-[#5C635A]">No repair quotes waiting for approval.</p>
            ) : (
              <div className="mt-4 divide-y divide-[#DDD9D0] border-t border-[#DDD9D0]">
                {data.approvals.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center"
                  >
                    <div>
                      <p className="text-base font-semibold text-[#262924]">
                        {data.properties.find((p) => p.id === item.property_id)?.code} · {item.title} · ₹{item.quoted_amount_inr.toLocaleString("en-IN")}
                      </p>
                      {item.vendor_name && <p>Vendor · {item.vendor_name}</p>}
                      {item.description && (
                        <p className="mt-0.5 text-sm text-[#5C635A]">{item.description}</p>
                      )}
                      {item.decided_by === REPAIR_LIMIT_DECIDER && (
                        <p data-testid="owner-approval-within-limit" className="mt-0.5 text-sm text-[#5C635A]">
                          Went ahead without asking you. {item.decision_notes}.
                        </p>
                      )}
                    </div>
                    {item.status === "pending" ? (
                      <div className="flex gap-2">
                        <button
                          type="button"
                          disabled={decidingId === item.id}
                          onClick={() => void decideApproval(item.id, "approved")}
                          className="btn btn-dark min-h-[40px] px-4 text-sm"
                        >
                          Approve quote
                        </button>
                        <button
                          type="button"
                          disabled={decidingId === item.id}
                          onClick={() => void decideApproval(item.id, "rejected")}
                          className="btn btn-outline min-h-[40px] px-4 text-sm"
                        >
                          Decline
                        </button>
                      </div>
                    ) : (
                      <span className="rounded-full bg-[#ECF2EE] px-3 py-1 text-xs font-semibold capitalize text-[#2F6248]">
                        {item.decided_by === REPAIR_LIMIT_DECIDER ? "Within your limit" : item.status}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Visit Reports & Monthly Statements */}
          <div className="grid gap-6 lg:grid-cols-2">
            <section className="rounded-[12px] border border-[#DDD9D0] bg-[#FFFFFF] p-6">
              <div className="flex items-center gap-2">
                <ClipboardCheck className="h-5 w-5 text-[#3D5266]" aria-hidden="true" />
                <h2 className="text-lg font-semibold text-[#262924]">
                  Visit inspection reports ({data.inspections.length})
                </h2>
              </div>
              {data.inspections.length === 0 ? (
                <p className="mt-3 text-sm text-[#5C635A]">No visit reports published yet.</p>
              ) : (
                <ul className="mt-4 divide-y divide-[#EAE6DD] text-sm">
                  {data.inspections.map((ins) => (
                    <li key={ins.id} className="py-3">
                      <p className="font-semibold text-[#262924]">
                        {data.properties.find((p) => p.id === ins.property_id)?.code} · Visit on {ins.visit_date}
                        {ins.meter_reading ? ` · Meter: ${ins.meter_reading}` : ""}
                      </p>
                      <p className="mt-1 text-[#5C635A]">{ins.summary}</p>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="rounded-[12px] border border-[#DDD9D0] bg-[#FFFFFF] p-6">
              <div className="flex items-center gap-2">
                <ReceiptText className="h-5 w-5 text-[#3D5266]" aria-hidden="true" />
                <h2 className="text-lg font-semibold text-[#262924]">
                  Monthly statements ({data.statements.length})
                </h2>
              </div>
              {data.statements.length === 0 ? (
                <p className="mt-3 text-sm text-[#5C635A]">No monthly statements published yet.</p>
              ) : (
                <ul className="mt-4 divide-y divide-[#EAE6DD] text-sm">
                  {data.statements.map((st) => (
                    <li key={st.id} className="py-3">
                      <p className="font-semibold text-[#262924]">
                        {data.properties.find((p) => p.id === st.property_id)?.code} · {st.period_month} · {st.inspections_count} visit(s)
                      </p>
                      <p className="type-figure mt-0.5 text-[#5C635A]">
                        Rent: ₹{st.rent_received_inr.toLocaleString("en-IN")} · Approved repairs: ₹
                        {st.approved_repairs_inr.toLocaleString("en-IN")} · Fee: ₹
                        {st.management_fee_inr.toLocaleString("en-IN")}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          {/* Agreements & Receipts */}
          {(data.agreements.length > 0 || data.payments.length > 0) && (
            <section className="rounded-[12px] border border-[#DDD9D0] bg-[#FFFFFF] p-6">
              <div className="flex items-center gap-2">
                <FileText className="h-5 w-5 text-[#3D5266]" aria-hidden="true" />
                <h2 className="text-lg font-semibold text-[#262924]">
                  Agreements and verified receipts
                </h2>
              </div>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                {data.agreements.map((ag) => (
                  <div key={ag.id} className="rounded-[8px] border border-[#DDD9D0] p-4 text-sm">
                    <p className="font-semibold text-[#262924]">
                      {ag.reference_id} ({ag.status})
                    </p>
                    <p className="text-[#5C635A]">{ag.property_summary}</p>
                  </div>
                ))}
                {data.payments.map((pay) => (
                  <div key={pay.id} className="rounded-[8px] border border-[#DDD9D0] p-4 text-sm">
                    <p className="font-semibold text-[#262924]">
                      {pay.receipt_number || pay.reference_id} · ₹
                      {pay.amount_inr.toLocaleString("en-IN")} ({pay.status})
                    </p>
                    <p className="text-[#5C635A]">{pay.purpose.replace(/_/g, " ")}</p>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
