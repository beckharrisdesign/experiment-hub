import { SLUG, type DitherEvent } from "./analytics-events";

/**
 * Google Analytics through the hub's tag (bde-dither-on-hub D3). The hub
 * serves Dither and its tag, `/_hub/tag.js`, which labels the visit, sends the
 * page view, and routes every event to BHD Labs and Dither's own property on
 * the production host, or to Labs (dev) anywhere else. Dither only names its
 * events.
 *
 * Every PNG download sends `png_downloaded {mode, export_for}`, and every DXF
 * download `dxf_downloaded {unit}` (dither-expand-dxf). Never the file
 * name, image data, or free-text choices.
 */

export const HUB_TAG_SRC = "/_hub/tag.js";

export type DownloadChoice = {
  mode: "dither" | "halftone";
  exportFor: "screen" | "laser";
  /** Accepted so callers can pass their state, and deliberately not sent. */
  effectLabel?: string;
  material?: string | null;
  sourceName?: string;
};

type Params = Record<string, string | number | boolean | undefined>;

declare global {
  interface Window {
    bhdTrack?: (name: string, params?: Params) => void;
    bhdq?: Array<[string, Params | undefined]>;
  }
}

/** The download event: its two choices and nothing else. The tag adds the slug and label. */
export function downloadEvent(c: DownloadChoice): { name: DitherEvent; params: { mode: string; export_for: string } } {
  return { name: "png_downloaded", params: { mode: c.mode, export_for: c.exportFor } };
}

/** The hub's tag, for this page: Dither's slug on every hit. */
export function hubTagScript(doc: Document = document): HTMLScriptElement {
  const s = doc.createElement("script");
  s.src = HUB_TAG_SRC;
  s.defer = true;
  s.dataset.experiment = SLUG;
  s.dataset.surface = "landing";
  s.dataset.name = "Dither";
  return s;
}

/**
 * Loads the hub's tag, except in automated browsers (Playwright, Lighthouse),
 * where the page must make no requests at all (tests/e2e/privacy.spec.ts).
 */
export function startAnalytics(): void {
  if (navigator.webdriver) return;
  document.head.append(hubTagScript());
}

export function trackDownload(c: DownloadChoice): void {
  const { name, params } = downloadEvent(c);
  send(name, params);
}

/** A DXF download: its unit and nothing about the image. */
export const trackDxfDownload = (unit: "mm" | "in"): void => send("dxf_downloaded", { unit });

/** Sends through the tag, or waits in `bhdq` until it loads. */
function send(name: DitherEvent, params: Params): void {
  if (typeof window.bhdTrack === "function") window.bhdTrack(name, params);
  else (window.bhdq = window.bhdq || []).push([name, params]);
}
