"use client";

import { useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import {
  GOOGLE_ADS_ID,
  flushPendingEvents,
  getAnalyticsDataFromElement,
  getHubGaMeasurementId,
  setDebugMode,
  setSurfaceMap,
  trackEvent,
  trackPageView,
  type Surface,
} from "@/lib/analytics/ga";
import { currentTrafficType, deployEnv, measurementIdFor } from "@/lib/analytics/traffic";

/** sessionStorage key for this tab's copy of the surface map. */
const SURFACES_KEY = "bhd_surfaces";
/** How long the first page view waits for the map (design D8). */
const MAP_WAIT_MS = 1500;

function measurementId(): string | undefined {
  return measurementIdFor(deployEnv(), {
    production: getHubGaMeasurementId(),
    dev: process.env.NEXT_PUBLIC_GA_DEV_MEASUREMENT_ID,
  });
}

let tagStarted = false;

/**
 * Label the visit, then configure. `set` runs before any `config`, so page
 * views and Analytics' automatic events (scrolls, clicks) carry the label too
 * (design D2). Internal and dev traffic also send `debug_mode` with each of
 * the hub's events, which puts them in DebugView live: that is the
 * connectivity check (D6). Analytics ignores it given to `set`. GA4 treats any
 * `debug_mode` value as on, so a visitor's events carry none at all.
 */
function startTag(id: string) {
  if (tagStarted) return;
  tagStarted = true;
  window.dataLayer = window.dataLayer || [];
  window.gtag =
    window.gtag ||
    function gtag() {
      // gtag.js reads the Arguments object itself, not an array copy.
      // eslint-disable-next-line prefer-rest-params
      window.dataLayer!.push(arguments);
    };
  const traffic = currentTrafficType();
  setDebugMode(traffic !== "visitor");
  window.gtag("js", new Date());
  window.gtag("set", { traffic_type: traffic });
  window.gtag("config", id, { send_page_view: false });
  // Ads only hears from the production deploy; previews and localhost stay out of it.
  if (deployEnv() === "production") window.gtag("config", GOOGLE_ADS_ID);
  // Events the page sent before this ran, labelled now that `set` has.
  flushPendingEvents();
}

function readCachedMap(): Surface[] | null {
  try {
    const raw = window.sessionStorage.getItem(SURFACES_KEY);
    return raw ? (JSON.parse(raw) as Surface[]) : null;
  } catch {
    return null;
  }
}

let mapReady: Promise<void> | null = null;

/** Fetch the surface map once per tab, and wait for it at most MAP_WAIT_MS. */
function loadSurfaceMap(): Promise<void> {
  if (mapReady) return mapReady;
  const cached = readCachedMap();
  if (cached) {
    setSurfaceMap(cached);
    mapReady = Promise.resolve();
    return mapReady;
  }
  const fetched = fetch("/api/analytics/surfaces")
    .then((response) => (response.ok ? response.json() : null))
    .then((body: { surfaces?: Surface[] } | null) => {
      if (!Array.isArray(body?.surfaces)) return;
      setSurfaceMap(body.surfaces);
      try {
        window.sessionStorage.setItem(SURFACES_KEY, JSON.stringify(body.surfaces));
      } catch {
        // Storage blocked: the next tab fetches again.
      }
    })
    .catch(() => {
      // No map: page views go out untagged and count as "unmapped".
    });
  mapReady = Promise.race([fetched, new Promise<void>((resolve) => setTimeout(resolve, MAP_WAIT_MS))]);
  return mapReady;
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
    loadSurfaceMap().then(() => trackPageView(pagePath));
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
