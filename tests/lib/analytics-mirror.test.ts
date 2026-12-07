/**
 * property-per-experiment, tasks 3.2–3.5 (design D2): every hub event names
 * where it goes. Labs always, Ads in production, and in production the mirror
 * property of the experiment the event belongs to, never another's.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  flushPendingEvents,
  GOOGLE_ADS_ID,
  resetMirrorsForTests,
  resolveMirror,
  routingFor,
  setMapSettled,
  setRouting,
  setSurfaceMap,
  trackEvent,
  trackPageView,
  type Surface,
} from "@/lib/analytics/ga";
import { surfacesFrom } from "@/lib/analytics/surfaces";
import type { ExperimentFacts, Registry, RegistryAsset } from "@/lib/registry/model";

const LABS = "G-120M120GDY";
const DEV = "G-4P9SE74BPG";
const ESP_MIRROR = "G-ESPMIRROR1";
const KIT_MIRROR = "G-KITMIRROR1";

const MAP: Surface[] = [
  { prefix: "/estate-sale-planner", slug: "estate-sale-planner", name: "Estate Sale Planner", surface_type: "landing", measurement_id: ESP_MIRROR },
  { prefix: "/etsy-listing-kit", slug: "etsy-listing-kit", name: "Etsy Listing Kit", surface_type: "landing", measurement_id: KIT_MIRROR },
  { prefix: "/landing-zone", slug: "landing-zone", name: "Landing Zone", surface_type: "landing" },
];

type Call = unknown[];
const events = (calls: Call[]) => calls.filter((c) => c[0] === "event");
const configs = (calls: Call[]) => calls.filter((c) => c[0] === "config");
const sendTo = (call: Call) => (call[2] as { send_to?: string[] }).send_to;

function experiment(slug: string, name: string, assets: Partial<RegistryAsset>[], isPublic = true): ExperimentFacts {
  return {
    slug,
    name,
    public: isPublic,
    keyUrls: [],
    keywordFamily: [],
    checkpoints: [],
    assets: assets.map((a) => ({ row: `${name} row`, retired: false, hubUse: "Hub route", ...a }) as RegistryAsset),
  };
}

describe("the surface map carries each experiment's mirror (3.2)", () => {
  const registry: Registry = {
    experiments: {
      "estate-sale-planner": experiment("estate-sale-planner", "Estate Sale Planner", [
        { hubUse: "Hub route", identifier: "/estate-sale-planner" },
        { hubUse: "GA4 mirror property", identifier: "512345678", text: ESP_MIRROR },
      ]),
      "landing-zone": experiment("landing-zone", "Landing Zone", [{ hubUse: "Hub route", identifier: "/landing-zone" }]),
      secret: experiment(
        "secret",
        "Secret",
        [
          { hubUse: "Hub route", identifier: "/secret" },
          { hubUse: "GA4 mirror property", identifier: "512345670", text: "G-SECRET0001" },
        ],
        false,
      ),
      retired: experiment("retired", "Retired", [
        { hubUse: "Hub route", identifier: "/retired" },
        { hubUse: "GA4 mirror property", identifier: "512345671", text: "G-RETIRED001", retired: true },
      ]),
    },
  };
  const surfaces = surfacesFrom(registry);
  const at = (prefix: string) => surfaces.find((s) => s.prefix === prefix);

  it("gives a route with a mirror that mirror's measurement ID, on its detail page too", () => {
    expect(at("/estate-sale-planner")?.measurement_id).toBe(ESP_MIRROR);
    expect(at("/experiments/estate-sale-planner")?.measurement_id).toBe(ESP_MIRROR);
  });

  it("gives a route without a mirror none", () => {
    expect(at("/landing-zone")).toBeDefined();
    expect(at("/landing-zone")?.measurement_id).toBeUndefined();
  });

  it("keeps a private experiment's route, with its mirror, and still leaves out its detail page", () => {
    expect(at("/secret")?.measurement_id).toBe("G-SECRET0001");
    expect(at("/experiments/secret")).toBeUndefined();
  });

  it("ignores a retired mirror", () => {
    expect(at("/retired")?.measurement_id).toBeUndefined();
  });

  it("resolves a mirror by slug first, then by path", () => {
    expect(resolveMirror({ experiment_slug: "etsy-listing-kit" }, "/estate-sale-planner", MAP)).toBe(KIT_MIRROR);
    expect(resolveMirror({}, "/estate-sale-planner/new", MAP)).toBe(ESP_MIRROR);
    expect(resolveMirror({ experiment_slug: "landing-zone" }, "/estate-sale-planner", MAP)).toBeUndefined();
    expect(resolveMirror({}, "/about", MAP)).toBeUndefined();
  });
});

describe("routing for a deploy (3.3)", () => {
  it("sends production to Labs and Ads, with mirrors on", () => {
    expect(routingFor("production", LABS)).toEqual({ base: [LABS, GOOGLE_ADS_ID], mirrors: true });
  });

  it("sends a preview or localhost to Labs (dev) only: no mirror, no Ads", () => {
    expect(routingFor("preview", DEV)).toEqual({ base: [DEV], mirrors: false });
    expect(routingFor(undefined, DEV)).toEqual({ base: [DEV], mirrors: false });
  });
});

describe("each hub event names its destinations (3.3–3.5)", () => {
  let gtag: ReturnType<typeof vi.fn<(...args: unknown[]) => void>>;

  beforeEach(() => {
    gtag = vi.fn<(...args: unknown[]) => void>();
    setSurfaceMap(MAP);
  });

  afterEach(() => {
    delete window.gtag;
    setRouting(null);
    setMapSettled(false);
    resetMirrorsForTests();
    flushPendingEvents();
    setSurfaceMap([]);
    window.history.replaceState(null, "", "/");
  });

  function production() {
    window.gtag = gtag;
    setRouting(routingFor("production", LABS));
    setMapSettled(true);
  }

  it("sends to Labs and Ads alone when the map is empty", () => {
    setSurfaceMap([]);
    production();
    window.history.replaceState(null, "", "/estate-sale-planner");
    trackPageView("/estate-sale-planner");
    expect(sendTo(events(gtag.mock.calls)[0])).toEqual([LABS, GOOGLE_ADS_ID]);
  });

  it("sends a route without a mirror to Labs and Ads", () => {
    production();
    window.history.replaceState(null, "", "/landing-zone");
    trackPageView("/landing-zone");
    expect(sendTo(events(gtag.mock.calls)[0])).toEqual([LABS, GOOGLE_ADS_ID]);
    expect(configs(gtag.mock.calls)).toEqual([]);
  });

  it("adds the route's mirror, configured once with no page view of its own", () => {
    production();
    window.history.replaceState(null, "", "/estate-sale-planner");
    trackPageView("/estate-sale-planner");
    trackEvent("esp_menu_open", { experiment_slug: "estate-sale-planner" });
    expect(events(gtag.mock.calls).map(sendTo)).toEqual([
      [LABS, GOOGLE_ADS_ID, ESP_MIRROR],
      [LABS, GOOGLE_ADS_ID, ESP_MIRROR],
    ]);
    expect(configs(gtag.mock.calls)).toEqual([["config", ESP_MIRROR, { send_page_view: false }]]);
  });

  it("routes a slug-tagged event by its slug, even off its own route", () => {
    production();
    window.history.replaceState(null, "", "/about");
    trackEvent("elk_checkout_started", { experiment_slug: "etsy-listing-kit" });
    expect(sendTo(events(gtag.mock.calls)[0])).toEqual([LABS, GOOGLE_ADS_ID, KIT_MIRROR]);
  });

  it("never names Estate Sale Planner's property after moving to Etsy Listing Kit in the same tab", () => {
    production();
    window.history.replaceState(null, "", "/estate-sale-planner");
    trackPageView("/estate-sale-planner");
    window.history.replaceState(null, "", "/etsy-listing-kit");
    trackPageView("/etsy-listing-kit");
    trackEvent("elk_upload_started", { experiment_slug: "etsy-listing-kit" });
    trackEvent("scroll_cta_seen");

    const afterMove = events(gtag.mock.calls).slice(1);
    expect(afterMove).toHaveLength(3);
    for (const call of afterMove) {
      expect(sendTo(call)).toEqual([LABS, GOOGLE_ADS_ID, KIT_MIRROR]);
      expect(sendTo(call)).not.toContain(ESP_MIRROR);
    }
  });

  it("sends a preview's events to Labs (dev) only", () => {
    window.gtag = gtag;
    setRouting(routingFor("preview", DEV));
    window.history.replaceState(null, "", "/estate-sale-planner");
    trackPageView("/estate-sale-planner");
    expect(sendTo(events(gtag.mock.calls)[0])).toEqual([DEV]);
    expect(configs(gtag.mock.calls)).toEqual([]);
  });

  it("holds production events until the map settles, then routes them to their mirror", () => {
    window.gtag = gtag;
    setRouting(routingFor("production", LABS));
    window.history.replaceState(null, "", "/estate-sale-planner");
    trackEvent("esp_start", { experiment_slug: "estate-sale-planner" });
    expect(events(gtag.mock.calls)).toEqual([]);

    setMapSettled(true);
    flushPendingEvents();
    expect(events(gtag.mock.calls).map(sendTo)).toEqual([[LABS, GOOGLE_ADS_ID, ESP_MIRROR]]);
  });

  it("routes an event queued before the tag started, once flushed", () => {
    window.history.replaceState(null, "", "/estate-sale-planner");
    trackEvent("esp_start", { experiment_slug: "estate-sale-planner" });
    production();
    flushPendingEvents();
    expect(events(gtag.mock.calls).map(sendTo)).toEqual([[LABS, GOOGLE_ADS_ID, ESP_MIRROR]]);
  });

  it("routes a held event with no slug by the route it was fired on, after the tab moves", () => {
    window.gtag = gtag;
    setRouting(routingFor("production", LABS));
    window.history.replaceState(null, "", "/estate-sale-planner");
    trackEvent("scroll_cta_seen");
    window.history.replaceState(null, "", "/etsy-listing-kit");

    setMapSettled(true);
    flushPendingEvents();
    expect(events(gtag.mock.calls).map(sendTo)).toEqual([[LABS, GOOGLE_ADS_ID, ESP_MIRROR]]);
  });
});
