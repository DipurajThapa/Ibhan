import { requireAdminMutationApi } from "@/lib/auth/session";
import { onboardingRepository } from "@/lib/repositories/onboardingRepository";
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
    return NextResponse.json({ ok: false, error: "Invalid task ID." }, { status: 400 });
  }

  const updated = onboardingRepository.completeTask(taskId, auth.user.email);
  if (!updated) {
    return NextResponse.json({ ok: false, error: "Onboarding task not found." }, { status: 404 });
  }
  return NextResponse.json({ ok: true, ...updated });
}
