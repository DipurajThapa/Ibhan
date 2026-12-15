import { requireAdminApi } from "@/lib/auth/session";
import { crmWorkflowRepo } from "@/lib/crm/workflowEngine";
import { NextResponse } from "next/server";

export async function GET(request: Request) {
  const auth = await requireAdminApi();
  if (auth.errorResponse) return auth.errorResponse;

  const { searchParams } = new URL(request.url);
  const status = searchParams.get("status") || undefined;
  const tasks = crmWorkflowRepo.listTasks(status);
  return NextResponse.json({ tasks });
}
