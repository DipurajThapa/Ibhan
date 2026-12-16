"use client";

import { fetchOrExplain } from "@/lib/api/postJson";
import { formatIndiaDate } from "@/lib/formatDate";
import { buildWhatsAppUrl } from "@/config/site";
import { NOT_ASKED } from "@/lib/api/validation";
import {
  LEAD_PERSONA_LABELS,
  LEAD_PRIORITIES,
  LEAD_STAGES,
  LEAD_STAGE_LABELS,
  LEAD_TYPES,
  LEAD_TYPE_LABELS,
  type CrmFollowUpTask,
  type CrmLeadDetail,
  type CrmPipelineSummary,
  type LeadStage,
  type TaskStatus,
} from "@/lib/crm/types";
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Download,
  ListChecks,
  Plus,
  Search,
} from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";

interface LeadPipelineTabProps {
  leads: CrmLeadDetail[];
  tasks: CrmFollowUpTask[];
  summary: CrmPipelineSummary | null;
  onRefresh: () => Promise<void>;
  onNotice: (msg: string | null) => void;
  onError: (msg: string | null) => void;
}

const DATE_TIME = {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
} as const;

export function LeadPipelineTab({
  leads,
  tasks,
  summary,
  onRefresh,
  onNotice,
  onError,
}: LeadPipelineTabProps) {
  const [subView, setSubView] = useState<"pipeline" | "tasks">("pipeline");
  const [audienceFilter, setAudienceFilter] = useState<"all" | "owners" | "seekers">("all");
  const [channelFilter, setChannelFilter] = useState<string>("all");
  const [stageFilter, setStageFilter] = useState<string>("all");
  const [priorityFilter, setPriorityFilter] = useState<string>("all");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [showInboundForm, setShowInboundForm] = useState(false);
  const [savingInbound, setSavingInbound] = useState(false);
  const [inbound, setInbound] = useState({
    leadType: "rental_enquiry" as "rental_enquiry" | "owner_enquiry" | "rental_assessment",
    channel: "phone_call",
    utmSource: "phone",
    utmCampaign: "",
    externalRef: "",
    fullName: "",
    phone: "",
    email: "",
    locality: "Godrej Se7en, Joka",
    monthlyBudgetInr: "",
    moveInWindow: "within_30_days",
    notes: "",
  });
  const [expandedLeadIds, setExpandedLeadIds] = useState<Record<number, boolean>>({});
  const [drafts, setDrafts] = useState<
    Record<
      number,
      { stage: LeadStage; assignedCoordinator: string; staffNotes: string }
    >
  >({});
  const [savingId, setSavingId] = useState<number | null>(null);
  const [updatingTaskId, setUpdatingTaskId] = useState<number | null>(null);

  const filteredLeads = useMemo(() => {
    const q = query.trim().toLowerCase();
    return leads.filter((lead) => {
      const isSeeker =
        lead.leadType === "rental_enquiry" ||
        lead.leadType === "property_visit" ||
        lead.persona === "prospective_tenant";
      if (audienceFilter === "seekers" && !isSeeker) return false;
      if (audienceFilter === "owners" && isSeeker) return false;
      if (channelFilter !== "all") {
        const meta = (lead.metadata || {}) as Record<string, unknown>;
        const src = String(meta.utm_source || meta.first_utm_source || meta.channel || "direct").toLowerCase();
        if (channelFilter === "direct") {
          if (src !== "direct" && src !== "") return false;
        } else if (!src.includes(channelFilter)) {
          return false;
        }
      }
      if (stageFilter !== "all" && lead.stage !== stageFilter) return false;
      if (priorityFilter !== "all" && lead.priority !== priorityFilter) {
        return false;
      }
      if (typeFilter !== "all" && lead.leadType !== typeFilter) return false;
      if (!q) return true;
      return (
        lead.fullName.toLowerCase().includes(q) ||
        lead.referenceId.toLowerCase().includes(q) ||
        lead.locality.toLowerCase().includes(q) ||
        lead.phone.toLowerCase().includes(q) ||
        lead.email.toLowerCase().includes(q)
      );
    });
  }, [leads, audienceFilter, channelFilter, stageFilter, priorityFilter, typeFilter, query]);

  const PAGE_SIZE = 25;
  const totalPages = Math.max(1, Math.ceil(filteredLeads.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedLeads = useMemo(
    () => filteredLeads.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [filteredLeads, safePage]
  );

  async function handleCreateInboundLead(e: FormEvent) {
    e.preventDefault();
    setSavingInbound(true);
    onError(null);
    onNotice(null);
    try {
      const res = await fetchOrExplain("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          leadType: inbound.leadType,
          persona: inbound.leadType === "rental_enquiry" ? "prospective_tenant" : undefined,
          sourcePage: `staff-inbound:${inbound.channel}`,
          fullName: inbound.fullName,
          phone: inbound.phone,
          email: inbound.email,
          locality: inbound.locality,
          notes: inbound.notes,
          whatsappConsent: inbound.channel === "whatsapp",
          metadata: {
            channel: inbound.channel,
            utm_source: inbound.utmSource || inbound.channel,
            utm_campaign: inbound.utmCampaign,
            externalRef: inbound.externalRef,
            ...(inbound.monthlyBudgetInr
              ? { monthlyBudgetInr: Number(inbound.monthlyBudgetInr) }
              : {}),
            ...(inbound.leadType === "rental_enquiry"
              ? { moveInWindow: inbound.moveInWindow }
              : {}),
          },
        }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error || "Could not log inbound lead.");
      }
      onNotice(`Logged inbound ${inbound.channel.replace(/_/g, " ")} lead for ${inbound.fullName}.`);
      setInbound((prev) => ({
        ...prev,
        fullName: "",
        phone: "",
        email: "",
        externalRef: "",
        monthlyBudgetInr: "",
        notes: "",
      }));
      setShowInboundForm(false);
      await onRefresh();
    } catch (err) {
      onError(err instanceof Error ? err.message : "Could not save inbound lead.");
    } finally {
      setSavingInbound(false);
    }
  }

  async function saveLead(lead: CrmLeadDetail) {
    const draft = drafts[lead.id] || {
      stage: lead.stage,
      assignedCoordinator: lead.assignedCoordinator,
      staffNotes: lead.staffNotes,
    };

    setSavingId(lead.id);
    onError(null);
    onNotice(null);
    try {
      const res = await fetchOrExplain(`/api/admin/crm/leads/${lead.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(draft),
      });
      const payload = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        throw new Error(payload.error || "Unable to update lead.");
      }
      onNotice(`Updated lead ${lead.referenceId} (${LEAD_STAGE_LABELS[draft.stage]}).`);
      await onRefresh();
      setDrafts((prev) => {
        const next = { ...prev };
        delete next[lead.id];
        return next;
      });
    } catch (err) {
      onError(err instanceof Error ? err.message : "Failed to update lead.");
    } finally {
      setSavingId(null);
    }
  }

  async function toggleTaskStatus(taskId: number, status: TaskStatus) {
    setUpdatingTaskId(taskId);
    onError(null);
    onNotice(null);
    try {
      const res = await fetchOrExplain(`/api/admin/crm/tasks/${taskId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) throw new Error("Failed to update follow-up task.");
      onNotice(`Follow-up task marked ${status}.`);
      await onRefresh();
    } catch (err) {
      onError(err instanceof Error ? err.message : "Task update failed.");
    } finally {
      setUpdatingTaskId(null);
    }
  }

  const pendingTasksCount = tasks.filter((t) => t.status === "pending").length;

  return (
    <div data-testid="lead-pipeline-tab" className="space-y-6">
      {/* Stage Summary Strip */}
      {summary && (
        <div className="grid gap-3 sm:grid-cols-4 lg:grid-cols-7">
          {LEAD_STAGES.map((stage) => {
            const active = stageFilter === stage;
            return (
              <button
                key={stage}
                type="button"
                onClick={() =>
                  setStageFilter((prev) => (prev === stage ? "all" : stage))
                }
                className={`rounded-[10px] border p-3.5 text-left transition-colors duration-150 ${
                  active
                    ? "border-[#262924] bg-[#262924] text-[#FFFFFF]"
                    : "border-[#D8D3C7] bg-[#FFFFFF] text-[#262924] hover:bg-[#F5F3EE]"
                }`}
              >
                <p
                  className={`text-[11px] font-semibold uppercase tracking-wider ${
                    active ? "text-[#D8D3C7]" : "text-[#5B7186]"
                  }`}
                >
                  {LEAD_STAGE_LABELS[stage]}
                </p>
                <p className="type-figure mt-1 text-xl font-semibold">
                  {summary.byStage[stage] || 0}
                </p>
              </button>
            );
          })}
        </div>
      )}

      {/* Sub-view switcher & Export */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#D8D3C7] pb-4">
        <div className="flex gap-2">
          <button
            type="button"
            data-testid="pipeline-subtab-leads"
            onClick={() => setSubView("pipeline")}
            className={`min-h-[40px] rounded-full px-5 text-sm font-semibold ${
              subView === "pipeline"
                ? "bg-[#3D5266] text-[#FFFFFF]"
                : "border border-[#D8D3C7] bg-[#FFFFFF] text-[#262924]"
            }`}
          >
            Lead Pipeline ({leads.length})
          </button>
          <button
            type="button"
            data-testid="pipeline-subtab-tasks"
            onClick={() => setSubView("tasks")}
            className={`inline-flex min-h-[40px] items-center gap-2 rounded-full px-5 text-sm font-semibold ${
              subView === "tasks"
                ? "bg-[#3D5266] text-[#FFFFFF]"
                : "border border-[#D8D3C7] bg-[#FFFFFF] text-[#262924]"
            }`}
          >
            <ListChecks className="h-4 w-4" aria-hidden="true" />
            <span>Follow-Up Tasks ({pendingTasksCount} pending)</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowInboundForm((v) => !v)}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#262924] px-4 text-sm font-semibold text-[#FFFFFF] hover:bg-[#3A3E37]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>{showInboundForm ? "Close inbound form" : "Log Call / Portal / WhatsApp Lead"}</span>
          </button>
          <a
            href="/api/admin/crm/leads?format=csv"
            download
            className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-[#D8D3C7] bg-[#FFFFFF] px-4 text-sm font-semibold text-[#262924] hover:bg-[#EAE6DD]"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Export Leads CSV</span>
          </a>
        </div>
      </div>

      {showInboundForm && (
        <form
          onSubmit={handleCreateInboundLead}
          className="rounded-[12px] border border-[#3D5266]/40 bg-[#FFFFFF] p-5 shadow-xs"
        >
          <h3 className="text-base font-semibold text-[#262924]">
            Log Inbound Omnichannel Lead (Phone, WhatsApp, Portal, or Referral)
          </h3>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <select
              value={inbound.leadType}
              onChange={(e) =>
                setInbound({
                  ...inbound,
                  leadType: e.target.value as
                    | "rental_enquiry"
                    | "owner_enquiry"
                    | "rental_assessment",
                })
              }
              className="field min-h-[40px] text-sm"
            >
              <option value="rental_enquiry">Tenant / Rental Seeker</option>
              <option value="owner_enquiry">Property Owner (Management)</option>
              <option value="rental_assessment">Property Owner (Rent Out Flat)</option>
            </select>
            <select
              value={inbound.channel}
              onChange={(e) => {
                const ch = e.target.value;
                setInbound({ ...inbound, channel: ch, utmSource: ch });
              }}
              className="field min-h-[40px] text-sm"
            >
              <option value="phone_call">Inbound Phone Call</option>
              <option value="whatsapp">Inbound WhatsApp</option>
              <option value="portal_99acres">99acres Portal</option>
              <option value="portal_housing">Housing.com Portal</option>
              <option value="portal_magicbricks">Magicbricks Portal</option>
              <option value="referral">Society / Owner Referral</option>
            </select>
            <input
              type="text"
              placeholder="Campaign or Portal Listing Ref (optional)"
              value={inbound.externalRef}
              onChange={(e) => setInbound({ ...inbound, externalRef: e.target.value })}
              className="field min-h-[40px] text-sm"
            />
            <input
              type="text"
              required
              placeholder="Full name"
              value={inbound.fullName}
              onChange={(e) => setInbound({ ...inbound, fullName: e.target.value })}
              className="field min-h-[40px] text-sm"
            />
            <input
              type="tel"
              required
              placeholder="Mobile number (+91 ...)"
              value={inbound.phone}
              onChange={(e) => setInbound({ ...inbound, phone: e.target.value })}
              className="field min-h-[40px] text-sm"
            />
            <input
              type="text"
              required
              placeholder="Society or area (e.g. Godrej Se7en, Joka)"
              value={inbound.locality}
              onChange={(e) => setInbound({ ...inbound, locality: e.target.value })}
              className="field min-h-[40px] text-sm"
            />
            <input
              type="number"
              placeholder="Monthly budget ₹ (if tenant)"
              value={inbound.monthlyBudgetInr}
              onChange={(e) => setInbound({ ...inbound, monthlyBudgetInr: e.target.value })}
              className="field min-h-[40px] text-sm"
            />
            <input
              type="text"
              placeholder="Notes (requirements, call summary)"
              value={inbound.notes}
              onChange={(e) => setInbound({ ...inbound, notes: e.target.value })}
              className="field min-h-[40px] text-sm sm:col-span-2"
            />
          </div>
          <div className="mt-4 flex justify-end">
            <button type="submit" disabled={savingInbound} className="btn btn-dark min-h-[40px]">
              {savingInbound ? "Saving..." : "Save inbound lead"}
            </button>
          </div>
        </form>
      )}

      {subView === "pipeline" ? (
        <>
          {/* Audience Split + Filters */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              {(
                [
                  { key: "all", label: "All audiences" },
                  { key: "owners", label: "Property Owners" },
                  { key: "seekers", label: "Rental Seekers" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => {
                    setAudienceFilter(tab.key);
                    setPage(1);
                  }}
                  className={`min-h-[34px] rounded-full px-3.5 text-xs font-semibold ${
                    audienceFilter === tab.key
                      ? "bg-[#262924] text-[#FFFFFF]"
                      : "border border-[#D8D3C7] bg-[#FFFFFF] text-[#262924] hover:bg-[#F5F3EE]"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <select
              aria-label="Filter leads by acquisition channel"
              value={channelFilter}
              onChange={(e) => {
                setChannelFilter(e.target.value);
                setPage(1);
              }}
              className="min-h-[36px] rounded-[8px] border border-[#D8D3C7] bg-[#FFFFFF] px-3 text-xs font-medium"
            >
              <option value="all">All acquisition channels</option>
              <option value="direct">Website / Direct</option>
              <option value="meta">Meta / Instagram Ads</option>
              <option value="google">Google Search Ads</option>
              <option value="portal">Rental Portals (99acres / Housing / Magicbricks)</option>
              <option value="phone">Inbound Phone Call</option>
              <option value="whatsapp">Inbound WhatsApp</option>
              <option value="referral">Society Referral</option>
            </select>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5B7186]"
                aria-hidden="true"
              />
              <input
                type="search"
                aria-label="Search CRM leads"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search name, ref ID, phone..."
                className="min-h-[40px] w-full rounded-[8px] border border-[#D8D3C7] bg-[#FFFFFF] pl-9 pr-3 text-sm"
              />
            </div>

            <select
              aria-label="Filter leads by stage"
              value={stageFilter}
              onChange={(e) => setStageFilter(e.target.value)}
              className="min-h-[40px] rounded-[8px] border border-[#D8D3C7] bg-[#FFFFFF] px-3 text-sm"
            >
              <option value="all">All pipeline stages</option>
              {LEAD_STAGES.map((s) => (
                <option key={s} value={s}>
                  {LEAD_STAGE_LABELS[s]}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter leads by priority"
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              className="min-h-[40px] rounded-[8px] border border-[#D8D3C7] bg-[#FFFFFF] px-3 text-sm"
            >
              <option value="all">All priorities</option>
              {LEAD_PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {p.toUpperCase()} priority
                </option>
              ))}
            </select>

            <select
              aria-label="Filter leads by form category"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="min-h-[40px] rounded-[8px] border border-[#D8D3C7] bg-[#FFFFFF] px-3 text-sm"
            >
              <option value="all">All lead sources</option>
              {LEAD_TYPES.map((t) => (
                <option key={t} value={t}>
                  {LEAD_TYPE_LABELS[t]}
                </option>
              ))}
            </select>
          </div>

          <div data-testid="crm-leads-list" className="space-y-4">
            {filteredLeads.length === 0 ? (
              <div className="rounded-[12px] border border-[#D8D3C7] bg-[#FFFFFF] p-8 text-sm text-[#52564F]">
                No leads matched your active filters.
              </div>
            ) : (
              pagedLeads.map((lead) => {
                const draft = drafts[lead.id] || {
                  stage: lead.stage,
                  assignedCoordinator: lead.assignedCoordinator,
                  staffNotes: lead.staffNotes,
                };
                const expanded = Boolean(expandedLeadIds[lead.id]);
                const pendingLeadTasks = lead.tasks.filter(
                  (t) => t.status === "pending"
                ).length;

                return (
                  <article
                    key={lead.id}
                    data-testid={`crm-lead-${lead.referenceId}`}
                    className="rounded-[12px] border border-[#D8D3C7] bg-[#FFFFFF] p-6"
                  >
                    <div className="flex flex-col justify-between gap-4 border-b border-[#EAE6DD] pb-4 lg:flex-row">
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="type-figure text-xs font-semibold text-[#3D5266]">
                            {lead.referenceId}
                          </span>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold uppercase ${
                              lead.priority === "high"
                                ? "bg-[#FAF2EA] text-[#7A4B0E]"
                                : lead.priority === "medium"
                                  ? "bg-[#EEF1F4] text-[#3D5266]"
                                  : "bg-[#F5F3EE] text-[#52564F]"
                            }`}
                          >
                            {lead.priority} · {lead.leadScore}/100
                          </span>
                          <span className="rounded-full bg-[#F5F3EE] px-2.5 py-0.5 text-xs font-medium text-[#262924]">
                            {LEAD_TYPE_LABELS[lead.leadType] || lead.leadType}
                          </span>
                          <span className="rounded-full bg-[#F5F3EE] px-2.5 py-0.5 text-xs text-[#52564F]">
                            {LEAD_PERSONA_LABELS[lead.persona] || lead.persona}
                          </span>
                        </div>

                        <h3 className="text-lg font-semibold text-[#262924]">
                          {lead.fullName} — {lead.locality}
                        </h3>
                        <p className="text-sm text-[#1E211D]">
                          Phone: {lead.phone}
                          {lead.email ? ` · Email: ${lead.email}` : ""}
                          {lead.ownerLocation !== NOT_ASKED && ` · Origin: ${lead.ownerLocation}`}
                        </p>
                        <p className="text-xs text-[#52564F]">
                          Source: {lead.sourcePage} · Captured{" "}
                          {formatIndiaDate(lead.createdAt, DATE_TIME)} · Assigned:{" "}
                          <span className="font-medium text-[#262924]">
                            {lead.assignedCoordinator}
                          </span>
                        </p>

                        {Object.keys(lead.metadata).length > 0 && (
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            {Object.entries(lead.metadata).map(([k, v]) => (
                              <span
                                key={k}
                                className="break-all rounded-[6px] border border-[#EAE6DD] bg-[#F5F3EE] px-2 py-0.5 text-xs text-[#52564F]"
                              >
                                {k}:{" "}
                                {typeof v === "object" && v !== null
                                  ? Array.isArray(v)
                                    ? `${v.length} matched`
                                    : JSON.stringify(v)
                                  : String(v ?? "")}
                              </span>
                            ))}
                          </div>
                        )}

                        {lead.notes && (
                          <p className="mt-2 wrap-anywhere rounded-[6px] bg-[#F5F3EE] px-3 py-2 text-xs text-[#1E211D]">
                            Note: {lead.notes}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-col gap-2 lg:min-w-[300px]">
                        <select
                          aria-label={`Pipeline stage for ${lead.referenceId}`}
                          value={draft.stage}
                          onChange={(e) =>
                            setDrafts((prev) => ({
                              ...prev,
                              [lead.id]: {
                                ...draft,
                                stage: e.target.value as LeadStage,
                              },
                            }))
                          }
                          className="min-h-[38px] rounded-[8px] border border-[#D8D3C7] bg-[#FFFFFF] px-3 text-sm"
                        >
                          {LEAD_STAGES.map((st) => (
                            <option key={st} value={st}>
                              {LEAD_STAGE_LABELS[st]}
                            </option>
                          ))}
                        </select>

                        <input
                          type="text"
                          aria-label={`Assigned coordinator for ${lead.referenceId}`}
                          value={draft.assignedCoordinator}
                          onChange={(e) =>
                            setDrafts((prev) => ({
                              ...prev,
                              [lead.id]: {
                                ...draft,
                                assignedCoordinator: e.target.value,
                              },
                            }))
                          }
                          placeholder="Assigned coordinator"
                          className="min-h-[38px] rounded-[8px] border border-[#D8D3C7] px-3 text-sm"
                        />

                        <input
                          type="text"
                          aria-label={`CRM note for ${lead.referenceId}`}
                          value={draft.staffNotes}
                          onChange={(e) =>
                            setDrafts((prev) => ({
                              ...prev,
                              [lead.id]: {
                                ...draft,
                                staffNotes: e.target.value,
                              },
                            }))
                          }
                          placeholder="Internal coordination note..."
                          className="min-h-[38px] rounded-[8px] border border-[#D8D3C7] px-3 text-sm"
                        />

                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={savingId === lead.id}
                            onClick={() => void saveLead(lead)}
                            className="flex-1 min-h-[38px] rounded-full bg-[#262924] px-4 text-xs font-semibold text-[#FFFFFF] hover:bg-[#3D5266] disabled:opacity-60"
                          >
                            {savingId === lead.id
                              ? "Running..."
                              : "Save & run workflow"}
                          </button>
                          <a
                            href={buildWhatsAppUrl(
                              `Hello ${lead.fullName}, writing from Ibhan Property Management regarding your ${LEAD_TYPE_LABELS[lead.leadType]} (${lead.referenceId}) for ${lead.locality}.`
                            )}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex min-h-[38px] items-center rounded-full border border-[#D8D3C7] px-3.5 text-xs font-medium text-[#262924] hover:bg-[#EAE6DD]"
                          >
                            WhatsApp
                          </a>
                        </div>
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs text-[#52564F]">
                        Automated tasks: {pendingLeadTasks} pending of{" "}
                        {lead.tasks.length} · Activities: {lead.activities.length}
                      </p>
                      <button
                        type="button"
                        data-testid={`toggle-workflow-${lead.referenceId}`}
                        onClick={() =>
                          setExpandedLeadIds((prev) => ({
                            ...prev,
                            [lead.id]: !expanded,
                          }))
                        }
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#3D5266] hover:underline"
                      >
                        <span>
                          {expanded
                            ? "Hide tasks & timeline"
                            : "View automated tasks & timeline"}
                        </span>
                        {expanded ? (
                          <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                      </button>
                    </div>

                    {expanded && (
                      <div className="mt-4 grid gap-6 border-t border-[#EAE6DD] pt-4 lg:grid-cols-2">
                        <div>
                          <p className="type-eyebrow text-[#5B7186]">
                            Automated Follow-Up Tasks
                          </p>
                          <ul className="mt-2.5 space-y-2">
                            {lead.tasks.map((task) => (
                              <li
                                key={task.id}
                                data-testid={`lead-task-${task.id}`}
                                className="flex items-start justify-between gap-3 rounded-[8px] border border-[#EAE6DD] bg-[#F5F3EE]/60 p-3 text-xs"
                              >
                                <div>
                                  <p
                                    className={`font-medium ${
                                      task.status === "completed"
                                        ? "line-through text-[#52564F]"
                                        : "text-[#262924]"
                                    }`}
                                  >
                                    {task.title}
                                  </p>
                                  <p className="mt-0.5 text-[#52564F]">
                                    Due {formatIndiaDate(task.dueAt, DATE_TIME)} · {task.status}
                                  </p>
                                </div>
                                {task.status === "pending" ? (
                                  <button
                                    type="button"
                                    disabled={updatingTaskId === task.id}
                                    onClick={() =>
                                      void toggleTaskStatus(task.id, "completed")
                                    }
                                    className="shrink-0 rounded-full bg-[#3D5266] px-3 py-1 text-[11px] font-semibold text-[#FFFFFF] hover:bg-[#262924]"
                                  >
                                    Mark done
                                  </button>
                                ) : (
                                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2F6248]">
                                    <CheckCircle2
                                      className="h-3.5 w-3.5"
                                      aria-hidden="true"
                                    />
                                    Done
                                  </span>
                                )}
                              </li>
                            ))}
                          </ul>
                        </div>

                        <div>
                          <p className="type-eyebrow text-[#5B7186]">
                            Workflow Activity Timeline
                          </p>
                          <ul className="mt-2.5 space-y-2">
                            {lead.activities.map((act) => (
                              <li
                                key={act.id}
                                className="flex items-start gap-2 rounded-[8px] border border-[#EAE6DD] bg-[#FFFFFF] p-2.5 text-xs"
                              >
                                <Clock
                                  className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#5B7186]"
                                  aria-hidden="true"
                                />
                                <div>
                                  <p className="font-medium text-[#262924]">
                                    {act.summary}
                                  </p>
                                  <p className="text-[11px] text-[#52564F]">
                                    {act.actor} · {formatIndiaDate(act.createdAt, DATE_TIME)}
                                  </p>
                                </div>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    )}
                  </article>
                );
              })
            )}
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-[#D8D3C7] pt-4 text-sm">
              <p className="text-[#5C635A]">
                Showing {(safePage - 1) * PAGE_SIZE + 1} to{" "}
                {Math.min(safePage * PAGE_SIZE, filteredLeads.length)} of{" "}
                {filteredLeads.length} leads
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="rounded-[8px] border border-[#D8D3C7] bg-[#FFFFFF] px-3 py-1.5 text-xs font-semibold text-[#262924] disabled:opacity-40"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="rounded-[8px] border border-[#D8D3C7] bg-[#FFFFFF] px-3 py-1.5 text-xs font-semibold text-[#262924] disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </>
      ) : (
        /* Follow-Up Task Queue */
        <div data-testid="crm-tasks-queue" className="space-y-3">
          {tasks.length === 0 ? (
            <div className="rounded-[12px] border border-[#D8D3C7] bg-[#FFFFFF] p-8 text-sm text-[#52564F]">
              No automated follow-up tasks scheduled yet.
            </div>
          ) : (
            tasks.map((task) => (
              <div
                key={task.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-[12px] border border-[#D8D3C7] bg-[#FFFFFF] p-5"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="type-figure font-semibold text-[#3D5266]">
                      {task.leadReferenceId}
                    </span>
                    <span className="text-[#52564F]">
                      {task.leadFullName} · {task.leadLocality}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 font-semibold ${
                        task.status === "pending"
                          ? "bg-[#FAF2EA] text-[#7A4B0E]"
                          : "bg-[#ECF2EE] text-[#2F6248]"
                      }`}
                    >
                      {task.status}
                    </span>
                  </div>
                  <p className="mt-1 text-sm font-semibold text-[#262924]">
                    {task.title}
                  </p>
                  <p className="mt-0.5 text-xs text-[#52564F]">
                    Assigned: {task.assignedTo} · Due: {formatIndiaDate(task.dueAt, DATE_TIME)}
                  </p>
                </div>

                {task.status === "pending" && (
                  <button
                    type="button"
                    disabled={updatingTaskId === task.id}
                    onClick={() => void toggleTaskStatus(task.id, "completed")}
                    className="min-h-[38px] rounded-full bg-[#262924] px-4 text-xs font-semibold text-[#FFFFFF] hover:bg-[#3D5266]"
                  >
                    Mark done
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
