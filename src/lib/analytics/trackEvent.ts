"use client";

import { isPublicAnalyticsPath } from "./publicPath";

export type FunnelEventName =
  | "page_view"
  | "cta_click"
  | "form_start"
  | "form_submit"
  | "form_abandon"
  | "booking_completed"
  | "newsletter_subscribe"
  | "listing_view";

const ATTRIBUTION_KEY = "ibhan_campaign_attribution_v1";
const UTM_KEYS = [
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_content",
  "utm_term",
  "gclid",
  "fbclid",
] as const;

function getOrCreateJourneyId(existing?: string): string {
  if (existing && existing.startsWith("jrn-")) return existing;
  const rand = Math.random().toString(36).slice(2, 10);
  return `jrn-${Date.now().toString(36)}-${rand}`;
}

export function readUtmAttribution(): Record<string, string> {
  if (typeof window === "undefined") return {};

  let stored: Record<string, string> = {};
  try {
    const raw = window.sessionStorage.getItem(ATTRIBUTION_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Record<string, string>;
      if (parsed && typeof parsed === "object") stored = parsed;
    }
  } catch {
    stored = {};
  }

  const params = new URLSearchParams(window.location.search);
  const current: Record<string, string> = {};
  for (const key of UTM_KEYS) {
    const val = params.get(key)?.trim();
    if (val) current[key] = val.slice(0, 80);
  }

  const merged: Record<string, string> = {
    ...stored,
    ...current,
    journey_id: getOrCreateJourneyId(stored.journey_id),
  };

  if (!merged.first_utm_source && merged.utm_source) {
    merged.first_utm_source = merged.utm_source;
  }
  if (!merged.first_utm_campaign && merged.utm_campaign) {
    merged.first_utm_campaign = merged.utm_campaign;
  }

  try {
    window.sessionStorage.setItem(ATTRIBUTION_KEY, JSON.stringify(merged));
  } catch {
    // Ignore private-mode storage limits
  }

  return merged;
}

/** Fires a lightweight first-party funnel event without blocking UI. */
export function trackFunnelEvent(
  eventName: FunnelEventName,
  entitySlug = ""
): void {
  if (typeof window === "undefined" || !isPublicAnalyticsPath(window.location.pathname)) return;
  const utm = readUtmAttribution();
  const payload = JSON.stringify({
    eventName,
    pagePath: window.location.pathname,
    entitySlug,
    utmSource: utm.utm_source || utm.first_utm_source || "",
    utmMedium: utm.utm_medium || "",
    utmCampaign: utm.utm_campaign || utm.first_utm_campaign || "",
    utmContent: utm.utm_content || "",
  });

  try {
    if (navigator.sendBeacon) {
      navigator.sendBeacon(
        "/api/analytics/event",
        new Blob([payload], { type: "application/json" })
      );
      return;
    }
    void fetch("/api/analytics/event", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: payload,
      keepalive: true,
    });
  } catch {
    // Analytics must never interrupt user actions.
  }
}
