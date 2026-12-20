"use client";

import { fetchOrExplain } from "@/lib/api/postJson";
import type { AutomationJobRecord } from "@/lib/automation/jobRunner";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { LeadFlatsEditor } from "@/components/admin/LeadFlatsEditor";
import { OnboardingTaskEvidence } from "@/components/admin/OnboardingTaskEvidence";

// Per-job repair limit offered in the mandate (decided 20 Dec 2026; server enforces RULE_REPAIR_APPROVAL_LIMIT_INR).
const REPAIR_LIMIT_INR = 2000;

export interface PipelineOfferRow {
  id: number;
  listing_id: number;
  lead_id: number;
  offered_by: string;
  proposed_rent: number;
  proposed_deposit: number;
  move_in_date: string;
  conditions: string;
  status: string;
  listing_title: string;
  society: string;
  lead_name: string | null;
}

export interface PipelineHandoverRow {
  id: number;
  tenancy_id: number;
  property_id: number;
  inspection_done: number;
  inventory_recorded: number;
  keys_handed_over: number;
  meter_reading: string;
  documents_verified: number;
  tenant_acknowledged: number;
  completed_at: string;
  property_code: string;
  society: string;
}

export interface PipelineOwnerLeadRow {
  id: number;
  reference_id: string;
  full_name: string;
  email: string;
  phone: string;
  locality: string;
  lead_type: string;
  stage: string;
  converted_property_id: number | null;
}

export interface PipelinePropertyRow {
  id: number;
  code: string;
  society: string;
  locality: string;
  unit_number: string;
  configuration: string;
  service_package: string;
  status: string;
}

export interface PipelineOnboardingTaskRow {
  id: number;
  property_id: number;
  title: string;
  status: string;
  required_evidence?: string;
  evidence_category?: string;
  property_code: string;
  society: string;
}

interface TenancyAdminRow {
  id: number;
  property_code: string;
  society: string;
  tenant_name: string;
  tenant_email: string;
  monthly_rent: number;
  start_date: string;
  end_date: string;
  status: string;
}

interface ApprovalAdminRow {
  id: number;
  property_code: string;
  society: string;
  title: string;
  quoted_amount_inr: number;
  vendor_name: string;
  status: string;
  expense_status: string;
  paid_amount_inr: number;
}

interface OperationsAndOnboardingPanelProps {
  offers: PipelineOfferRow[];
  handovers: PipelineHandoverRow[];
  ownerLeads: PipelineOwnerLeadRow[];
  properties: PipelinePropertyRow[];
  onboardingTasks: PipelineOnboardingTaskRow[];
  automationJobs: AutomationJobRecord[];
  onRefresh: () => Promise<void>;
  onNotice: (msg: string | null) => void;
  onError: (msg: string | null) => void;
}

