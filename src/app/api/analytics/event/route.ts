import { funnelAnalyticsRepo } from "@/lib/analytics/funnelAnalytics";
import { checkRateLimit } from "@/lib/api/rateLimit";
import { readJson } from "@/lib/api/readJson";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  const rate = checkRateLimit(request, "analytics", 120);
  if (!rate.allowed) {
    return NextResponse.json({ ok: false }, { status: 429 });
  }

  try {
    const body = (await readJson(request, 8 * 1024)) as Record<string, unknown>;
    const saved = funnelAnalyticsRepo.record({
      eventName: String(body.eventName || ""),
      pagePath: String(body.pagePath || "/"),
      entitySlug: String(body.entitySlug || ""),
      utmSource: String(body.utmSource || ""),
      utmMedium: String(body.utmMedium || ""),
      utmCampaign: String(body.utmCampaign || ""),
      utmContent: String(body.utmContent || ""),
      clickId: String(body.clickId || ""),
    });
    return NextResponse.json({ ok: saved }, { status: saved ? 202 : 400 });
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
}
