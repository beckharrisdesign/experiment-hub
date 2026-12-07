/**
 * bde-dither-on-hub 3.2 (design D3): the hub's tag on a static site. Same
 * start-up as hub pages; production decided by host; every hit carries the
 * page's experiment.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const LABS = "G-120M120GDY";
const DEV = "G-4P9SE74BPG";
const ADS = "AW-10904266222";
const DITHER_MIRROR = "G-DITHERMIRR";

const MAP = {
  surfaces: [
    { prefix: "/experiments/image-dithering", slug: "image-dithering", name: "Dither", surface_type: "hub", measurement_id: DITHER_MIRROR },
  ],
};

type Call = unknown[];
const calls = (): Call[] => (window.dataLayer ?? []).map((entry) => Array.from(entry as ArrayLike<unknown>));
const events = () => calls().filter((c) => c[0] === "event");
const sendTo = (call: Call) => (call[2] as { send_to?: string[] }).send_to;

function at(url: string): Location {
  const u = new URL(url);
  return { hostname: u.hostname, pathname: u.pathname, search: u.search, href: u.href } as Location;
}

async function boot(url: string, experiment = "image-dithering") {
  vi.resetModules();
  const standalone = await import("@/lib/analytics/standalone");
  standalone.bootStandalone({ experiment, surface: "landing", name: "Dither" }, at(url));
  return standalone;
}

describe("the standalone tag", () => {
  beforeEach(() => {
    delete window.gtag;
    delete window.bhdTrack;
    window.dataLayer = [];
    window.sessionStorage.clear();
    document.head.innerHTML = "";
    document.cookie = "bhd_traffic=; max-age=0; path=/";
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(MAP), { status: 200 })));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("sends a production host's page view to Labs, Ads and the experiment's own property", async () => {
    await boot("https://dither.beckharrisdesign.com/");
    await vi.waitFor(() => expect(events().some((c) => c[1] === "page_view")).toBe(true));
    const view = events().find((c) => c[1] === "page_view")!;
    expect(sendTo(view)).toEqual([LABS, ADS, DITHER_MIRROR]);
    expect(view[2]).toMatchObject({ experiment_slug: "image-dithering", surface_type: "landing", page_path: "/" });
    expect(calls().filter((c) => c[0] === "config").map((c) => c[1])).toEqual([LABS, ADS, DITHER_MIRROR]);
    expect(document.querySelector("script[src*='gtag/js?id=G-120M120GDY']")).not.toBeNull();
  });

  it("treats Best Day Ever's own host as production", async () => {
    await boot("https://bestdayever.beckharrisdesign.com/", "best-day-ever");
    await vi.waitFor(() => expect(events().some((c) => c[1] === "page_view")).toBe(true));
    const view = events().find((c) => c[1] === "page_view")!;
    expect(sendTo(view)).toEqual(expect.arrayContaining([LABS, ADS]));
    expect(sendTo(view)).not.toContain(DEV);
    expect(view[2]).toMatchObject({ experiment_slug: "best-day-ever" });
  });

  it("sends any other host to Labs (dev) only, labelled dev", async () => {
    await boot("https://experiment-hub-git-x.vercel.app/best-day-ever/", "best-day-ever");
    await vi.waitFor(() => expect(events().some((c) => c[1] === "page_view")).toBe(true));
    expect(sendTo(events().find((c) => c[1] === "page_view")!)).toEqual([DEV]);
    expect(calls().find((c) => c[0] === "set")?.[1]).toEqual({ traffic_type: "dev" });
    expect(calls().filter((c) => c[0] === "config").map((c) => c[1])).toEqual([DEV]);
  });

  it("gives the page bhdTrack, whose events carry the slug", async () => {
    await boot("https://dither.beckharrisdesign.com/");
    await vi.waitFor(() => expect(events().some((c) => c[1] === "page_view")).toBe(true));
    window.bhdTrack!("png_downloaded", { mode: "dither", export_for: "laser" });
    const download = events().find((c) => c[1] === "png_downloaded")!;
    expect(download[2]).toMatchObject({ experiment_slug: "image-dithering", mode: "dither", export_for: "laser" });
    expect(sendTo(download)).toEqual([LABS, ADS, DITHER_MIRROR]);
  });

  it("holds an event fired before the map loads, then routes it to the mirror", async () => {
    let release!: () => void;
    vi.stubGlobal(
      "fetch",
      vi.fn(() => new Promise<Response>((resolve) => (release = () => resolve(new Response(JSON.stringify(MAP)))))),
    );
    await boot("https://dither.beckharrisdesign.com/");
    window.bhdTrack!("png_downloaded", { mode: "halftone", export_for: "screen" });
    expect(events()).toEqual([]);

    release();
    await vi.waitFor(() => expect(events().some((c) => c[1] === "png_downloaded")).toBe(true));
    expect(sendTo(events().find((c) => c[1] === "png_downloaded")!)).toEqual([LABS, ADS, DITHER_MIRROR]);
  });

  it("reads its options from its script tag", async () => {
    const { optionsFrom } = await boot("https://dither.beckharrisdesign.com/");
    const script = document.createElement("script");
    script.dataset.experiment = "best-day-ever";
    expect(optionsFrom(script)).toEqual({ experiment: "best-day-ever", surface: "landing", name: "best-day-ever" });
    expect(optionsFrom(null)).toEqual({ experiment: undefined, surface: "landing", name: undefined });
  });
});