export function OperationsAndOnboardingPanel({
  offers,
  handovers,
  ownerLeads,
  properties,
  onboardingTasks,
  automationJobs,
  onRefresh,
  onNotice,
  onError,
}: OperationsAndOnboardingPanelProps) {
  const [saving, setSaving] = useState(false);
  const [selectedOwnerLeadId, setSelectedOwnerLeadId] = useState("");
  const [ownerForm, setOwnerForm] = useState({
    customerEmail: "",
    monthlyFee: "2500",
    unitNumber: "",
    servicePackage: "vacant_care",
    overrideReason: "",
    issuedSignUrl: "",
    createdPassword: "",
    coOwnersText: "",
    repairLimitAgreed: false,
  });

  const [agentForm, setAgentForm] = useState({
    fullName: "",
    email: "",
    phone: "",
    password: "",
  });

  const [meterByTenancy, setMeterByTenancy] = useState<Record<number, string>>({});
  const [tenancies, setTenancies] = useState<TenancyAdminRow[]>([]);
  const [approvals, setApprovals] = useState<ApprovalAdminRow[]>([]);
  const [keysReturnedCheck, setKeysReturnedCheck] = useState<Record<number, boolean>>({});

  const [quoteForm, setQuoteForm] = useState({
    propertyId: "",
    title: "",
    quotedAmountInr: "",
    vendorName: "",
  });
  const [stmtForm, setStmtForm] = useState(() => ({
    propertyId: "",
    periodMonth: new Date().toISOString().slice(0, 7),
    rentReceivedInr: "0",
    managementFeeInr: "2500",
    summaryNotes: "",
  }));

  const loadExtraOps = useCallback(async () => {
    try {
      const [tenRes, appRes] = await Promise.all([
        fetchOrExplain("/api/admin/operations/tenancies"),
        fetchOrExplain("/api/admin/operations/approvals"),
      ]);
      const [tenData, appData] = (await Promise.all([tenRes.json(), appRes.json()])) as [
        { tenancies?: TenancyAdminRow[] },
        { approvals?: ApprovalAdminRow[] },
      ];
      setTenancies(tenData.tenancies || []);
      setApprovals(appData.approvals || []);
    } catch {
      // Errors surface in parent banner if triggered by explicit action
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetchOrExplain("/api/admin/operations/tenancies"),
      fetchOrExplain("/api/admin/operations/approvals"),
    ])
      .then(([tenRes, appRes]) => Promise.all([tenRes.json(), appRes.json()]))
      .then(([tenData, appData]) => {
        if (!active) return;
        setTenancies((tenData as { tenancies?: TenancyAdminRow[] }).tenancies || []);
        setApprovals((appData as { approvals?: ApprovalAdminRow[] }).approvals || []);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const selectedOwner = ownerLeads.find((l) => String(l.id) === selectedOwnerLeadId);

  async function handleIssueOwnerAgreement() {
    if (!selectedOwner) return;
    setSaving(true);
    onError(null);
    onNotice(null);
    try {
      const res = await fetchOrExplain("/api/admin/agreements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          leadId: selectedOwner.id,
          templateType: "property_management",
          customerName: selectedOwner.full_name,
          customerEmail: ownerForm.customerEmail || selectedOwner.email,
          customerPhone: selectedOwner.phone,
          propertySummary: `${ownerForm.unitNumber ? `${ownerForm.unitNumber}, ` : ""}${selectedOwner.locality}`,
          monthlyFee: Number(ownerForm.monthlyFee || 0),
          repairApprovalLimitInr: ownerForm.repairLimitAgreed ? REPAIR_LIMIT_INR : 0,
          // One co-owner per line: "Full name, email"
          coOwners: ownerForm.coOwnersText
            .split("\n")
            .map((line) => line.split(",").map((part) => part.trim()))
            .filter((parts) => parts[0])
            .map(([fullName, email]) => ({ fullName, email: email || "" })),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        agreement?: { signToken: string; referenceId: string };
      };
      if (!res.ok) throw new Error(data.error || "Could not issue owner agreement.");
      const url = data.agreement
        ? `/agreements/sign/${data.agreement.signToken}`
        : "";
      setOwnerForm((p) => ({ ...p, issuedSignUrl: url }));
      onNotice(
        `Issued property management agreement ${data.agreement?.referenceId || ""} for ${selectedOwner.full_name}.`
      );
      await onRefresh();
    } catch (err) {
      onError(err instanceof Error ? err.message : "Could not issue agreement.");
    } finally {
      setSaving(false);
    }
  }

  async function handleConvertOwner() {
    if (!selectedOwner) return;
    setSaving(true);
    onError(null);
    onNotice(null);
    try {
      const res = await fetchOrExplain("/api/admin/onboarding/convert", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          leadId: selectedOwner.id,
          unitNumber: ownerForm.unitNumber,
          servicePackage: ownerForm.servicePackage,
          overrideReason: ownerForm.overrideReason || undefined,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        propertyId?: number;
        initialPassword?: string;
      };
      if (!res.ok) throw new Error(data.error || "Owner conversion blocked.");
      setOwnerForm((p) => ({
        ...p,
        createdPassword: data.initialPassword || "",
      }));
      onNotice(
        `Owner onboarded under Property #${data.propertyId}. Share Portal credentials securely with the owner.`
      );
      await onRefresh();
      await loadExtraOps();
    } catch (err) {
      onError(err instanceof Error ? err.message : "Conversion failed.");
    } finally {
      setSaving(false);
    }
  }

  async function handleCreateCoordinator(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    onError(null);
    onNotice(null);
    try {
      const res = await fetchOrExplain("/api/admin/agents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(agentForm),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Could not create coordinator.");
      onNotice(`Coordinator account created for ${agentForm.fullName}.`);
      setAgentForm({ fullName: "", email: "", phone: "", password: "" });
      await onRefresh();
    } catch (err) {
      onError(err instanceof Error ? err.message : "Coordinator creation failed.");
    } finally {
      setSaving(false);
    }
  }

  async function handleOfferDecision(offerId: number, decision: "accepted" | "rejected") {
    setSaving(true);
    onError(null);
    try {
      const res = await fetchOrExplain(`/api/admin/rentals/offers/${offerId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision }),
      });
      if (!res.ok) throw new Error("Could not record offer decision.");
      onNotice(`Offer #${offerId} marked ${decision}.`);
      await onRefresh();
    } catch (err) {
      onError(err instanceof Error ? err.message : "Offer decision failed.");
    } finally {
      setSaving(false);
    }
  }

  async function handleCompleteHandover(tenancyId: number) {
    setSaving(true);
    onError(null);
    try {
      const res = await fetchOrExplain(`/api/admin/rentals/handover/${tenancyId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          inspectionDone: true,
          inventoryRecorded: true,
          keysHandedOver: true,
          meterReading: meterByTenancy[tenancyId] || "Recorded at handover",
          documentsVerified: true,
          tenantAcknowledged: true,
        }),
      });
      if (!res.ok) throw new Error("Could not update handover checklist.");
      onNotice(`Handover checklist completed for Tenancy #${tenancyId}.`);
      await onRefresh();
    } catch (err) {
      onError(err instanceof Error ? err.message : "Handover update failed.");
    } finally {
      setSaving(false);
    }
  }

  async function handleEndTenancy(tenancyId: number) {
    if (!keysReturnedCheck[tenancyId]) {
      onError("Tick key return confirmation before ending this tenancy.");
      return;
    }
    setSaving(true);
    onError(null);
    try {
      const res = await fetchOrExplain(`/api/admin/operations/tenancies/${tenancyId}/close`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          keysReturned: true,
          depositSettlementNotes: "Verified by Joka desk",
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Could not end tenancy.");
      onNotice(`Tenancy #${tenancyId} ended and Resident Portal access revoked.`);
      await loadExtraOps();
    } catch (err) {
      onError(err instanceof Error ? err.message : "Could not close tenancy.");
    } finally {
      setSaving(false);
    }
  }

  async function handleCreateQuote(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    onError(null);
    try {
      const res = await fetchOrExplain("/api/admin/operations/approvals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          propertyId: Number(quoteForm.propertyId),
          title: quoteForm.title,
          quotedAmountInr: Number(quoteForm.quotedAmountInr || 0),
          vendorName: quoteForm.vendorName,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Could not create quote.");
      onNotice("Repair quote sent to the Owner Portal for written approval.");
      setQuoteForm((p) => ({ ...p, title: "", quotedAmountInr: "", vendorName: "" }));
      await loadExtraOps();
    } catch (err) {
      onError(err instanceof Error ? err.message : "Quote creation failed.");
    } finally {
      setSaving(false);
    }
  }

  async function handleUpdateExpense(id: number, expenseStatus: "invoiced" | "paid") {
    setSaving(true);
    onError(null);
    try {
      const res = await fetchOrExplain("/api/admin/operations/approvals", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, expenseStatus }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Could not update expense status.");
      onNotice(`Repair expense #${id} marked ${expenseStatus}.`);
      await loadExtraOps();
    } catch (err) {
      onError(err instanceof Error ? err.message : "Expense update failed.");
    } finally {
      setSaving(false);
    }
  }

  async function handlePublishStatement(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    onError(null);
    try {
      const res = await fetchOrExplain("/api/admin/operations/statements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          propertyId: Number(stmtForm.propertyId),
          periodMonth: stmtForm.periodMonth,
          rentReceivedInr: Number(stmtForm.rentReceivedInr || 0),
          managementFeeInr: Number(stmtForm.managementFeeInr || 0),
          summaryNotes: stmtForm.summaryNotes,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Could not publish statement.");
      onNotice(`Monthly statement published for ${stmtForm.periodMonth}.`);
      setStmtForm((p) => ({ ...p, summaryNotes: "" }));
    } catch (err) {
      onError(err instanceof Error ? err.message : "Statement publish failed.");
    } finally {
      setSaving(false);
    }
  }

  async function handleRunAutomationJobs() {
    setSaving(true);
    onError(null);
    try {
      const res = await fetchOrExplain("/api/admin/jobs/run", { method: "POST" });
      const data = (await res.json().catch(() => ({}))) as {
        processed?: number;
        completed?: number;
        failed?: number;
      };
      onNotice(
        `Automation run complete: ${data.completed ?? 0} processed, ${data.failed ?? 0} failed.`
      );
      await onRefresh();
    } catch (err) {
      onError(err instanceof Error ? err.message : "Could not run automation jobs.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-8">
      {/* 1. Owner Onboarding & Activation */}
      <section className="rounded-[12px] border border-[#DDD9D0] bg-[#FFFFFF] p-6">
        <h2 className="text-lg font-semibold text-[#262924]">
          Owner Onboarding, Agreement &amp; Portal Activation
        </h2>
        <p className="mt-1 text-sm text-[#5C635A]">
          Issue a property management agreement, convert a signed and verified owner lead into a managed property, and complete setup tasks without calling APIs manually.
        </p>

        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <div>
            <label className="field-label">Owner Lead</label>
            <select
              value={selectedOwnerLeadId}
              onChange={(e) => {
                const id = e.target.value;
                setSelectedOwnerLeadId(id);
                const found = ownerLeads.find((l) => String(l.id) === id);
                setOwnerForm((p) => ({
                  ...p,
                  customerEmail: found?.email || "",
                  issuedSignUrl: "",
                  createdPassword: "",
                }));
              }}
              className="field"
            >
              <option value="">Choose owner lead</option>
              {ownerLeads.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.reference_id} · {l.full_name} ({l.locality})
                  {l.converted_property_id ? " [Converted]" : ""}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="field-label">Owner email (for signing link)</label>
            <input
              type="email"
              value={ownerForm.customerEmail}
              onChange={(e) =>
                setOwnerForm((p) => ({ ...p, customerEmail: e.target.value }))
              }
              placeholder="owner@example.com"
              className="field"
            />
          </div>
          <div>
            <label className="field-label">Unit &amp; Monthly Care Fee (₹)</label>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                placeholder="Tower / Unit"
                value={ownerForm.unitNumber}
                onChange={(e) =>
                  setOwnerForm((p) => ({ ...p, unitNumber: e.target.value }))
                }
                className="field"
              />
              <input
                type="number"
                value={ownerForm.monthlyFee}
                onChange={(e) =>
                  setOwnerForm((p) => ({ ...p, monthlyFee: e.target.value }))
                }
                className="field"
              />
            </div>
          </div>
        </div>

        {selectedOwner && <LeadFlatsEditor key={selectedOwner.id} leadId={selectedOwner.id} />}
        <div className="mt-3">
          <label className="field-label">Co-owners who must also sign (one per line: name, email)</label>
          <textarea
            rows={2}
            value={ownerForm.coOwnersText}
            onChange={(e) => setOwnerForm((p) => ({ ...p, coOwnersText: e.target.value }))}
            placeholder="Rina Bose, rina@example.com"
            className="field py-2"
          />
        </div>
        <label className="mt-3 flex items-start gap-2 text-xs text-[#262924]">
          <input
            type="checkbox"
            data-testid="owner-repair-limit"
            checked={ownerForm.repairLimitAgreed}
            onChange={(e) => setOwnerForm((p) => ({ ...p, repairLimitAgreed: e.target.checked }))}
            className="mt-0.5"
          />
          <span>
            Owner agreed that repairs up to ₹{REPAIR_LIMIT_INR.toLocaleString("en-IN")} per job can go ahead
            without asking first. Leave unticked and every paid repair needs their approval.
          </span>
        </label>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={saving || !selectedOwnerLeadId}
            onClick={() => void handleIssueOwnerAgreement()}
            className="rounded-[8px] border border-[#DDD9D0] bg-[#F5F3EE] px-3.5 py-2 text-xs font-semibold text-[#262924] hover:bg-[#EAE6DD] disabled:opacity-50"
          >
            Issue PM Agreement
          </button>
          <button
            type="button"
            disabled={saving || !selectedOwnerLeadId}
            onClick={() => void handleConvertOwner()}
            className="rounded-[8px] bg-[#262924] px-3.5 py-2 text-xs font-semibold text-[#FFFFFF] hover:bg-[#3A3E37] disabled:opacity-50"
          >
            Convert to Active Owner &amp; Property
          </button>
          <input
            type="text"
            placeholder="Override reason (optional exception)"
            value={ownerForm.overrideReason}
            onChange={(e) =>
              setOwnerForm((p) => ({ ...p, overrideReason: e.target.value }))
            }
            className="min-h-[34px] min-w-[240px] rounded-[8px] border border-[#DDD9D0] px-3 text-xs"
          />
        </div>

        {ownerForm.issuedSignUrl && (
          <p className="mt-3 rounded-[8px] border border-[#DDD9D0] bg-[#F5F3EE] p-3 text-xs text-[#262924]">
            Signing link ready:{" "}
            <a href={ownerForm.issuedSignUrl} className="font-semibold text-[#3D5266] underline">
              {ownerForm.issuedSignUrl}
            </a>
          </p>
        )}
        {ownerForm.createdPassword && (
          <p className="mt-3 rounded-[8px] border border-[#3D7A5A]/40 bg-[#ECF2EE] p-3 text-xs text-[#1E211D]">
            One-time Owner Portal password (save securely now):{" "}
            <strong className="type-figure">{ownerForm.createdPassword}</strong>
          </p>
        )}

        {onboardingTasks.length > 0 && (
          <div className="mt-5 border-t border-[#DDD9D0] pt-4">
            <h3 className="text-sm font-semibold text-[#262924]">
              Property Onboarding Checklist ({onboardingTasks.filter((t) => t.status === "pending").length} open)
            </h3>
            <ul className="mt-2 divide-y divide-[#EAE6DD] text-xs">
              {onboardingTasks.slice(0, 21).map((t) => (
                <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <span>
                    <strong className="text-[#262924]">{t.property_code}</strong> ({t.society}):{" "}
                    {t.title}
                  </span>
                  <OnboardingTaskEvidence
                    task={t}
                    onError={(message) => onError(message)}
                    onDone={async (message) => {
                      onNotice(message);
                      await onRefresh();
                    }}
                  />
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* 2. Offers, Handovers & Tenancy Exit */}
      <section className="rounded-[12px] border border-[#DDD9D0] bg-[#FFFFFF] p-6">
        <h2 className="text-lg font-semibold text-[#262924]">
          Rental Offers, Handover Completion &amp; Tenancy Exit
        </h2>

        {offers.length > 0 && (
          <div className="mt-4">
            <h3 className="text-sm font-semibold text-[#262924]">Recent Rental Offers</h3>
            <ul className="mt-2 divide-y divide-[#EAE6DD] text-xs">
              {offers.slice(0, 12).map((o) => (
                <li key={o.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                  <div>
                    <span className="font-semibold text-[#262924]">
                      Offer #{o.id} · {o.lead_name || `Lead #${o.lead_id}`} · {o.society}
                    </span>{" "}
                    <span className="text-[#5C635A]">
                      Rent ₹{o.proposed_rent.toLocaleString("en-IN")} / Deposit ₹
                      {o.proposed_deposit.toLocaleString("en-IN")} · Status: {o.status}
                    </span>
                  </div>
                  {o.status === "pending" && (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => void handleOfferDecision(o.id, "accepted")}
                        className="rounded-full bg-[#2F6248] px-3 py-1 font-semibold text-[#FFFFFF]"
                      >
                        Accept
                      </button>
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => void handleOfferDecision(o.id, "rejected")}
                        className="rounded-full border border-[#B5453A]/40 px-3 py-1 font-semibold text-[#92352C]"
                      >
                        Reject
                      </button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}

        {handovers.length > 0 && (
          <div className="mt-5 border-t border-[#DDD9D0] pt-4">
            <h3 className="text-sm font-semibold text-[#262924]">Property Handover Checklists</h3>
            <ul className="mt-2 divide-y divide-[#EAE6DD] text-xs">
              {handovers.slice(0, 10).map((h) => (
                <li key={h.tenancy_id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                  <div>
                    <span className="font-semibold text-[#262924]">
                      Tenancy #{h.tenancy_id} · {h.property_code} ({h.society})
                    </span>{" "}
                    <span className="text-[#5C635A]">
                      {h.completed_at
                        ? `Completed (${h.meter_reading})`
                        : "Pending inspection, meter & keys"}
                    </span>
                  </div>
                  {!h.completed_at && (
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        placeholder="Meter reading (e.g. 14200 kWh)"
                        value={meterByTenancy[h.tenancy_id] || ""}
                        onChange={(e) =>
                          setMeterByTenancy((p) => ({
                            ...p,
                            [h.tenancy_id]: e.target.value,
                          }))
                        }
                        className="min-h-[32px] rounded-[6px] border border-[#DDD9D0] px-2.5 text-xs"
                      />
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => void handleCompleteHandover(h.tenancy_id)}
                        className="rounded-full bg-[#262924] px-3 py-1 font-semibold text-[#FFFFFF]"
                      >
                        Complete Handover
                      </button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}

        {tenancies.length > 0 && (
          <div className="mt-5 border-t border-[#DDD9D0] pt-4">
            <h3 className="text-sm font-semibold text-[#262924]">
              Active &amp; Scheduled Tenancies (Move-Out &amp; Access Revocation)
            </h3>
            <ul className="mt-2 divide-y divide-[#EAE6DD] text-xs">
              {tenancies.slice(0, 10).map((t) => (
                <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                  <div>
                    <span className="font-semibold text-[#262924]">
                      Tenancy #{t.id} · {t.tenant_name} · {t.society}
                    </span>{" "}
                    <span className="text-[#5C635A]">
                      {t.start_date} to {t.end_date} · Status: {t.status}
                    </span>
                  </div>
                  {t.status !== "ended" && (
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="flex items-center gap-1.5 text-xs text-[#262924]">
                        <input
                          type="checkbox"
                          checked={Boolean(keysReturnedCheck[t.id])}
                          onChange={(e) =>
                            setKeysReturnedCheck((p) => ({ ...p, [t.id]: e.target.checked }))
                          }
                          className="h-3.5 w-3.5 accent-[#3D5266]"
                        />
                        <span>Keys returned</span>
                      </label>
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => void handleEndTenancy(t.id)}
                        className="rounded-full border border-[#B5453A]/40 bg-[#F8ECEB] px-3 py-1 font-semibold text-[#92352C]"
                      >
                        End tenancy &amp; revoke access
                      </button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* 3. Repair Quotes, Monthly Statements & Coordinator Provisioning */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-[12px] border border-[#DDD9D0] bg-[#FFFFFF] p-6">
          <h2 className="text-lg font-semibold text-[#262924]">
            Written Repair Quotes &amp; Monthly Statements
          </h2>

          <form onSubmit={handleCreateQuote} className="mt-4 space-y-3 border-b border-[#DDD9D0] pb-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#5C635A]">
              Issue repair quote for owner written approval
            </p>
            <select
              required
              value={quoteForm.propertyId}
              onChange={(e) => setQuoteForm({ ...quoteForm, propertyId: e.target.value })}
              className="field text-sm"
            >
              <option value="">Choose managed property</option>
              {properties.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.code} · {p.society} ({p.configuration || "Home"})
                </option>
              ))}
            </select>
            <div className="grid gap-2 sm:grid-cols-3">
              <input
                type="text"
                required
                placeholder="Work item (e.g. Tap replacement)"
                value={quoteForm.title}
                onChange={(e) => setQuoteForm({ ...quoteForm, title: e.target.value })}
                className="field text-sm sm:col-span-2"
              />
              <input
                type="number"
                required
                min={1}
                placeholder="Quote ₹"
                value={quoteForm.quotedAmountInr}
                onChange={(e) =>
                  setQuoteForm({ ...quoteForm, quotedAmountInr: e.target.value })
                }
                className="field text-sm"
              />
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                placeholder="Vendor name"
                value={quoteForm.vendorName}
                onChange={(e) => setQuoteForm({ ...quoteForm, vendorName: e.target.value })}
                className="field text-sm"
              />
              <button type="submit" disabled={saving} className="btn btn-dark shrink-0">
                Send quote
              </button>
            </div>
          </form>

          {approvals.length > 0 && (
            <div className="mt-4 border-b border-[#DDD9D0] pb-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#5C635A]">
                Expense Tracking (Quote / Invoiced / Paid)
              </p>
              <ul className="mt-2 divide-y divide-[#EAE6DD] text-xs">
                {approvals.slice(0, 6).map((ap) => (
                  <li key={ap.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                    <span>
                      <strong>{ap.property_code}</strong>: {ap.title} (₹
                      {ap.quoted_amount_inr.toLocaleString("en-IN")}) · Owner: {ap.status} · Expense:{" "}
                      {ap.expense_status || "quoted"}
                    </span>
                    {ap.status === "approved" && ap.expense_status !== "paid" && (
                      <div className="flex gap-1.5">
                        {ap.expense_status !== "invoiced" && (
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => void handleUpdateExpense(ap.id, "invoiced")}
                            className="rounded-full border border-[#DDD9D0] px-2.5 py-0.5 font-semibold"
                          >
                            Mark invoiced
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => void handleUpdateExpense(ap.id, "paid")}
                          className="rounded-full bg-[#2F6248] px-2.5 py-0.5 font-semibold text-[#FFFFFF]"
                        >
                          Mark paid
                        </button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <form onSubmit={handlePublishStatement} className="mt-4 space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#5C635A]">
              Publish monthly owner statement
            </p>
            <div className="grid gap-2 sm:grid-cols-2">
              <select
                required
                value={stmtForm.propertyId}
                onChange={(e) => setStmtForm({ ...stmtForm, propertyId: e.target.value })}
                className="field text-sm"
              >
                <option value="">Choose managed property</option>
                {properties.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.code} · {p.society}
                  </option>
                ))}
              </select>
              <input
                type="month"
                required
                value={stmtForm.periodMonth}
                onChange={(e) => setStmtForm({ ...stmtForm, periodMonth: e.target.value })}
                className="field text-sm"
              />
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              <input
                type="number"
                min={0}
                placeholder="Rent received ₹"
                value={stmtForm.rentReceivedInr}
                onChange={(e) =>
                  setStmtForm({ ...stmtForm, rentReceivedInr: e.target.value })
                }
                className="field text-sm"
              />
              <input
                type="number"
                min={0}
                placeholder="Management fee ₹"
                value={stmtForm.managementFeeInr}
                onChange={(e) =>
                  setStmtForm({ ...stmtForm, managementFeeInr: e.target.value })
                }
                className="field text-sm"
              />
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                placeholder="Statement summary notes"
                value={stmtForm.summaryNotes}
                onChange={(e) => setStmtForm({ ...stmtForm, summaryNotes: e.target.value })}
                className="field text-sm"
              />
              <button type="submit" disabled={saving} className="btn btn-dark shrink-0">
                Publish
              </button>
            </div>
          </form>
        </section>

        {/* 4. Coordinator Provisioning & Automation Queue Monitor */}
        <section className="space-y-6">
          <div className="rounded-[12px] border border-[#DDD9D0] bg-[#FFFFFF] p-6">
            <h2 className="text-lg font-semibold text-[#262924]">
              Provision Joka Coordinator Account
            </h2>
            <form onSubmit={handleCreateCoordinator} className="mt-4 grid gap-3 sm:grid-cols-2">
              <input
                type="text"
                required
                placeholder="Full name"
                value={agentForm.fullName}
                onChange={(e) => setAgentForm({ ...agentForm, fullName: e.target.value })}
                className="field text-sm"
              />
              <input
                type="email"
                required
                placeholder="Coordinator email"
                value={agentForm.email}
                onChange={(e) => setAgentForm({ ...agentForm, email: e.target.value })}
                className="field text-sm"
              />
              <input
                type="tel"
                required
                placeholder="+91 98300 12345"
                value={agentForm.phone}
                onChange={(e) => setAgentForm({ ...agentForm, phone: e.target.value })}
                className="field text-sm"
              />
              <input
                type="password"
                required
                minLength={10}
                placeholder="Initial password (10+ chars)"
                value={agentForm.password}
                onChange={(e) => setAgentForm({ ...agentForm, password: e.target.value })}
                className="field text-sm"
              />
              <div className="sm:col-span-2">
                <button type="submit" disabled={saving} className="btn btn-dark">
                  Create coordinator login
                </button>
              </div>
            </form>
          </div>

          <div className="rounded-[12px] border border-[#DDD9D0] bg-[#FFFFFF] p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-semibold text-[#262924]">
                Automation &amp; Reminder Delivery Monitor
              </h2>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleRunAutomationJobs()}
                className="rounded-full border border-[#DDD9D0] bg-[#F5F3EE] px-3 py-1.5 text-xs font-semibold text-[#262924] hover:bg-[#EAE6DD]"
              >
                Run due jobs now
              </button>
            </div>
            {automationJobs.length === 0 ? (
              <p className="mt-3 text-sm text-[#5C635A]">No automation jobs queued yet.</p>
            ) : (
              <ul className="mt-3 divide-y divide-[#EAE6DD] text-xs">
                {automationJobs.slice(0, 10).map((job) => (
                  <li key={job.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                    <div>
                      <span className="font-semibold text-[#262924]">
                        {job.eventType.replace(/_/g, " ")}
                      </span>{" "}
                      <span className="text-[#5C635A]">
                        · {job.entityId} ({job.channel})
                      </span>
                      {job.lastError && (
                        <p className="text-[11px] text-[#7A4B0E]">{job.lastError}</p>
                      )}
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 font-semibold ${
                        job.status === "completed"
                          ? "bg-[#ECF2EE] text-[#2F6248]"
                          : job.status === "simulated"
                            ? "bg-[#FAF2EA] text-[#7A4B0E]"
                            : job.status === "failed"
                              ? "bg-[#F8ECEB] text-[#92352C]"
                              : "bg-[#EEF1F4] text-[#3D5266]"
                      }`}
                    >
                      {job.status === "simulated" ? "Simulated (manual check)" : job.status}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
