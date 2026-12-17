import { readJson } from "@/lib/api/readJson";
import { requireAdminMutationApi } from "@/lib/auth/session";
import { LEAD_STAGES, type LeadStage } from "@/lib/crm/types";
import { crmWorkflowRepo } from "@/lib/crm/workflowEngine";
import { getDb } from "@/lib/db/client";
import { NextResponse } from "next/server";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminMutationApi(request);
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

  // Enforce conversion gate: a lead cannot be manually moved to 'won' without verified
  // commercial closure (signed agreement + verified payment, or completed onboarding/tenancy).
  if (stageRaw === "won") {
    const db = getDb();
    const row = db
      .prepare("SELECT stage, converted_property_id FROM crm_leads WHERE id = ? LIMIT 1")
      .get(leadId) as { stage?: string; converted_property_id?: number | null } | undefined;
    if (!row) {
      return NextResponse.json({ error: "Lead not found." }, { status: 404 });
    }
    if (row.stage !== "won" && !row.converted_property_id) {
      const hasSignedAndPaid = db
        .prepare(
          `SELECT 1
           FROM agreements a
           JOIN payments p ON p.lead_id = a.lead_id
           WHERE a.lead_id = ? AND a.status = 'signed' AND p.status = 'verified'
           LIMIT 1`
        )
        .get(leadId);
      if (!hasSignedAndPaid) {
        return NextResponse.json(
          {
            error:
              "Cannot set stage to Won directly. Complete Owner Onboarding or Rental Closure (signed agreement + verified payment) first.",
          },
          { status: 400 }
        );
      }
    }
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
