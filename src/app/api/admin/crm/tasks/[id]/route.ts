import { readJson } from "@/lib/api/readJson";
import { requireAdminMutationApi } from "@/lib/auth/session";
import { TASK_STATUSES, type TaskStatus } from "@/lib/crm/types";
import { crmWorkflowRepo } from "@/lib/crm/workflowEngine";
import { NextResponse } from "next/server";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminMutationApi(request);
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  const taskId = Number(id);
  if (!Number.isInteger(taskId) || taskId <= 0) {
    return NextResponse.json({ error: "Invalid task id." }, { status: 400 });
  }

  const body = (await readJson(request)) as Record<string, unknown>;
  const status = String(body.status || "").trim() as TaskStatus;
  if (!TASK_STATUSES.includes(status)) {
    return NextResponse.json({ error: "Invalid task status." }, { status: 400 });
  }

  const task = crmWorkflowRepo.updateTaskStatus(taskId, status, auth.user.email);
  if (!task) {
    return NextResponse.json({ error: "Task not found." }, { status: 404 });
  }
  return NextResponse.json({ task });
}
