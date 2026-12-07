"use client";

import { useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import {
  flushPendingEvents,
  getAnalyticsDataFromElement,
  getHubGaMeasurementId,
  setMapSettled,
  trackEvent,
  trackPageView,
} from "@/lib/analytics/ga";
import { applyTrafficLabel, loadSurfaceMap, startTag } from "@/lib/analytics/start";
import { deployEnv, measurementIdFor } from "@/lib/analytics/traffic";

function measurementId(): string | undefined {
  return measurementIdFor(deployEnv(), {
    production: getHubGaMeasurementId(),
    dev: process.env.NEXT_PUBLIC_GA_DEV_MEASUREMENT_ID,
  });
}

function handleDocumentClick(event: MouseEvent) {
  const target = event.target;
  if (!(target instanceof Element)) {
    return;
  }

  const trackedElement = target.closest("[data-analytics-event]");
  if (!(trackedElement instanceof HTMLElement)) {
    return;
  }

  const analyticsData = getAnalyticsDataFromElement(trackedElement);
  if (!analyticsData.eventName) {
    return;
  }

  trackEvent(analyticsData.eventName, analyticsData.params);
}

export default function AnalyticsTracker() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const id = measurementId();

  useEffect(() => {
    if (id) startTag(id);
  }, [id]);

  useEffect(() => {
    if (!id) return;
    const query = searchParams.toString();
    const pagePath = query ? `${pathname}?${query}` : pathname;
    applyTrafficLabel();
    loadSurfaceMap().then(() => {
      setMapSettled();
      flushPendingEvents();
      trackPageView(pagePath);
    });
  }, [id, pathname, searchParams]);

  useEffect(() => {
    if (!id) return;
    document.addEventListener("click", handleDocumentClick);
    return () => {
      document.removeEventListener("click", handleDocumentClick);
    };
  }, [id]);

  return null;
}
