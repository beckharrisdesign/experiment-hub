import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { HUB_TAG_SRC, downloadEvent, hubTagScript, trackDownload, trackDxfDownload } from "../../src/lib/analytics";
import { EVENTS, SLUG } from "../../src/lib/analytics-events";

const choice = {
  mode: "halftone" as const,
  effectLabel: "Round dots · 45°",
  exportFor: "laser" as const,
  material: "slate",
  sourceName: "my-kids-birthday.jpg",
};

/** Just enough of a document to make a script element. */
const fakeDoc = {
  createElement: () => {
    const el: Record<string, unknown> = { dataset: {} as Record<string, string> };
    el.getAttribute = (name: string) => el[name];
    return el;
  },
} as unknown as Document;

describe("Google Analytics through the hub's tag (bde-dither-on-hub)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("loads the hub's tag for Dither", () => {
    const s = hubTagScript(fakeDoc);
    expect(s.getAttribute("src")).toBe(HUB_TAG_SRC);
    expect(s.dataset.experiment).toBe("image-dithering");
    expect(s.dataset.surface).toBe("landing");
    expect(s.defer).toBe(true);
  });

  it("a download sends png_downloaded with its mode and export_for, through bhdTrack", () => {
    const bhdTrack = vi.fn();
    vi.stubGlobal("window", { bhdTrack });
    trackDownload(choice);
    expect(bhdTrack).toHaveBeenCalledWith("png_downloaded", { mode: "halftone", export_for: "laser" });
    expect(bhdTrack).toHaveBeenCalledTimes(1);
  });

  it("a download before the tag loads waits in bhdq", () => {
    vi.stubGlobal("window", {});
    trackDownload({ ...choice, mode: "dither", exportFor: "screen" });
    expect(window.bhdq).toEqual([["png_downloaded", { mode: "dither", export_for: "screen" }]]);
  });

  it("a DXF download sends dxf_downloaded with the unit and nothing else", () => {
    const bhdTrack = vi.fn();
    vi.stubGlobal("window", { bhdTrack });
    trackDxfDownload("in");
    expect(bhdTrack.mock.calls).toEqual([["dxf_downloaded", { unit: "in" }]]);
    expect(EVENTS).toContain("dxf_downloaded");
  });

  it("sends only events from its own list, under its own slug, and loads no tag of its own", () => {
    expect(SLUG).toBe("image-dithering");
    expect(EVENTS).toContain(downloadEvent(choice).name);
    const src = readFileSync(path.resolve(__dirname, "../../src/lib/analytics.ts"), "utf8");
    expect(src).not.toContain("googletagmanager");
    expect(src).not.toContain("@vercel/analytics");
  });
});

describe("privacy", () => {
  it("never sends the file name or the effect/material free text", () => {
    const s = JSON.stringify(downloadEvent(choice));
    expect(s).not.toContain("birthday");
    expect(s).not.toContain("slate");
    expect(s).not.toContain("Round dots");
  });
});
