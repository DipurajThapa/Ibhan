import { funnelAnalyticsRepo } from "@/lib/analytics/funnelAnalytics";
import { requireAdminApi } from "@/lib/auth/session";
import { crmRepository } from "@/lib/repositories/crmRepository";
import { listRecentSecurityEvents } from "@/lib/security/auditLog";
import { listRecentWebhookDeliveries } from "@/lib/submissions/webhook";
import { NextResponse } from "next/server";

export async function GET() {
  const auth = await requireAdminApi();
  if (auth.errorResponse) return auth.errorResponse;

  const stats = crmRepository.getOverviewStats();
  const analytics = funnelAnalyticsRepo.getSummary();
  const securityEvents = listRecentSecurityEvents(20);
  const webhookDeliveries = listRecentWebhookDeliveries(20);
  return NextResponse.json({ stats, analytics, securityEvents, webhookDeliveries });
}
