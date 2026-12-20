import { readJson } from "@/lib/api/readJson";
import { requireAdminMutationApi } from "@/lib/auth/session";
import { ownerProspectsRepository } from "@/lib/repositories/ownerProspectsRepository";
import { NextResponse } from "next/server";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireAdminMutationApi(request);
  if (auth.errorResponse) return auth.errorResponse;
  const id = Number((await context.params).id);
  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json({ ok: false, error: "Invalid prospect ID." }, { status: 400 });
  }
  const body = (await readJson(request)) as Record<string, unknown>;
  const result = ownerProspectsRepository.addTouch(
    id,
    {
      channel: String(body.channel || ""),
      outcome: String(body.outcome || ""),
      notes: body.notes ? String(body.notes) : undefined,
      nextTouchAt: body.nextTouchAt ? String(body.nextTouchAt) : undefined,
    },
    auth.user.email
  );
  if (!result.ok) return NextResponse.json({ ok: false, error: result.error }, { status: result.status });
  return NextResponse.json({ ok: true, touch: result.touch, prospect: result.prospect }, { status: 201 });
}
