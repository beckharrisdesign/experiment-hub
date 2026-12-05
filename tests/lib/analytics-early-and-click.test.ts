/**
 * instrument-from-day-one 1.13: every `esp_` event on Estate Sale Planner's
 * route carries `experiment_slug`. Two gaps found on 2026-12-05:
 *
 * - An event sent before the tag starts (`esp_start`, on mount) was dropped.
 *   It now waits and goes out once the tag is configured.
 * - A click tracked by `data-analytics-event` went out with no slug. It now
 *   takes the slug of the route it was clicked on.
 */
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  flushPendingEvents,
  getAnalyticsDataFromElement,
  setDebugMode,
  setSurfaceMap,
  trackEvent,
  type Surface,
} from "@/lib/analytics/ga";
import { EVENTS } from "@/lib/estate-sale-planner/analytics";

const MAP: Surface[] = [
  { prefix: "/estate-sale-planner", slug: "estate-sale-planner", name: "Estate Sale Planner", surface_type: "landing" },
];

describe("events sent before the tag starts", () => {
  afterEach(() => {
    delete window.gtag;
    flushPendingEvents();
  });

  it("are held, then sent in order once gtag exists", () => {
    trackEvent("esp_start", { experiment_slug: "estate-sale-planner" });
    trackEvent("esp_menu_open", { experiment_slug: "estate-sale-planner" });

    const gtag = vi.fn<(...args: unknown[]) => void>();
    window.gtag = gtag;
    flushPendingEvents();

    expect(gtag.mock.calls).toEqual([
      ["event", "esp_start", { experiment_slug: "estate-sale-planner" }],
      ["event", "esp_menu_open", { experiment_slug: "estate-sale-planner" }],
    ]);
  });

  it("are sent once, not again on a second flush", () => {
    trackEvent("esp_start");
    const gtag = vi.fn<(...args: unknown[]) => void>();
    window.gtag = gtag;
    flushPendingEvents();
    flushPendingEvents();
    expect(gtag).toHaveBeenCalledTimes(1);
  });

  it("stay held when flushed before gtag exists", () => {
    trackEvent("esp_start");
    flushPendingEvents();
    const gtag = vi.fn<(...args: unknown[]) => void>();
    window.gtag = gtag;
    flushPendingEvents();
    expect(gtag).toHaveBeenCalledWith("event", "esp_start", {});
  });

  it("carry debug_mode once it is on, held ones included", () => {
    trackEvent("esp_start");
    const gtag = vi.fn<(...args: unknown[]) => void>();
    window.gtag = gtag;
    setDebugMode(true);
    flushPendingEvents();
    trackEvent("esp_menu_open");
    setDebugMode(false);
    expect(gtag.mock.calls).toEqual([
      ["event", "esp_start", { debug_mode: true }],
      ["event", "esp_menu_open", { debug_mode: true }],
    ]);
  });

  it("are capped, so a page with no tag can't grow the queue without end", () => {
    for (let i = 0; i < 500; i++) trackEvent("esp_start");
    const gtag = vi.fn<(...args: unknown[]) => void>();
    window.gtag = gtag;
    flushPendingEvents();
    expect(gtag.mock.calls.length).toBeLessThanOrEqual(50);
  });
});

describe("a click tracked by data-analytics-event", () => {
  beforeEach(() => setSurfaceMap(MAP));
  afterEach(() => {
    setSurfaceMap([]);
    window.history.replaceState(null, "", "/");
  });

  it("carries the slug of the route it was clicked on", () => {
    window.history.replaceState(null, "", "/estate-sale-planner/new");
    const button = document.createElement("button");
    button.dataset.analyticsEvent = "esp_capture_open";

    expect(getAnalyticsDataFromElement(button).params.experiment_slug).toBe("estate-sale-planner");
  });

  it("keeps a slug the element names itself", () => {
    window.history.replaceState(null, "", "/estate-sale-planner");
    const button = document.createElement("button");
    button.dataset.analyticsEvent = "experiment_click";
    button.dataset.analyticsExperimentSlug = "seed-finder";

    expect(getAnalyticsDataFromElement(button).params.experiment_slug).toBe("seed-finder");
  });

  it("carries no slug on a route no experiment owns", () => {
    window.history.replaceState(null, "", "/about");
    const button = document.createElement("button");
    button.dataset.analyticsEvent = "nav_click";

    expect(getAnalyticsDataFromElement(button).params.experiment_slug).toBeUndefined();
  });
});

describe("Estate Sale Planner's click-tracked events", () => {
  const files = execFileSync("git", ["ls-files", "app/estate-sale-planner"], { encoding: "utf8" })
    .split("\n")
    .filter((f) => f.endsWith(".tsx"));
  const clickEvents = new Set<string>();
  const trackedEvents = new Set<string>();
  for (const file of files) {
    const text = readFileSync(file, "utf8");
    for (const m of text.matchAll(/data-analytics-event="(esp_[a-z_]+)"/g)) clickEvents.add(m[1]);
    for (const m of text.matchAll(/\btrack\("(esp_[a-z_]+)"/g)) trackedEvents.add(m[1]);
  }

  it("are all in its EVENTS, so the readout credits them", () => {
    expect(clickEvents.size).toBeGreaterThan(0);
    for (const event of clickEvents) expect(EVENTS).toContain(event);
  });

  it("name their slug on the element, so a click before the route map loads, or when it fails, still counts", () => {
    for (const file of files) {
      const text = readFileSync(file, "utf8");
      const tagged = text.match(/data-analytics-event="esp_[a-z_]+"/g)?.length ?? 0;
      const named = text.match(/data-analytics-experiment-slug=\{SLUG\}/g)?.length ?? 0;
      expect({ file, named }).toEqual({ file, named: tagged });
    }
  });

  it("aren't also sent by track(), which would count them twice", () => {
    expect([...clickEvents].filter((e) => trackedEvents.has(e))).toEqual([]);
  });
});
