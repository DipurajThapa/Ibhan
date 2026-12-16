"use client";

import { readUtmAttribution } from "@/lib/analytics/trackEvent";
import { useEffect } from "react";

/**
 * Captures and persists first-touch and latest-touch UTM parameters + journey_id
 * in sessionStorage as soon as a visitor arrives on any page.
 */
export function AttributionTracker() {
  useEffect(() => {
    readUtmAttribution();
  }, []);

  return null;
}
