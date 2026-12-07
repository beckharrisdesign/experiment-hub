/**
 * AnalyticsTracker (instrument-from-day-one 3.2, 3.10): labels the visit before
 * any `config`, chooses the property by deploy, and tags page views from the
 * surface map it fetches once per tab.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, waitFor } from "@testing-library/react";

const nav = vi.hoisted(() => ({ pathname: "/", search: "" }));
vi.mock("next/navigation", () => ({
  usePathname: () => nav.pathname,
  useSearchParams: () => new URLSearchParams(nav.search),
}));

type GtagCall = unknown[];

async function mount(path: string, env: string) {
  vi.resetModules();
  vi.stubEnv("NEXT_PUBLIC_VERCEL_ENV", env);
  nav.pathname = path;
  window.history.replaceState(null, "", path);
  const { default: AnalyticsTracker } = await import("@/components/AnalyticsTracker");
  render(<AnalyticsTracker />);
}

/** gtag pushes its Arguments object onto dataLayer; read them back as arrays. */
function calls(): GtagCall[] {
  return (window.dataLayer ?? []).map((entry) => Array.from(entry as ArrayLike<unknown>));
}

const MAP = {
  success: true,
  surfaces: [
    { prefix: "/estate-sale-planner", slug: "estate-sale-planner", name: "Estate Sale Planner", surface_type: "landing" },
  ],
};

