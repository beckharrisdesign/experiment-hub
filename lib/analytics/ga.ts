import { currentTrafficType } from "./traffic";

export const HUB_GA_MEASUREMENT_ID = "G-120M120GDY";
// The one Google Ads id: account 671-160-6591, where both campaigns live
// (Etsy Listing Kit, Simple Seed Organizer). Configured once, in the root layout.
// Conversion labels live with the features that fire them; take both halves of a
// send_to from the action's event snippet in Google Ads.
export const GOOGLE_ADS_ID = "AW-10904266222";
export const GA_SCRIPT_SRC = "https://www.googletagmanager.com";
export const GA_COLLECT_SRC = "https://www.google-analytics.com";
export const GA_REGION_COLLECT_SRC = "https://region1.google-analytics.com";

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

export type AnalyticsSurfaceType = "hub" | "landing" | "prototype";

export interface AnalyticsEventParams {
  experiment_slug?: string;
  experiment_id?: string;
  link_label?: string;
  cta_name?: string;
  page_path?: string;
  page_location?: string;
  page_title?: string;
  source_url?: string;
  surface_name?: string;
  surface_type?: AnalyticsSurfaceType;
  target_path?: string;
  target_url?: string;
  destination_url?: string;
  value?: number;
  [key: string]: string | number | boolean | undefined;
}

export interface AnalyticsLinkMetadata extends AnalyticsEventParams {
  event: string;
}

export function getHubGaMeasurementId() {
  return process.env.NEXT_PUBLIC_GOOGLE_ANALYTICS_ID || HUB_GA_MEASUREMENT_ID;
}

interface SurfaceDescriptor {
  surface_name: string;
  surface_type: AnalyticsSurfaceType;
  experiment_slug?: string;
}

/**
 * One entry of the surface map: a route prefix and the experiment it belongs
 * to. The map comes from Notion `Hub route` rows, plus every experiment's
 * detail page, through GET /api/analytics/surfaces (design D8).
 */
export interface Surface {
  prefix: string;
  slug: string;
  name: string;
  surface_type: AnalyticsSurfaceType;
  /** The experiment's own GA4 property, from its `GA4 mirror property` row (property-per-experiment D2). */
  measurement_id?: string;
}

const HUB_SURFACE: SurfaceDescriptor = {
  surface_name: "BHD Labs",
  surface_type: "hub",
};

/** The map AnalyticsTracker fetched for this tab. Empty until it arrives. */
let surfaceMap: readonly Surface[] = [];

export function setSurfaceMap(surfaces: readonly Surface[]) {
  surfaceMap = surfaces;
}

/**
 * Map a pathname to the surface that owns it (query string ignored). Longest
 * prefix wins, so a nested route can override a parent. A path on no route is
 * hub traffic.
 */
