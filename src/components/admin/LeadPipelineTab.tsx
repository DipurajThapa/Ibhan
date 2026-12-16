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
  Search,
} from "lucide-react";
import { useMemo, useState } from "react";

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
  const [stageFilter, setStageFilter] = useState<string>("all");
  const [priorityFilter, setPriorityFilter] = useState<string>("all");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [query, setQuery] = useState("");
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
  }, [leads, stageFilter, priorityFilter, typeFilter, query]);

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

        <a
          href="/api/admin/crm/leads?format=csv"
          download
          className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-[#D8D3C7] bg-[#FFFFFF] px-4 text-sm font-semibold text-[#262924] hover:bg-[#EAE6DD]"
        >
          <Download className="h-4 w-4" aria-hidden="true" />
          <span>Export Leads CSV</span>
        </a>
      </div>

      {subView === "pipeline" ? (
        <>
          {/* Filters */}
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
              filteredLeads.map((lead) => {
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
                                {k}: {v}
                              </span>
                            ))}
                          </div>
                        )}

                        {lead.notes && (
                          <p className="mt-2 wrap-anywhere rounded-[6px] bg-[#F5F3EE] px-3 py-2 text-xs text-[#1E211D]">
                            Owner note: {lead.notes}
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
