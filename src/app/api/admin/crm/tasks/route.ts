import { requireAdminApi } from "@/lib/auth/session";
import { crmWorkflowRepo } from "@/lib/crm/workflowEngine";
import { NextResponse } from "next/server";

export async function GET() {
  const auth = await requireAdminApi();
  if (auth.errorResponse) return auth.errorResponse;

  const tasks = crmWorkflowRepo.listTasks();
  return NextResponse.json({ tasks });
}
