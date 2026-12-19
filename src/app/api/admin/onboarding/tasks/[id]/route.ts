import { readJson } from "@/lib/api/readJson";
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

  const body = (await readJson(request)) as { documentId?: number; note?: string };
  const result = onboardingRepository.completeTask(taskId, auth.user.email, {
    documentId: body.documentId ? Number(body.documentId) : undefined,
    note: typeof body.note === "string" ? body.note : undefined,
  });
  if (!result.ok) {
    return NextResponse.json({ ok: false, error: result.error }, { status: result.status });
  }
  return NextResponse.json(result);
}
