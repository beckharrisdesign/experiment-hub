import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  GA_DEV_ID,
  GA_PRODUCTION_ID,
  analyticsEnabledOn,
  downloadEvent,
  downloadPageview,
  gaConfigParams,
  gaDownloadEvent,
  measurementIdFor,
} from "../../src/lib/analytics";
import { EVENTS, SLUG } from "../../src/lib/analytics-events";

const choice = {
  mode: "halftone" as const,
  effectLabel: "Round dots · 45°",
  exportFor: "laser" as const,
  material: "slate",
  sourceName: "my-kids-birthday.jpg",
};

describe("Google Analytics (instrument-level-one)", () => {
  it("sends to the BHD Labs property only on the production host, and to Labs (dev) elsewhere", () => {
    expect(measurementIdFor("dither.beckharrisdesign.com")).toBe(GA_PRODUCTION_ID);
    for (const host of ["localhost", "127.0.0.1", "dither-halftone-generator-abc123-katy-beckharrisdes-projects.vercel.app"]) {
      expect(measurementIdFor(host)).toBe(GA_DEV_ID);
    }
  });

  it("the download event carries its two choices, the slug and the traffic label", () => {
    expect(gaDownloadEvent(choice, "visitor")).toEqual({
      name: "png_downloaded",
      params: { mode: "halftone", export_for: "laser", experiment_slug: "image-dithering", traffic_type: "visitor" },
    });
  });

  it("the tag's config carries the slug, so the page view and automatic events do too", () => {
    // `set` only carries Google's own fields (traffic_type becomes `tt`); a custom
    // parameter such as experiment_slug reaches the page view only through config.
    expect(gaConfigParams("visitor")).toEqual({ experiment_slug: "image-dithering" });
    expect(gaConfigParams("internal")).toEqual({ experiment_slug: "image-dithering", debug_mode: true });
    expect(gaConfigParams("dev")).toEqual({ experiment_slug: "image-dithering", debug_mode: true });
  });

  it("internal and dev downloads carry debug_mode, a visitor's none", () => {
    expect(gaDownloadEvent(choice, "internal").params.debug_mode).toBe(true);
    expect(gaDownloadEvent(choice, "dev").params.debug_mode).toBe(true);
    expect("debug_mode" in gaDownloadEvent(choice, "visitor").params).toBe(false);
  });

  it("sends only events from its own list, under its own slug", () => {
    expect(SLUG).toBe("image-dithering");
    expect(EVENTS).toContain(gaDownloadEvent(choice, "visitor").name);
    const src = readFileSync(path.resolve(__dirname, "../../src/lib/analytics.ts"), "utf8");
    const sent = [...src.matchAll(/name: "([a-z_]+)"/g)].map((m) => m[1]);
    for (const name of sent) expect(EVENTS as readonly string[]).toContain(name);
  });
});

describe("Vercel Web Analytics (until the Week 6 row, 2026-12-24)", () => {
  it("is on only on the production host", () => {
    expect(analyticsEnabledOn("dither-halftone-generator.vercel.app")).toBe(true);
    expect(analyticsEnabledOn("dither.beckharrisdesign.com")).toBe(true);
    for (const host of ["localhost", "127.0.0.1", "dither-halftone-generator-abc123-katy-beckharrisdes-projects.vercel.app", "example.com"]) {
      expect(analyticsEnabledOn(host)).toBe(false);
    }
  });

  it("the download event carries exactly 2 properties: exportFor and mode", () => {
    const e = downloadEvent(choice);
    expect(e.name).toBe("png_downloaded");
    expect(e.data).toEqual({ exportFor: "laser", mode: "halftone" });
  });

  it("the fallback is a page view of /downloaded/<exportFor>-<mode>", () => {
    expect(downloadPageview(choice)).toEqual({ route: "/downloaded/[kind]", path: "/downloaded/laser-halftone" });
    expect(downloadPageview({ ...choice, exportFor: "screen", mode: "dither" }).path).toBe("/downloaded/screen-dither");
  });
});

describe("privacy", () => {
  it("never sends the file name or the effect/material free text, to either tool", () => {
    const s = JSON.stringify([downloadEvent(choice), downloadPageview(choice), gaDownloadEvent(choice, "internal")]);
    expect(s).not.toContain("birthday");
    expect(s).not.toContain("slate");
    expect(s).not.toContain("Round dots");
  });
});
