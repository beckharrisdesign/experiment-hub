import { inject, pageview, track } from "@vercel/analytics";
import { SLUG, type DitherEvent } from "./analytics-events";
import { currentTrafficType, type TrafficType } from "./traffic";

/**
 * Google Analytics, like every other site Katy runs (instrument-level-one D2,
 * Katy 2026-12-06: "all of my web analytics should be using google").
 *
 * Every download sends `png_downloaded {mode, export_for}` to the BHD Labs
 * property, labelled with `experiment_slug` and `traffic_type` like the hub's
 * events, so the instrumentation collector counts it.
 *
 * Vercel Web Analytics runs alongside until the organic readout has read
 * Dither's Week 6 row (2026-12-24), then comes out (tasks 5.1). Until then
 * every download is also recorded there two ways: the `png_downloaded` custom
 * event (Pro only) and a page view of `/downloaded/<exportFor>-<mode>`.
 *
 * Never sends the file name, image data, or free-text choices.
 */

// The custom domain since 2026-12-01; the vercel.app host now redirects to it.
const PRODUCTION_HOSTS = ["dither.beckharrisdesign.com", "dither-halftone-generator.vercel.app"];

/** BHD Labs, the hub's production property. */
export const GA_PRODUCTION_ID = "G-120M120GDY";
/** Labs (dev): previews and localhost. */
export const GA_DEV_ID = "G-4P9SE74BPG";

export const analyticsEnabledOn = (hostname: string): boolean => PRODUCTION_HOSTS.includes(hostname);

/** The production property only on the production host (the hub's rule). */
export const measurementIdFor = (hostname: string): string =>
  analyticsEnabledOn(hostname) ? GA_PRODUCTION_ID : GA_DEV_ID;

export type DownloadChoice = {
  mode: "dither" | "halftone";
  exportFor: "screen" | "laser";
  /** Accepted so callers can pass their state, and deliberately not sent. */
  effectLabel?: string;
  material?: string | null;
  sourceName?: string;
};

export function downloadEvent(c: DownloadChoice): { name: "png_downloaded"; data: { exportFor: string; mode: string } } {
  return { name: "png_downloaded", data: { exportFor: c.exportFor, mode: c.mode } };
}

export function downloadPageview(c: DownloadChoice): { route: string; path: string } {
  return { route: "/downloaded/[kind]", path: `/downloaded/${c.exportFor}-${c.mode}` };
}

/** The Google Analytics event for a download: its two choices, the slug and the label. */
export function gaDownloadEvent(
  c: DownloadChoice,
  traffic: TrafficType,
): { name: DitherEvent; params: Record<string, string | boolean> } {
  const params: Record<string, string | boolean> = {
    mode: c.mode,
    export_for: c.exportFor,
    experiment_slug: SLUG,
    traffic_type: traffic,
  };
  // GA4 treats any debug_mode as on, so a visitor's event carries none at all.
  if (traffic !== "visitor") params.debug_mode = true;
  return { name: "png_downloaded", params };
}

/**
 * The Google tag's config. `set` carries the traffic label (Google maps
 * traffic_type to its own `tt` field) but drops a custom parameter like
 * experiment_slug, so the slug goes here, which puts it on the page view and
 * Analytics' automatic events.
 */
export function gaConfigParams(traffic: TrafficType): Record<string, string | boolean> {
  const params: Record<string, string | boolean> = { experiment_slug: SLUG };
  if (traffic !== "visitor") params.debug_mode = true;
  return params;
}

type Gtag = (...args: unknown[]) => void;
declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: Gtag;
  }
}

let traffic: TrafficType = "dev";

/**
 * Starts the Google tag on every host, so previews and localhost reach the dev
 * property, except in automated browsers (Playwright, Lighthouse), where the
 * page must make no requests at all (tests/e2e/privacy.spec.ts). The script
 * loads once the page is idle, so it never delays the first paint; events sent
 * before then wait in dataLayer.
 */
function startGoogle(): void {
  if (navigator.webdriver) return;
  const id = measurementIdFor(location.hostname);
  traffic = currentTrafficType(analyticsEnabledOn(location.hostname));
  window.dataLayer = window.dataLayer || [];
  window.gtag =
    window.gtag ||
    function gtag() {
      // gtag.js reads the Arguments object itself, not an array copy.
      // eslint-disable-next-line prefer-rest-params
      window.dataLayer!.push(arguments);
    };
  window.gtag("js", new Date());
  window.gtag("set", { experiment_slug: SLUG, traffic_type: traffic });
  window.gtag("config", id, gaConfigParams(traffic));
  const load = () => {
    const s = document.createElement("script");
    s.async = true;
    s.src = `https://www.googletagmanager.com/gtag/js?id=${id}`;
    document.head.append(s);
  };
  if ("requestIdleCallback" in window) requestIdleCallback(load, { timeout: 3000 });
  else setTimeout(load, 1);
}

export function startAnalytics(): void {
  startGoogle();
  if (analyticsEnabledOn(location.hostname)) inject({ mode: "production", framework: "astro" });
}

export function trackDownload(c: DownloadChoice): void {
  if (window.gtag) {
    const g = gaDownloadEvent(c, traffic);
    window.gtag("event", g.name, g.params);
  }
  if (!analyticsEnabledOn(location.hostname)) return;
  const e = downloadEvent(c);
  track(e.name, e.data);
  pageview(downloadPageview(c));
}
