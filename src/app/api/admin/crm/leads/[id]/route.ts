import { readJson } from "@/lib/api/readJson";
import { requireAdminApi } from "@/lib/auth/session";
import { LEAD_STAGES, type LeadStage } from "@/lib/crm/types";
import { crmWorkflowRepo } from "@/lib/crm/workflowEngine";
import { NextResponse } from "next/server";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApi();
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  const leadId = Number(id);
  if (!Number.isInteger(leadId) || leadId <= 0) {
    return NextResponse.json({ error: "Invalid lead id." }, { status: 400 });
  }

  const lead = crmWorkflowRepo.getLeadDetail(leadId);
  if (!lead) {
    return NextResponse.json({ error: "Lead not found." }, { status: 404 });
  }
  return NextResponse.json({ lead });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApi();
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  const leadId = Number(id);
  if (!Number.isInteger(leadId) || leadId <= 0) {
    return NextResponse.json({ error: "Invalid lead id." }, { status: 400 });
  }

  const body = (await readJson(request)) as Record<string, unknown>;
  const stageRaw = body.stage !== undefined ? String(body.stage).trim() : undefined;
  if (stageRaw && !LEAD_STAGES.includes(stageRaw as LeadStage)) {
    return NextResponse.json({ error: "Invalid pipeline stage." }, { status: 400 });
  }

  const updated = crmWorkflowRepo.updateLeadWithAutomation(
    leadId,
    {
      stage: stageRaw as LeadStage | undefined,
      assignedCoordinator:
        body.assignedCoordinator !== undefined
          ? String(body.assignedCoordinator)
          : undefined,
      staffNotes:
        body.staffNotes !== undefined ? String(body.staffNotes) : undefined,
      nextAction:
        body.nextAction !== undefined ? String(body.nextAction) : undefined,
    },
    auth.user.email
  );

  if (!updated) {
    return NextResponse.json({ error: "Lead not found." }, { status: 404 });
  }
  return NextResponse.json({ lead: updated });
}
