import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  buildPageViewPayload,
  getAnalyticsDataset,
  resolveSurface,
  sendAdsConversion,
  setSurfaceMap,
  trackEvent,
  trackPageView,
  type Surface,
} from "@/lib/analytics/ga";
import { TRAFFIC_COOKIE } from "@/lib/analytics/traffic";

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
  }
}

describe("analytics helpers", () => {
  beforeEach(() => {
    vi.unstubAllGlobals();
    document.title = "BHD Labs";
  });

  it("builds a page view payload from the browser location", () => {
    const payload = buildPageViewPayload("/experiments/seed-finder");

    expect(payload.page_path).toBe("/experiments/seed-finder");
    expect(payload.page_location).toBe(
      "http://localhost:3000/experiments/seed-finder",
    );
    expect(payload.page_title).toBe("BHD Labs");
  });

  // The surface map comes from Notion through /api/analytics/surfaces (design D8).
  const MAP: Surface[] = [
    { prefix: "/etsy-listing-kit", slug: "etsy-listing-kit", name: "Etsy Listing Kit", surface_type: "landing" },
    { prefix: "/pdf-to-calendar", slug: "landing-zone", name: "Landing Zone", surface_type: "landing" },
    { prefix: "/experiments/landing-zone", slug: "landing-zone", name: "Landing Zone", surface_type: "hub" },
    { prefix: "/estate-sale-planner", slug: "estate-sale-planner", name: "Estate Sale Planner", surface_type: "landing" },
  ];

  it("tags hub paths, and every path before the map arrives, as the hub surface", () => {
    expect(resolveSurface("/", MAP)).toEqual({ surface_name: "BHD Labs", surface_type: "hub" });
    expect(resolveSurface("/workflow", MAP).surface_type).toBe("hub");
    expect(resolveSurface("/etsy-listing-kit", [])).toEqual({ surface_name: "BHD Labs", surface_type: "hub" });
  });

  it("tags a route from the map with its experiment, query string ignored", () => {
    for (const path of ["/etsy-listing-kit", "/etsy-listing-kit/result", "/etsy-listing-kit?gclid=abc123"]) {
      expect(resolveSurface(path, MAP)).toEqual({
        surface_name: "Etsy Listing Kit",
        surface_type: "landing",
        experiment_slug: "etsy-listing-kit",
      });
    }
  });

  it("tags a route that exists only in the map (3.10)", () => {
    // Estate Sale Planner was never on the old hardcoded list.
    expect(resolveSurface("/estate-sale-planner/sale/abc", MAP).experiment_slug).toBe("estate-sale-planner");
  });

  it("tags an experiment's detail page as hub traffic for that experiment", () => {
    expect(resolveSurface("/experiments/landing-zone", MAP)).toEqual({
      surface_name: "Landing Zone",
      surface_type: "hub",
      experiment_slug: "landing-zone",
    });
  });

  it("does not match a path that merely starts with the same characters", () => {
    expect(resolveSurface("/etsy-listing-kit-manager", MAP).surface_type).toBe("hub");
    expect(resolveSurface("/pdf-to-calendar-old", MAP).experiment_slug).toBeUndefined();
  });

  it("lets the longest prefix win", () => {
    const nested: Surface[] = [
      ...MAP,
      { prefix: "/etsy-listing-kit/order", slug: "elk-orders", name: "Orders", surface_type: "landing" },
    ];
    expect(resolveSurface("/etsy-listing-kit/order/1", nested).experiment_slug).toBe("elk-orders");
  });

  it("carries the surface into the page view payload", () => {
    setSurfaceMap(MAP);
    const payload = buildPageViewPayload("/etsy-listing-kit?gclid=abc123");

    expect(payload.surface_name).toBe("Etsy Listing Kit");
    expect(payload.experiment_slug).toBe("etsy-listing-kit");
    expect(payload.page_path).toBe("/etsy-listing-kit?gclid=abc123");
    setSurfaceMap([]);
  });

  it("passes events through to gtag when available", () => {
    const gtag = vi.fn<(...args: unknown[]) => void>();
    vi.stubGlobal("window", { gtag });

    trackEvent("experiment_click", { experiment_slug: "seed-finder" });

    expect(gtag).toHaveBeenCalledWith("event", "experiment_click", {
      experiment_slug: "seed-finder",
    });
  });

  it("sends page_view through gtag when available", () => {
    const gtag = vi.fn<(...args: unknown[]) => void>();
    vi.stubGlobal("window", { gtag });

    trackPageView({ page_path: "/workflow" });

    expect(gtag).toHaveBeenCalledWith("event", "page_view", {
      page_path: "/workflow",
    });
  });

  it("extracts tracking metadata from analytics data attributes", () => {
    const anchor = document.createElement("a");
    anchor.dataset.analyticsEvent = "nav_click";
    anchor.dataset.analyticsSurfaceType = "hub";
    anchor.dataset.analyticsSurfaceName = "header";
    anchor.dataset.analyticsTargetPath = "/workflow";

    expect(getAnalyticsDataset(anchor)).toEqual({
      analyticsEvent: "nav_click",
      analyticsSurfaceType: "hub",
      analyticsSurfaceName: "header",
      analyticsTargetPath: "/workflow",
    });
  });
});

describe("sendAdsConversion (design D7: only strangers' conversions reach Ads)", () => {
  const SEND_TO = "AW-10904266222/abc";
  let gtag: ReturnType<typeof vi.fn<(...args: unknown[]) => void>>;

  beforeEach(() => {
    gtag = vi.fn<(...args: unknown[]) => void>();
    window.gtag = gtag;
    document.cookie = `${TRAFFIC_COOKIE}=; max-age=0; path=/`;
    window.sessionStorage.clear();
    window.history.replaceState(null, "", "/");
  });

  afterEach(() => {
    delete window.gtag;
    vi.unstubAllEnvs();
    document.cookie = `${TRAFFIC_COOKIE}=; max-age=0; path=/`;
  });

  it("sends a visitor's conversion once", () => {
    vi.stubEnv("NEXT_PUBLIC_VERCEL_ENV", "production");
    sendAdsConversion(SEND_TO, { value: 3, currency: "USD" });
    expect(gtag.mock.calls).toEqual([["event", "conversion", { send_to: SEND_TO, value: 3, currency: "USD" }]]);
  });

  it("sends nothing for a marked browser", () => {
    vi.stubEnv("NEXT_PUBLIC_VERCEL_ENV", "production");
    document.cookie = `${TRAFFIC_COOKIE}=internal; path=/`;
    sendAdsConversion(SEND_TO);
    expect(gtag).not.toHaveBeenCalled();
  });

  it("sends nothing off production", () => {
    vi.stubEnv("NEXT_PUBLIC_VERCEL_ENV", "preview");
    sendAdsConversion(SEND_TO);
    expect(gtag).not.toHaveBeenCalled();
  });

  it("sends for a marked browser walking the funnel with ?as=visitor", () => {
    vi.stubEnv("NEXT_PUBLIC_VERCEL_ENV", "production");
    document.cookie = `${TRAFFIC_COOKIE}=internal; path=/`;
    window.history.replaceState(null, "", "/pdf-to-calendar?as=visitor");
    sendAdsConversion(SEND_TO);
    expect(gtag).toHaveBeenCalledTimes(1);
  });

  it("no-ops when gtag is not loaded", () => {
    vi.stubEnv("NEXT_PUBLIC_VERCEL_ENV", "production");
    delete window.gtag;
    expect(() => sendAdsConversion(SEND_TO)).not.toThrow();
  });
});
