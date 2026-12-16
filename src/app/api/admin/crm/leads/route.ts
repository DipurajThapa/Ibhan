import { csvResponse } from "@/lib/api/csv";
import { requireAdminApi } from "@/lib/auth/session";
import { LEAD_TYPE_LABELS } from "@/lib/crm/types";
import { crmWorkflowRepo } from "@/lib/crm/workflowEngine";
import { NextResponse } from "next/server";

export async function GET(request: Request) {
  const auth = await requireAdminApi();
  if (auth.errorResponse) return auth.errorResponse;

  const { searchParams } = new URL(request.url);
  const leads = crmWorkflowRepo.listLeads();
  const summary = crmWorkflowRepo.getPipelineSummary();

  if (searchParams.get("format") === "csv") {
    return csvResponse(
      [
        [
          "Reference ID",
          "Lead Type",
          "Full Name",
          "Phone",
          "Email",
          "Locality",
          "Score",
          "Priority",
          "Stage",
          "Assigned Coordinator",
          "Source Page",
          "Created At",
        ],
        ...leads.map((l) => [
          l.referenceId,
          LEAD_TYPE_LABELS[l.leadType] || l.leadType,
          l.fullName,
          l.phone,
          l.email,
          l.locality,
          String(l.leadScore),
          l.priority,
          l.stage,
          l.assignedCoordinator,
          l.sourcePage,
          l.createdAt,
        ]),
      ],
      "ibhan-crm-leads.csv"
    );
  }

  return NextResponse.json({ leads, summary });
}
