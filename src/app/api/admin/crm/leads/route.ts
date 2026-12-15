import { requireAdminApi } from "@/lib/auth/session";
import { LEAD_TYPE_LABELS } from "@/lib/crm/types";
import { crmWorkflowRepo } from "@/lib/crm/workflowEngine";
import { NextResponse } from "next/server";

function csvCell(value: string): string {
  return `"${value.replace(/"/g, '""')}"`;
}

export async function GET(request: Request) {
  const auth = await requireAdminApi();
  if (auth.errorResponse) return auth.errorResponse;

  const { searchParams } = new URL(request.url);
  const stage = searchParams.get("stage") || undefined;
  const priority = searchParams.get("priority") || undefined;
  const leadType = searchParams.get("type") || undefined;
  const query = searchParams.get("q") || undefined;

  const leads = crmWorkflowRepo.listLeads({ stage, priority, leadType, query });
  const summary = crmWorkflowRepo.getPipelineSummary();

  if (searchParams.get("format") === "csv") {
    const header = [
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
    ];
    const rows = [
      header.map(csvCell).join(","),
      ...leads.map((l) =>
        [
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
        ]
          .map((cell) => csvCell(String(cell || "")))
          .join(",")
      ),
    ];

    return new NextResponse(rows.join("\r\n"), {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="ibhan-crm-leads.csv"',
      },
    });
  }

  return NextResponse.json({ leads, summary });
}
