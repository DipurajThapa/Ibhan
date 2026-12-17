import {
  processPendingJobs,
  runRentalLifecycleAutomations,
  scheduleAppointmentReminders,
} from "@/lib/automation/jobRunner";
import { requireAdminMutationApi } from "@/lib/auth/session";
import { processCrmSyncOutbox } from "@/lib/integrations/crmOutbox";
import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";

function hasValidCronSecret(request: Request): boolean {
  const expected = process.env.CRON_SECRET?.trim();
  if (!expected) return false;
  const authHeader = request.headers.get("authorization") || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  if (!token || token.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(token), Buffer.from(expected));
}

export async function POST(request: Request) {
  if (!hasValidCronSecret(request)) {
    const auth = await requireAdminMutationApi(request);
    if (auth.errorResponse) return auth.errorResponse;
  }

  const scheduled = scheduleAppointmentReminders();
  const lifecycle = runRentalLifecycleAutomations();
  const dispatched = await processPendingJobs(30);
  const crmOutbox = await processCrmSyncOutbox(25);

  return NextResponse.json({
    ok: true,
    ...scheduled,
    ...lifecycle,
    ...dispatched,
    crmOutbox,
  });
}
