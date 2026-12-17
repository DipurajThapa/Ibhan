import { requireAdminApi, requireAdminMutationApi } from "@/lib/auth/session";
import {
  listWorkflowExceptions,
  resolveAndResumeException,
  type ExceptionSource,
} from "@/lib/automation/exceptionQueue";
import { NextResponse } from "next/server";

export async function GET() {
  const auth = await requireAdminApi();
  if (auth.errorResponse) return auth.errorResponse;
  return NextResponse.json({ ok: true, exceptions: listWorkflowExceptions(30) });
}

export async function POST(request: Request) {
  const auth = await requireAdminMutationApi(request);
  if (auth.errorResponse) return auth.errorResponse;

  const body = (await request.json().catch(() => null)) as {
    source?: ExceptionSource;
    sourceId?: number;
    action?: "retry" | "dismiss";
  } | null;

  if (!body?.source || !Number.isInteger(body.sourceId) || !body.action) {
    return NextResponse.json(
      { ok: false, error: "source, sourceId, and action ('retry'|'dismiss') are required." },
      { status: 400 }
    );
  }

  const res = await resolveAndResumeException({
    source: body.source,
    sourceId: Number(body.sourceId),
    action: body.action,
  });

  return NextResponse.json(
    { ok: res.ok, message: res.message, exceptions: listWorkflowExceptions(30) },
    { status: res.ok ? 200 : 400 }
  );
}
