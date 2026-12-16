"use client";

import { focusOnMount } from "../focusOnMount";
import type { LeadCreateInput, LeadWorkflowResult } from "@/lib/crm/types";
import { ArrowRight, CheckCircle2 } from "lucide-react";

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
  return (
    <div
      data-testid={testId}
      className="rounded-[12px] border border-[#DDD9D0] bg-[#F5F3EE] p-6 sm:p-7"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-[#2F6248]">
          <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
          <p
            ref={focusOnMount}
            tabIndex={-1}
            className="text-base font-semibold text-[#262924] outline-none"
          >
            Thank you, {recipientName}. We have your request.
          </p>
        </div>
      </div>

      <div className="mt-4 grid gap-3 border-y border-[#DDD9D0] py-4 text-sm sm:grid-cols-3">
        <div>
          <p className="text-xs font-medium text-[#5C635A]">Your reference</p>
          <p className="type-figure mt-0.5 font-semibold text-[#262924]">
            {result.referenceId}
          </p>
        </div>
        <div>
          <p className="text-xs font-medium text-[#5C635A]">Your request is with</p>
          <p className="mt-0.5 font-semibold text-[#262924]">
            {result.assignedCoordinator}
          </p>
        </div>
        <div>
          <p className="text-xs font-medium text-[#5C635A]">When</p>
          <p className="mt-0.5 font-semibold text-[#262924]">
            {result.slaSummary}
          </p>
        </div>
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
          Send another request
        </button>
      </div>
    </div>
  );
}
