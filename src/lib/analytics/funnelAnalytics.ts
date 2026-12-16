import { isPublicAnalyticsPath } from "./publicPath";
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
  byCampaign: Array<{
    source: string;
    campaign: string;
    views: number;
    formStarts: number;
    submits: number;
    bookings: number;
  }>;
}

/**
 * Privacy-preserving first-party funnel analytics.
 * Records individual public events and campaign tags for aggregate reporting.
 */
export const funnelAnalyticsRepo = {
  record(input: {
    eventName: string;
    pagePath: string;
    entitySlug?: string;
    utmSource?: string;
    utmMedium?: string;
    utmCampaign?: string;
    utmContent?: string;
    clickId?: string;
  }): boolean {
    if (!ALLOWED_FUNNEL_EVENTS.has(input.eventName) || !isPublicAnalyticsPath(input.pagePath)) return false;
    const tag = (value = "") =>
      /^[a-z0-9 _.:+-]*$/i.test(value) && !/\d{10}/.test(value) ? value : "";
    const db = getDb();
    db.prepare(
      `INSERT INTO funnel_events (
        event_name, page_path, entity_slug, utm_source, utm_medium, utm_campaign,
        utm_content, click_id, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      input.eventName,
      input.pagePath.slice(0, 160),
      tag(input.entitySlug).slice(0, 100),
      tag(input.utmSource).slice(0, 80),
      tag(input.utmMedium).slice(0, 80),
      tag(input.utmCampaign).slice(0, 80),
      tag(input.utmContent).slice(0, 100),
      "",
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
         WHERE page_path NOT LIKE '/payments/%' AND page_path NOT LIKE '/agreements/%'
         GROUP BY page_path
         ORDER BY total DESC
         LIMIT 6`
      )
      .all()
      .map((r) => ({ page: String(r.page), count: Number(r.total || 0) }));

    const byCampaign = db
      .prepare(
        `SELECT
           CASE WHEN utm_source = '' THEN 'direct' ELSE utm_source END AS source,
           CASE WHEN utm_campaign = '' THEN '(untagged)' ELSE utm_campaign END AS campaign,
           SUM(CASE WHEN event_name IN ('page_view', 'listing_view') THEN 1 ELSE 0 END) AS views,
           SUM(CASE WHEN event_name = 'form_start' THEN 1 ELSE 0 END) AS form_starts,
           SUM(CASE WHEN event_name = 'form_submit' THEN 1 ELSE 0 END) AS submits,
           SUM(CASE WHEN event_name = 'booking_completed' THEN 1 ELSE 0 END) AS bookings
         FROM funnel_events
         GROUP BY source, campaign
         ORDER BY (submits + bookings) DESC, views DESC
         LIMIT 10`
      )
      .all()
      .map((r) => ({
        source: String(r.source),
        campaign: String(r.campaign),
        views: Number(r.views || 0),
        formStarts: Number(r.form_starts || 0),
        submits: Number(r.submits || 0),
        bookings: Number(r.bookings || 0),
      }));

    return { totalEvents, byEvent, topSources, topPages, byCampaign };
  },
};
