"use client";

import { useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import {
  GOOGLE_ADS_ID,
  flushPendingEvents,
  getAnalyticsDataFromElement,
  getHubGaMeasurementId,
  routingFor,
  setDebugMode,
  setMapSettled,
  setRouting,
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
/** How long a tab trusts its cached map: the surfaces route's s-maxage. */
const MAP_TTL_MS = 5 * 60 * 1000;

function measurementId(): string | undefined {
  return measurementIdFor(deployEnv(), {
    production: getHubGaMeasurementId(),
    dev: process.env.NEXT_PUBLIC_GA_DEV_MEASUREMENT_ID,
  });
}

let tagStarted = false;
let labelled: string | null = null;

/**
 * Label the tab's traffic and set DebugView to match. Run when the tag starts
 * and again on each page view, so a `?as=` switch made by client-side
 * navigation relabels the rest of the visit; a no-op when the class hasn't
 * changed.
 */
function applyTrafficLabel() {
  const traffic = currentTrafficType();
  if (traffic === labelled) return;
  labelled = traffic;
  setDebugMode(traffic !== "visitor");
  window.gtag!("set", { traffic_type: traffic });
}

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
  window.gtag("js", new Date());
  applyTrafficLabel();
  window.gtag("config", id, { send_page_view: false });
  // Ads only hears from the production deploy; previews and localhost stay out of it.
  if (deployEnv() === "production") window.gtag("config", GOOGLE_ADS_ID);
  // Every event names its destinations from here on (property-per-experiment D2).
  setRouting(routingFor(deployEnv(), id));
  // Events the page sent before this ran, labelled now that `set` has. In
  // production they wait for the surface map, which routes them to their
  // experiment's own property.
  flushPendingEvents();
}

/**
 * This tab's cached map, if it is younger than the route's own cache
 * (s-maxage=300). An older copy is refetched, so a tab picks up an experiment's
 * new mirror property within minutes instead of never.
 */
function readCachedMap(): Surface[] | null {
  try {
    const raw = window.sessionStorage.getItem(SURFACES_KEY);
    if (!raw) return null;
    const cached = JSON.parse(raw) as { at?: unknown; surfaces?: unknown };
    if (typeof cached?.at !== "number" || !Array.isArray(cached.surfaces)) return null;
    if (Date.now() - cached.at > MAP_TTL_MS) return null;
    return cached.surfaces as Surface[];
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
        window.sessionStorage.setItem(SURFACES_KEY, JSON.stringify({ at: Date.now(), surfaces: body.surfaces }));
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