describe("AnalyticsTracker", () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    delete window.gtag;
    window.dataLayer = [];
    window.sessionStorage.clear();
    document.cookie = "bhd_traffic=; max-age=0; path=/";
    vi.stubEnv("NEXT_PUBLIC_GA_DEV_MEASUREMENT_ID", "G-DEV");
    vi.stubEnv("NEXT_PUBLIC_GOOGLE_ANALYTICS_ID", "G-PROD");
    fetchMock = vi.fn(async () => new Response(JSON.stringify(MAP), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    document.cookie = "bhd_traffic=; max-age=0; path=/";
  });

  it("labels the visit before configuring the production property and Ads", async () => {
    await mount("/", "production");
    const names = calls().map((c) => `${c[0]} ${typeof c[1] === "string" ? c[1] : ""}`.trim());
    expect(names.slice(0, 4)).toEqual(["js", "set", "config G-PROD", "config AW-10904266222"]);
    expect(calls()[1][1]).toEqual({ traffic_type: "visitor" });
  });

  it("labels a marked browser internal and turns on DebugView on each event", async () => {
    document.cookie = "bhd_traffic=internal; path=/";
    await mount("/estate-sale-planner", "production");
    expect(calls().find((c) => c[0] === "set")?.[1]).toEqual({ traffic_type: "internal" });
    // Analytics ignores debug_mode given to `set`, so it rides on the event.
    await waitFor(() => expect(calls().some((c) => c[1] === "page_view")).toBe(true));
    expect(calls().find((c) => c[1] === "page_view")![2]).toMatchObject({ debug_mode: true });
  });

  it("relabels the visit when ?as=visitor arrives by client-side navigation", async () => {
    document.cookie = "bhd_traffic=internal; path=/";
    vi.resetModules();
    vi.stubEnv("NEXT_PUBLIC_VERCEL_ENV", "production");
    nav.pathname = "/estate-sale-planner";
    nav.search = "";
    window.history.replaceState(null, "", "/estate-sale-planner");
    const { default: AnalyticsTracker } = await import("@/components/AnalyticsTracker");
    const { rerender } = render(<AnalyticsTracker />);
    await waitFor(() => expect(calls().filter((c) => c[1] === "page_view")).toHaveLength(1));

    nav.search = "as=visitor";
    window.history.replaceState(null, "", "/estate-sale-planner?as=visitor");
    rerender(<AnalyticsTracker />);
    await waitFor(() => expect(calls().filter((c) => c[1] === "page_view")).toHaveLength(2));

    expect(calls().filter((c) => c[0] === "set").map((c) => c[1])).toEqual([
      { traffic_type: "internal" },
      { traffic_type: "visitor" },
    ]);
    expect(calls().filter((c) => c[1] === "page_view")[1][2]).not.toHaveProperty("debug_mode");
    nav.search = "";
  });

  it("sends a visitor's events with no debug_mode at all", async () => {
    await mount("/estate-sale-planner", "production");
    await waitFor(() => expect(calls().some((c) => c[1] === "page_view")).toBe(true));
    expect(calls().find((c) => c[1] === "page_view")![2]).not.toHaveProperty("debug_mode");
  });

  it("sends a preview to the dev property, labelled dev, and configures no Ads account", async () => {
    await mount("/", "preview");
    const configs = calls().filter((c) => c[0] === "config").map((c) => c[1]);
    expect(configs).toEqual(["G-DEV"]);
    expect(calls().find((c) => c[0] === "set")?.[1]).toEqual({ traffic_type: "dev" });
  });

  it("loads no tag off production without a dev property", async () => {
    vi.stubEnv("NEXT_PUBLIC_GA_DEV_MEASUREMENT_ID", "");
    await mount("/", "preview");
    expect(calls()).toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("tags a route that exists only in the Notion map (3.10)", async () => {
    await mount("/estate-sale-planner", "production");
    await waitFor(() => expect(calls().some((c) => c[1] === "page_view")).toBe(true));
    const view = calls().find((c) => c[1] === "page_view")!;
    expect(view[2]).toMatchObject({ experiment_slug: "estate-sale-planner", surface_type: "landing" });
    expect(fetchMock).toHaveBeenCalledWith("/api/analytics/surfaces");
  });

  it("fetches the map once per tab", async () => {
    await mount("/estate-sale-planner", "production");
    await waitFor(() => expect(calls().some((c) => c[1] === "page_view")).toBe(true));
    await mount("/estate-sale-planner/sale/1", "production");
    await waitFor(() => expect(calls().filter((c) => c[1] === "page_view")).toHaveLength(2));
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("refetches a cached map older than five minutes, so a new mirror reaches open tabs", async () => {
    const old = { at: Date.now() - 6 * 60 * 1000, surfaces: MAP.surfaces };
    window.sessionStorage.setItem("bhd_surfaces", JSON.stringify(old));
    await mount("/estate-sale-planner", "production");
    await waitFor(() => expect(calls().some((c) => c[1] === "page_view")).toBe(true));
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const stored = JSON.parse(window.sessionStorage.getItem("bhd_surfaces")!);
    expect(stored.at).toBeGreaterThan(old.at);
  });

  it("uses a fresh cached map without fetching, and refetches the old bare-array format", async () => {
    window.sessionStorage.setItem("bhd_surfaces", JSON.stringify({ at: Date.now(), surfaces: MAP.surfaces }));
    await mount("/estate-sale-planner", "production");
    await waitFor(() => expect(calls().some((c) => c[1] === "page_view")).toBe(true));
    expect(fetchMock).not.toHaveBeenCalled();

    window.sessionStorage.setItem("bhd_surfaces", JSON.stringify(MAP.surfaces));
    await mount("/estate-sale-planner", "production");
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
  });

  it("sends an event fired before it mounts once, after set and every config (1.13)", async () => {
    vi.resetModules();
    vi.stubEnv("NEXT_PUBLIC_VERCEL_ENV", "production");
    nav.pathname = "/estate-sale-planner";
    window.history.replaceState(null, "", "/estate-sale-planner");
    // What Estate Sale Planner's store does on mount, before the tag exists.
    const { trackEvent } = await import("@/lib/analytics/ga");
    trackEvent("esp_start", { experiment_slug: "estate-sale-planner" });
    expect(calls()).toEqual([]);

    const { default: AnalyticsTracker } = await import("@/components/AnalyticsTracker");
    render(<AnalyticsTracker />);
    // Production holds it for the map, which routes it (property-per-experiment D2).
    await waitFor(() => expect(calls().some((c) => c[1] === "page_view")).toBe(true));

    const order = calls().map((c) => (c[0] === "event" ? `event ${c[1]}` : String(c[0])));
    const start = order.indexOf("event esp_start");
    expect(order.filter((n) => n === "event esp_start")).toHaveLength(1);
    expect(start).toBeGreaterThan(order.indexOf("set"));
    expect(start).toBeGreaterThan(order.lastIndexOf("config"));
    expect(calls()[start][2]).toEqual({
      experiment_slug: "estate-sale-planner",
      send_to: ["G-PROD", "AW-10904266222"],
    });
  });

  it("sends a route's events to Labs, Ads and the experiment's own property (property-per-experiment 3.3)", async () => {
    fetchMock.mockImplementation(
      async () =>
        new Response(
          JSON.stringify({ success: true, surfaces: [{ ...MAP.surfaces[0], measurement_id: "G-ESPMIRROR1" }] }),
          { status: 200 },
        ),
    );
    await mount("/estate-sale-planner", "production");
    await waitFor(() => expect(calls().some((c) => c[1] === "page_view")).toBe(true));
    expect(calls().filter((c) => c[0] === "config").map((c) => c[1])).toEqual([
      "G-PROD",
      "AW-10904266222",
      "G-ESPMIRROR1",
    ]);
    expect(calls().find((c) => c[1] === "page_view")![2]).toMatchObject({
      experiment_slug: "estate-sale-planner",
      send_to: ["G-PROD", "AW-10904266222", "G-ESPMIRROR1"],
    });
  });

  it("sends a preview's page view to the dev property only, whatever the map says", async () => {
    fetchMock.mockImplementation(
      async () =>
        new Response(
          JSON.stringify({ success: true, surfaces: [{ ...MAP.surfaces[0], measurement_id: "G-ESPMIRROR1" }] }),
          { status: 200 },
        ),
    );
    await mount("/estate-sale-planner", "preview");
    await waitFor(() => expect(calls().some((c) => c[1] === "page_view")).toBe(true));
    expect(calls().filter((c) => c[0] === "config").map((c) => c[1])).toEqual(["G-DEV"]);
    expect(calls().find((c) => c[1] === "page_view")![2]).toMatchObject({ send_to: ["G-DEV"] });
  });

  it("still sends the page view, untagged, when the map never comes", async () => {
    fetchMock.mockImplementation(async () => new Response("{}", { status: 503 }));
    await mount("/estate-sale-planner", "production");
    await waitFor(() => expect(calls().some((c) => c[1] === "page_view")).toBe(true));
    expect(calls().find((c) => c[1] === "page_view")![2]).toMatchObject({ surface_type: "hub" });
  });
});
