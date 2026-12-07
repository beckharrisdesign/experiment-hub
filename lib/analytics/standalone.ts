/**
 * The hub's tag for the static sites the hub serves: Best Day Ever's waitlist
 * and Dither (bde-dither-on-hub D3). Bundled to `public/_hub/tag.js`, and
 * loaded by each page as
 *
 *   <script src="/_hub/tag.js" data-experiment="<slug>" data-surface="landing" defer></script>
 *
 * It runs the same start-up as AnalyticsTracker, so labels, `config` and
 * `send_to` routing match hub pages, and gives the page `window.bhdTrack` for
 * its own events.
 */
import {
  HUB_GA_MEASUREMENT_ID,
  flushPendingEvents,
  setMapSettled,
  trackEvent,
  trackPageView,
  type AnalyticsEventParams,
  type AnalyticsSurfaceType,
} from "./ga";
import { loadSurfaceMap, startTag } from "./start";
import { setDeployEnv } from "./traffic";

/** Hosts whose visits are production: Labs, Ads and the experiment's own property. */
export const PRODUCTION_HOSTS: readonly string[] = [
  "labs.beckharrisdesign.com",
  "dither.beckharrisdesign.com",
  "bestdayever.beckharrisdesign.com",
];
/** Labs (dev): every other host, so hub previews and localhost stay out of production. */
export const DEV_MEASUREMENT_ID = "G-4P9SE74BPG";

export type BhdTrack = (name: string, params?: AnalyticsEventParams) => void;

declare global {
  interface Window {
    bhdTrack?: BhdTrack;
    /** Events a page fired before the tag loaded: `[name, params]`. */
    bhdq?: Array<[string, AnalyticsEventParams | undefined]>;
  }
}

export interface StandaloneOptions {
  /** The experiment the page belongs to: every page view and event carries it. */
  experiment?: string;
  surface?: AnalyticsSurfaceType;
  /** The surface name in reports; the slug when the page gives none. */
  name?: string;
}

export function optionsFrom(script: HTMLOrSVGScriptElement | null): StandaloneOptions {
  const data = script instanceof HTMLScriptElement ? script.dataset : undefined;
  return {
    experiment: data?.experiment || undefined,
    surface: (data?.surface as AnalyticsSurfaceType | undefined) || "landing",
    name: data?.name || data?.experiment || undefined,
  };
}

function loadGtag(id: string) {
  const src = `https://www.googletagmanager.com/gtag/js?id=${id}`;
  if (document.querySelector(`script[src="${src}"]`)) return;
  const script = document.createElement("script");
  script.async = true;
  script.src = src;
  document.head.appendChild(script);
}

export function bootStandalone(options: StandaloneOptions, location: Location = window.location) {
  const production = PRODUCTION_HOSTS.includes(location.hostname);
  setDeployEnv(production ? "production" : "preview");
  const id = production ? HUB_GA_MEASUREMENT_ID : DEV_MEASUREMENT_ID;
  const slug = options.experiment;

  loadGtag(id);
  startTag(id);
  window.bhdTrack = (name, params = {}) => trackEvent(name, slug ? { experiment_slug: slug, ...params } : params);
  // Events the page fired before this script ran.
  for (const [name, params] of window.bhdq?.splice(0) ?? []) window.bhdTrack(name, params);

  loadSurfaceMap().then(() => {
    setMapSettled();
    flushPendingEvents();
    trackPageView({
      page_path: location.pathname + location.search,
      page_location: location.href,
      page_title: document.title || undefined,
      surface_name: options.name ?? "BHD Labs",
      surface_type: options.surface ?? "landing",
      ...(slug ? { experiment_slug: slug } : {}),
    });
  });
}

// Runs when the bundle loads as a page's script; a test imports it without a script tag.
if (typeof document !== "undefined" && document.currentScript) {
  bootStandalone(optionsFrom(document.currentScript));
}
