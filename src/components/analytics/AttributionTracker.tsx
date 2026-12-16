"use client";

import { isPublicAnalyticsPath } from "@/lib/analytics/publicPath";
import { trackFunnelEvent } from "@/lib/analytics/trackEvent";
import { usePathname } from "next/navigation";
import { useEffect } from "react";

/**
 * Captures and persists first-touch and latest-touch UTM parameters, click IDs
 * (gclid/fbclid), and journey_id in sessionStorage on arrival, and records a
 * first-party page_view per public route transition.
 */
export function AttributionTracker() {
  const pathname = usePathname();

  useEffect(() => {
    if (pathname && isPublicAnalyticsPath(pathname)) {
      trackFunnelEvent("page_view");
    }
  }, [pathname]);

  return null;
}
