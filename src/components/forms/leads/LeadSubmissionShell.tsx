"use client";

import type { LeadCreateInput, LeadWorkflowResult } from "@/lib/crm/types";
import { ArrowRight, CheckCircle2, ShieldCheck } from "lucide-react";

export async function submitLeadPayload(
  payload: LeadCreateInput & { website?: string }
): Promise<LeadWorkflowResult> {
  const response = await fetch("/api/leads", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  const data = (await response.json()) as LeadWorkflowResult & {
    ok?: boolean;
    error?: string;
  };
  if (!response.ok || !data.ok) {
    throw new Error(data.error || "Unable to submit your request right now.");
  }
  return data;
}

interface LeadWorkflowReceiptProps {
  result: LeadWorkflowResult;
  recipientName: string;
  onReset: () => void;
  testId?: string;
}

export function LeadWorkflowReceipt({
  result,
  recipientName,
  onReset,
  testId = "lead-workflow-receipt",
}: LeadWorkflowReceiptProps) {
  const priorityBadgeClass =
    result.priority === "high"
      ? "bg-[#FAF2EA] text-[#7A4B0E] border-[#C9822B]/50"
      : "bg-[#EEF1F4] text-[#3D5266] border-[#5B7186]/35";

  return (
    <div
      data-testid={testId}
      className="rounded-[12px] border border-[#D8D3C7] bg-[#F5F3EE] p-6 sm:p-7"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-[#2F6248]">
          <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span className="text-base font-semibold text-[#262924]">
            Request logged &amp; routed for {recipientName}
          </span>
        </div>
        <span
          className={`inline-flex min-h-[26px] items-center rounded-full border px-3 py-0.5 text-xs font-semibold uppercase tracking-wide ${priorityBadgeClass}`}
        >
          {result.priority} priority
        </span>
      </div>

      <div className="mt-4 grid gap-3 border-y border-[#D8D3C7] py-4 text-sm sm:grid-cols-3">
        <div>
          <p className="text-xs font-medium text-[#52564F]">CRM Reference</p>
          <p className="type-figure mt-0.5 font-semibold text-[#262924]">
            {result.referenceId}
          </p>
        </div>
        <div>
          <p className="text-xs font-medium text-[#52564F]">Assigned Desk</p>
          <p className="mt-0.5 font-semibold text-[#262924]">
            {result.assignedCoordinator}
          </p>
        </div>
        <div>
          <p className="text-xs font-medium text-[#52564F]">Response Window</p>
          <p className="mt-0.5 font-semibold text-[#262924]">
            {result.slaSummary}
          </p>
        </div>
      </div>

      <div className="mt-4 flex items-start gap-2.5 text-sm text-[#1E211D]">
        <ShieldCheck
          className="mt-0.5 h-4 w-4 shrink-0 text-[#3D5266]"
          aria-hidden="true"
        />
        <p>
          <span className="font-semibold">Recommended plan:</span>{" "}
          {result.recommendedPlan}. ({result.automatedTasksCount} coordinator
          follow-up steps scheduled.)
        </p>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <a
          href={result.whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#262924] px-5 text-sm font-semibold text-[#FFFFFF] hover:bg-[#3D5266]"
        >
          <span>Continue on WhatsApp</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </a>
        <button
          type="button"
          onClick={onReset}
          className="inline-flex min-h-[44px] items-center rounded-full border border-[#767D73] bg-[#FFFFFF] px-4 text-sm font-medium text-[#262924] hover:bg-[#EAE6DD]"
        >
          Submit another enquiry
        </button>
      </div>
    </div>
  );
}