export function resolveSurface(
  pathname: string,
  surfaces: readonly Surface[] = surfaceMap,
): SurfaceDescriptor {
  const path = pathname.split(/[?#]/)[0];
  const match = surfaces
    .filter(({ prefix }) => path === prefix || path.startsWith(`${prefix}/`))
    .sort((a, b) => b.prefix.length - a.prefix.length)[0];

  return match
    ? { surface_name: match.name, surface_type: match.surface_type, experiment_slug: match.slug }
    : HUB_SURFACE;
}

export function buildPageViewPayload(pathname: string): AnalyticsEventParams {
  const title =
    typeof document !== "undefined" ? document.title || undefined : undefined;
  const location =
    typeof window !== "undefined"
      ? new URL(pathname, window.location.origin).toString()
      : undefined;

  return {
    page_path: pathname,
    page_location: location,
    page_title: title,
    ...resolveSurface(pathname),
  };
}

/**
 * Events sent before AnalyticsTracker starts the tag, such as one fired when
 * an app mounts. The tag starts in an effect that can run after the page's
 * own, so without this they were dropped (instrument-from-day-one 1.13).
 * Capped, since a page with no tag never flushes.
 */
const MAX_PENDING_EVENTS = 50;
/** Each held event keeps the path it was fired on, so it routes by that route, not the one the tab has moved to. */
let pendingEvents: Array<[string, AnalyticsEventParams, string]> = [];

/**
 * Whether this visit's events carry `debug_mode`, which puts them in
 * DebugView (design D6). AnalyticsTracker turns it on for internal and dev
 * traffic. It rides on each event because Analytics ignores `debug_mode`
 * given to `set`: on 2026-12-05 the production hits went out without it and
 * DebugView stayed empty, while an event carrying it showed at once.
 */
let debugMode = false;

export function setDebugMode(on: boolean) {
  debugMode = on;
}

// --- where an event goes (property-per-experiment, design D2) ----------------------

/**
 * The IDs every event goes to, and whether an experiment's mirror property is
 * added. gtag can't unconfigure an ID, so once a tab has configured Estate
 * Sale Planner's mirror, an event with no `send_to` would reach it from every
 * route after. Naming the destinations on each event keeps one experiment's
 * property free of another's page views and events.
 */
export interface Routing {
  base: string[];
  mirrors: boolean;
}

/** Production: Labs and Ads, plus mirrors. Anywhere else: the dev property only. */
export function routingFor(vercelEnv: string | undefined, measurementId: string): Routing {
  return vercelEnv === "production"
    ? { base: [measurementId, GOOGLE_ADS_ID], mirrors: true }
    : { base: [measurementId], mirrors: false };
}

/** Null until AnalyticsTracker starts the tag; events then go out with no `send_to`. */
let routing: Routing | null = null;
/** Whether the surface map has arrived, or the wait for it ran out. */
let mapSettled = false;
const configuredMirrors = new Set<string>();

export function setRouting(next: Routing | null) {
  routing = next;
}

/** AnalyticsTracker calls this once the map is in, then flushes held events. */
export function setMapSettled(settled = true) {
  mapSettled = settled;
}

export function resetMirrorsForTests() {
  configuredMirrors.clear();
}

/**
 * The mirror an event belongs to: its `experiment_slug`'s, when it has one,
 * else the current route's. An event naming an experiment with no mirror gets
 * none, rather than the route's.
 */
export function resolveMirror(
  params: AnalyticsEventParams,
  pathname: string,
  surfaces: readonly Surface[] = surfaceMap,
): string | undefined {
  if (params.experiment_slug) {
    return surfaces.find((s) => s.slug === params.experiment_slug && s.measurement_id)?.measurement_id;
  }
  const path = pathname.split(/[?#]/)[0];
  return surfaces
    .filter(({ prefix }) => path === prefix || path.startsWith(`${prefix}/`))
    .sort((a, b) => b.prefix.length - a.prefix.length)[0]?.measurement_id;
}

/** The event's `send_to`, configuring its mirror the first time one is needed. */
function destinations(params: AnalyticsEventParams, pathname: string): string[] | undefined {
  if (!routing) return undefined;
  if (!routing.mirrors) return routing.base;
  const mirror = resolveMirror(params, pathname);
  if (!mirror) return routing.base;
  if (!configuredMirrors.has(mirror)) {
    configuredMirrors.add(mirror);
    window.gtag!("config", mirror, { send_page_view: false });
  }
  return [...routing.base, mirror];
}

/** Held until gtag exists and, where mirrors are on, until the map can route them. */
const held = () => typeof window.gtag !== "function" || (!!routing?.mirrors && !mapSettled);

const currentPath = () => window.location?.pathname ?? "/";

function send(eventName: string, params: AnalyticsEventParams, pathname = currentPath()) {
  const sendTo = destinations(params, pathname);
  const sent: Record<string, unknown> = sendTo ? { ...params, send_to: sendTo } : { ...params };
  if (debugMode) sent.debug_mode = true;
  window.gtag!("event", eventName, sent);
}

export function trackEvent(
  eventName: string,
  params: AnalyticsEventParams = {},
) {
  if (typeof window === "undefined") return;
  if (held()) {
    if (pendingEvents.length < MAX_PENDING_EVENTS) pendingEvents.push([eventName, params, currentPath()]);
    return;
  }

  send(eventName, params);
}

/** Send the held events. AnalyticsTracker calls it once the tag is configured and the map is in. */
export function flushPendingEvents() {
  if (typeof window === "undefined" || held()) return;
  const queued = pendingEvents;
  pendingEvents = [];
  for (const [eventName, params, pathname] of queued) send(eventName, params, pathname);
}

/**
 * The only place a Google Ads `conversion` is sent (design D7). Ads can't
 * un-count one, so it goes out for `visitor` traffic only: never from Katy's
 * marked browsers, previews or localhost. Analytics still records the
 * experiment's own event, labelled. Take both halves of `sendTo` from the
 * action's event snippet in Google Ads.
 */
export function sendAdsConversion(
  sendTo: string,
  params: Record<string, string | number | undefined> = {},
) {
  if (typeof window === "undefined" || typeof window.gtag !== "function") return;
  if (currentTrafficType() !== "visitor") return;
  window.gtag("event", "conversion", { send_to: sendTo, ...params });
}

export function trackPageView(pathnameOrParams: string | AnalyticsEventParams) {
  const params =
    typeof pathnameOrParams === "string"
      ? buildPageViewPayload(pathnameOrParams)
      : pathnameOrParams;

  trackEvent("page_view", params);
}

export function trackLinkInteraction(metadata: AnalyticsLinkMetadata) {
  const { event, ...params } = metadata;
  trackEvent(event, params);
}

export function getAnalyticsDataset(element: HTMLElement) {
  return { ...element.dataset };
}

function toSnakeCase(value: string) {
  return value
    .replace(/^[A-Z]/, (match) => match.toLowerCase())
    .replace(/[A-Z]/g, (match) => `_${match.toLowerCase()}`);
}

function normalizeAnalyticsParamKey(key: string) {
  switch (key) {
    case "surface":
      return "surface_name";
    case "label":
      return "link_label";
    case "link_label":
      return "link_label";
    case "target":
      return "target_path";
    case "destination":
      return "destination_url";
    case "experiment":
      return "experiment_slug";
    default:
      return key;
  }
}

export function getAnalyticsDataFromElement(element: HTMLElement) {
  const dataset = getAnalyticsDataset(element);
  const eventName = dataset.analyticsEvent;
  const params: AnalyticsEventParams = {};

  Object.entries(dataset).forEach(([key, value]) => {
    if (!value || key === "analyticsEvent" || !key.startsWith("analytics")) {
      return;
    }

    const rawKey = key.slice("analytics".length);
    const normalizedKey = normalizeAnalyticsParamKey(toSnakeCase(rawKey));
    params[normalizedKey] = value;
  });

  if (!params.source_url && typeof window !== "undefined") {
    params.source_url = window.location.href;
  }

  // A click on an experiment's route belongs to that experiment, as its page
  // views do (instrument-from-day-one 1.13).
  if (!params.experiment_slug && typeof window !== "undefined") {
    const { experiment_slug } = resolveSurface(window.location.pathname);
    if (experiment_slug) params.experiment_slug = experiment_slug;
  }

  if (element instanceof HTMLAnchorElement) {
    const href = element.getAttribute("href");
    if (href) {
      if (/^https?:\/\//.test(href)) {
        params.target_url = params.target_url ?? href;
      } else {
        params.target_path = params.target_path ?? href;
      }
    }
  }

  return {
    eventName,
    params,
  };
}
