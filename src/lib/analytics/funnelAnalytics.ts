import { getDb } from "@/lib/db/client";

export const ALLOWED_FUNNEL_EVENTS = new Set([
  "page_view",
  "cta_click",
  "form_start",
  "form_submit",
  "form_abandon",
  "booking_completed",
  "newsletter_subscribe",
  "listing_view",
]);

export interface FunnelAnalyticsSummary {
  totalEvents: number;
  byEvent: Record<string, number>;
  topSources: Array<{ source: string; count: number }>;
  topPages: Array<{ page: string; count: number }>;
}

/**
 * Privacy-preserving first-party funnel analytics.
 * Stores strictly aggregate event counts and UTM attribution — zero PII, zero cookies, zero IPs.
 */
export const funnelAnalyticsRepo = {
  record(input: {
    eventName: string;
    pagePath: string;
    entitySlug?: string;
    utmSource?: string;
    utmMedium?: string;
    utmCampaign?: string;
  }): boolean {
    if (!ALLOWED_FUNNEL_EVENTS.has(input.eventName)) return false;
    const db = getDb();
    db.prepare(
      `INSERT INTO funnel_events (
        event_name, page_path, entity_slug, utm_source, utm_medium, utm_campaign, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(
      input.eventName,
      input.pagePath.slice(0, 160),
      (input.entitySlug || "").slice(0, 100),
      (input.utmSource || "").slice(0, 80),
      (input.utmMedium || "").slice(0, 80),
      (input.utmCampaign || "").slice(0, 80),
      new Date().toISOString()
    );
    return true;
  },

  getSummary(): FunnelAnalyticsSummary {
    const db = getDb();
    const totalEvents = Number(
      db.prepare("SELECT COUNT(*) AS total FROM funnel_events").get()?.total || 0
    );

    const byEvent: Record<string, number> = {};
    for (const row of db
      .prepare("SELECT event_name, COUNT(*) AS total FROM funnel_events GROUP BY event_name")
      .all()) {
      byEvent[String(row.event_name)] = Number(row.total || 0);
    }

    const topSources = db
      .prepare(
        `SELECT CASE WHEN utm_source = '' THEN 'direct' ELSE utm_source END AS source, COUNT(*) AS total
         FROM funnel_events
         GROUP BY source
         ORDER BY total DESC
         LIMIT 6`
      )
      .all()
      .map((r) => ({ source: String(r.source), count: Number(r.total || 0) }));

    const topPages = db
      .prepare(
        `SELECT page_path AS page, COUNT(*) AS total
         FROM funnel_events
         GROUP BY page_path
         ORDER BY total DESC
         LIMIT 6`
      )
      .all()
      .map((r) => ({ page: String(r.page), count: Number(r.total || 0) }));

    return { totalEvents, byEvent, topSources, topPages };
  },
};
