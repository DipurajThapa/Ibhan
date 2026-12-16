"use client";

import { readUtmAttribution, trackFunnelEvent } from "@/lib/analytics/trackEvent";
import { usePathname } from "next/navigation";
import { useEffect } from "react";

/**
 * Captures and persists first-touch and latest-touch UTM parameters, click IDs
 * (gclid/fbclid), and journey_id in sessionStorage on arrival, and records a
 * zero-PII first-party page_view per public route transition.
 */
export function AttributionTracker() {
  const pathname = usePathname();

  useEffect(() => {
    readUtmAttribution();
    if (pathname && !pathname.startsWith("/admin") && !pathname.startsWith("/agent")) {
      trackFunnelEvent("page_view", pathname);
    }
  }, [pathname]);

  return null;
}
