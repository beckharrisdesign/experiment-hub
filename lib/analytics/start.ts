/**
 * Starting the hub's Google tag, shared by AnalyticsTracker (hub pages) and
 * the standalone tag script the hub serves to static sites
 * (bde-dither-on-hub D3). Both run this, so labels, `config`, routing and the
 * held-event queue can't drift apart.
 */
import {
  GOOGLE_ADS_ID,
  flushPendingEvents,
  routingFor,
  setDebugMode,
  setRouting,
  setSurfaceMap,
  type Surface,
} from "./ga";
import { currentTrafficType, deployEnv } from "./traffic";

/** sessionStorage key for this tab's copy of the surface map. */
export const SURFACES_KEY = "bhd_surfaces";
/** How long the first page view waits for the map (instrument-from-day-one D8). */
export const MAP_WAIT_MS = 1500;
/** How long a tab trusts its cached map: the surfaces route's s-maxage. */
export const MAP_TTL_MS = 5 * 60 * 1000;

let tagStarted = false;
let labelled: string | null = null;

/**
 * Label the tab's traffic and set DebugView to match. Run when the tag starts
 * and again on each page view, so a `?as=` switch made by client-side
 * navigation relabels the rest of the visit; a no-op when the class hasn't
 * changed.
 */
export function applyTrafficLabel() {
  const traffic = currentTrafficType();
  if (traffic === labelled) return;
  labelled = traffic;
  setDebugMode(traffic !== "visitor");
  window.gtag!("set", { traffic_type: traffic });
}

/**
 * Label the visit, then configure. `set` runs before any `config`, so page
 * views and Analytics' automatic events (scrolls, clicks) carry the label too
 * (instrument-from-day-one D2). Internal and dev traffic also send
 * `debug_mode` with each event, which puts them in DebugView live: that is the
 * connectivity check (D6). Analytics ignores it given to `set`. GA4 treats any
 * `debug_mode` value as on, so a visitor's events carry none at all.
 */
export function startTag(id: string) {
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
export function loadSurfaceMap(): Promise<void> {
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
