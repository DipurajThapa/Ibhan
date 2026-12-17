import { requireAdminMutationApi } from "@/lib/auth/session";
import {
  processPendingJobs,
  runRentalLifecycleAutomations,
  scheduleAppointmentReminders,
} from "@/lib/automation/jobRunner";
import { processCrmSyncOutbox } from "@/lib/integrations/crmOutbox";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  const auth = await requireAdminMutationApi(request);
  if (auth.errorResponse) return auth.errorResponse;

  const aptStats = scheduleAppointmentReminders();
  const rentalStats = runRentalLifecycleAutomations();
  const queueStats = await processPendingJobs(25);
  const crmOutbox = await processCrmSyncOutbox(25);
  return NextResponse.json({
    ok: true,
    ...aptStats,
    ...rentalStats,
    ...queueStats,
    crmOutbox,
  });
}
