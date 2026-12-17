import { requireAdminApi, requireAdminMutationApi } from "@/lib/auth/session";
import {
  getOutboxSummary,
  processCrmSyncOutbox,
  retryOutboxItem,
} from "@/lib/integrations/crmOutbox";
import { NextResponse } from "next/server";

export async function GET() {
  const auth = await requireAdminApi();
  if (auth.errorResponse) return auth.errorResponse;
  return NextResponse.json({ ok: true, outbox: getOutboxSummary(30) });
}

export async function POST(request: Request) {
  const auth = await requireAdminMutationApi(request);
  if (auth.errorResponse) return auth.errorResponse;

  const body = (await request.json().catch(() => ({}))) as {
    action?: string;
    id?: number;
  };

  if (body.action === "retry" && Number.isInteger(body.id)) {
    const res = retryOutboxItem(Number(body.id));
    if (!res.ok) {
      return NextResponse.json({ ok: false, error: res.error }, { status: 404 });
    }
    const processed = await processCrmSyncOutbox(10);
    return NextResponse.json({ ok: true, processed, outbox: getOutboxSummary(30) });
  }

  const processed = await processCrmSyncOutbox(25);
  return NextResponse.json({ ok: true, processed, outbox: getOutboxSummary(30) });
}
