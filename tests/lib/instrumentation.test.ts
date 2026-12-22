/**
 * instrument-from-day-one, task 3.15: the collector's pure logic. Levels
 * (design D10), the traffic split (D5), slug attribution from EVENTS, the
 * Seed Organizer own-property rule, and the Notion/code mismatch flags
 * (task 1.15). Inline fixtures only; no network.
 */
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { EXPERIMENT_CODE } from "@/lib/instrumentation/code";
import {
  actionRows,
  attributeEvents,
  campaignRows,
  codeSource,
  computeLevel,
  experimentRows,
  hostKind,
  hostRows,
  LABS_DEV_PROPERTY_ID,
  LABS_PROPERTY_ID,
  mirrorProperties,
  trafficBucket,
  windowFor,
  type AdsAction,
  type AdsRead,
  type EventRow,
  type ExperimentCode,
  type LevelInput,
  type PropertyRead,
  type SlugTally,
} from "@/lib/instrumentation/model";
import type { ExperimentFacts, Registry, RegistryAsset } from "@/lib/registry/model";

// --- fixtures -------------------------------------------------------------------------

const SSO_PROPERTY = "383008267";

function exp(slug: string, assets: Partial<RegistryAsset>[] = []): ExperimentFacts {
  return {
    slug,
    name: slug,
    public: true,
    keyUrls: [],
    keywordFamily: [],
    checkpoints: [],
    assets: assets.map((a, i) => ({ row: `${slug} row ${i}`, retired: false, ...a }) as RegistryAsset),
  };
}

const registryOf = (...experiments: ExperimentFacts[]): Registry => ({
  experiments: Object.fromEntries(experiments.map((e) => [e.slug, e])),
});

const KIT: ExperimentCode = {
  slug: "kit",
  events: ["upload_started", "checkout_started", "purchase"],
  gatedConversions: ["AW-1/kitlabel"],
};
const ZONE: ExperimentCode = {
  slug: "zone",
  events: ["upload_started", "waitlist_join"],
  gatedConversions: ["AW-1/zonelabel"],
};
const CODE = [KIT, ZONE];

const REGISTRY = registryOf(
  exp("kit", [
    { hubUse: "Hub route", identifier: "/kit" },
    { hubUse: "Success event", identifier: "purchase" },
    { hubUse: "Ads conversion action", identifier: "111", text: "Kit purchase" },
  ]),
  exp("zone", [{ hubUse: "Hub route", identifier: "/zone" }]),
  exp("seeds", [
    { hubUse: "GA4 property", identifier: SSO_PROPERTY },
    { hubUse: "Success event", identifier: "sign_up" },
    { hubUse: "Ads conversion action", identifier: "333", text: "Sign-up" },
  ]),
  exp("empty"),
);

const row = (event: string, count: number, extra: Partial<EventRow> = {}): EventRow => ({
  host: "labs.beckharrisdesign.com",
  event,
  count,
  keyEvents: 0,
  ...extra,
});

function read(propertyId: string, rows: EventRow[], extra: Partial<PropertyRead> = {}): PropertyRead {
  return { propertyId, labelled: true, rows, keyEvents: { names: [] }, ...extra };
}

const action = (over: Partial<AdsAction> = {}): AdsAction => ({
  id: "111",
  name: "Kit purchase",
  status: "Enabled",
  type: "WEBPAGE",
  primary: true,
  sendTo: "AW-1/kitlabel",
  allTime: 0,
  ...over,
});

const tally = (over: Partial<SlugTally> = {}): SlugTally => ({
  traffic: { visitor: 0, internal: 0, dev: 0, unlabelled: 0 },
  eventsSeen: new Set(),
  slugEventsOffHub: 0,
  ...over,
});

function levelInput(over: Partial<LevelInput> = {}): LevelInput {
  return {
    slug: "kit",
    hubRoutes: ["/kit"],
    tally: tally({ eventsSeen: new Set(["upload_started"]) }),
    code: KIT,
    successEvent: "purchase",
    properties: [read(LABS_PROPERTY_ID, [], { keyEvents: { names: ["purchase"] } })],
    adsActionIds: ["111"],
    ads: { campaigns: [], actions: [action()] },
    ...over,
  };
}

// --- traffic split ------------------------------------------------------------------

describe("traffic split", () => {
  it("keeps visitor, internal, dev and unlabelled apart, and never folds a missing label into visitor", () => {
    expect(trafficBucket("visitor")).toBe("visitor");
    expect(trafficBucket("internal")).toBe("internal");
    expect(trafficBucket("dev")).toBe("dev");
    expect(trafficBucket(undefined)).toBe("unlabelled");
    expect(trafficBucket("something-else")).toBe("unlabelled");

    const { bySlug } = attributeEvents(
      [
        read(LABS_PROPERTY_ID, [
          row("checkout_started", 5, { slug: "kit", traffic: "visitor" }),
          row("checkout_started", 3, { slug: "kit", traffic: "internal" }),
          row("checkout_started", 2, { slug: "kit", traffic: "dev" }),
          row("checkout_started", 7, { slug: "(not set)", traffic: "(not set)" }),
        ]),
      ],
      REGISTRY,
      CODE,
    );
    expect(bySlug.get("kit")!.traffic).toEqual({ visitor: 5, internal: 3, dev: 2, unlabelled: 7 });
  });

  it("splits each host's events the same way in ga_hosts", () => {
    const [host] = hostRows([
      read(LABS_PROPERTY_ID, [
        row("page_view", 10, { traffic: "visitor" }),
        row("checkout_started", 4, { traffic: "internal", keyEvents: 1 }),
        row("page_view", 6, { traffic: "(not set)" }),
      ]),
    ]);
    expect(host).toMatchObject({
      host: "labs.beckharrisdesign.com",
      kind: "production",
      labelled: "yes",
      events: 20,
      custom_events: 4,
      key_events: 1,
      visitor: 10,
      internal: 4,
      dev: 0,
      unlabelled: 6,
    });
  });

  it("tells local and preview hosts from production ones by their shape", () => {
    expect(hostKind("localhost")).toBe("local");
    expect(hostKind("experiment-if1v415vv-katy-beckharrisdes-projects.vercel.app")).toBe("preview deploy");
    expect(hostKind("experiment-git-my-branch-katy-beckharrisdes-projects.vercel.app")).toBe("preview deploy");
    expect(hostKind("etsy-listing-kit.vercel.app")).toBe("production");
    expect(hostKind("simpleseedorganizer.app")).toBe("production");
  });
});

// --- the missing-dimension fallback ---------------------------------------------------

describe("a property read without the labels", () => {
  const unfiltered = read(LABS_PROPERTY_ID, [row("checkout_started", 9), row("page_view", 30)], {
    labelled: false,
    fallbackReason: "experiment_slug or traffic_type isn't a dimension on this property",
  });

  it("counts everything as unlabelled, never as visitor", () => {
    const { bySlug } = attributeEvents([unfiltered], REGISTRY, CODE);
    expect(bySlug.get("kit")!.traffic).toEqual({ visitor: 0, internal: 0, dev: 0, unlabelled: 9 });
    const [host] = hostRows([unfiltered]);
    expect(host).toMatchObject({ visitor: 0, unlabelled: 39 });
    expect(host.labelled).toMatch(/^no: experiment_slug or traffic_type/);
  });

  it("still shows a property that couldn't be read at all", () => {
    const [host] = hostRows([read("408528688", [], { labelled: false, error: "403 PERMISSION_DENIED: gone" })]);
    expect(host).toMatchObject({ host: "(no data)", kind: "none", events: 0 });
    expect(host.labelled).toBe("no: 403 PERMISSION_DENIED: gone");
  });
});

// --- slug attribution ---------------------------------------------------------------------

describe("slug attribution", () => {
  it("uses experiment_slug when the event carried one, over EVENTS membership", () => {
    const { bySlug } = attributeEvents(
      [read(LABS_PROPERTY_ID, [row("upload_started", 4, { slug: "zone", traffic: "visitor" })])],
      REGISTRY,
      CODE,
    );
    expect(bySlug.get("zone")!.traffic.visitor).toBe(4);
    expect(bySlug.has("kit")).toBe(false);
  });

  it("maps an untagged event to the one experiment whose EVENTS lists it", () => {
    const { bySlug } = attributeEvents(
      [read(LABS_PROPERTY_ID, [row("waitlist_join", 2, { traffic: "visitor" }), row("purchase", 1, { traffic: "internal" })])],
      REGISTRY,
      CODE,
    );
    expect(bySlug.get("zone")!.traffic.visitor).toBe(2);
    expect(bySlug.get("kit")!.traffic.internal).toBe(1);
    expect([...bySlug.get("kit")!.eventsSeen]).toEqual(["purchase"]);
  });

  it("counts an untagged event two experiments both define for neither, and says so", () => {
    const { bySlug, ambiguous } = attributeEvents(
      [read(LABS_PROPERTY_ID, [row("upload_started", 6)])],
      REGISTRY,
      CODE,
    );
    expect(bySlug.size).toBe(0);
    expect(ambiguous.get("upload_started")).toEqual({ count: 6, candidates: ["kit", "zone"] });
  });

  it("doesn't count dev events as seen", () => {
    const { bySlug } = attributeEvents(
      [read(LABS_DEV_PROPERTY_ID, [row("waitlist_join", 3, { slug: "zone", traffic: "dev", host: "localhost" })])],
      REGISTRY,
      CODE,
    );
    expect(bySlug.get("zone")!.traffic.dev).toBe(3);
    expect(bySlug.get("zone")!.eventsSeen.size).toBe(0);
    expect(bySlug.get("zone")!.slugEventsOffHub).toBe(0);
  });

  it("counts slug-tagged events off the hub's host as the experiment's own app sending its slug", () => {
    const { bySlug } = attributeEvents(
      [
        read(LABS_PROPERTY_ID, [
          row("page_view", 5, { slug: "empty", traffic: "visitor" }),
          row("page_view", 2, { slug: "empty", traffic: "visitor", host: "empty.example.com" }),
        ]),
      ],
      REGISTRY,
      CODE,
    );
    expect(bySlug.get("empty")!.traffic.visitor).toBe(7);
    expect(bySlug.get("empty")!.slugEventsOffHub).toBe(2);
  });
});

describe("Seed Organizer's own-property rule", () => {
  it("counts an experiment with its own property only from that property", () => {
    const { bySlug, unattributed } = attributeEvents(
      [
        read(SSO_PROPERTY, [
          row("sign_up", 2, { host: "simpleseedorganizer.app", traffic: "visitor" }),
          row("page_view", 40, { host: "simpleseedorganizer.app", traffic: "visitor" }),
        ]),
        // The copy it once also sent to Labs: not counted again.
        read(LABS_PROPERTY_ID, [
          row("sign_up", 2, { host: "simpleseedorganizer.app", traffic: "visitor" }),
          row("sign_up", 1, { host: "simpleseedorganizer.app", slug: "seeds", traffic: "visitor" }),
        ]),
      ],
      REGISTRY,
      CODE,
    );
    expect(bySlug.get("seeds")!.traffic.visitor).toBe(2);
    expect(unattributed).toBe(40 + 2 + 1);
  });

  it("doesn't give another experiment's EVENTS member on an owned property to that experiment", () => {
    const { bySlug } = attributeEvents(
      [read(SSO_PROPERTY, [row("purchase", 3, { host: "simpleseedorganizer.app", traffic: "visitor" })])],
      REGISTRY,
      CODE,
    );
    expect(bySlug.has("kit")).toBe(false);
    expect(bySlug.get("seeds")!.traffic.visitor).toBe(3);
  });
});

// --- mirror properties (property-per-experiment D1) ---------------------------------------

describe("mirror properties", () => {
  const KIT_MIRROR = "600000001";
  const WITH_MIRRORS = registryOf(
    exp("kit", [
      { hubUse: "Hub route", identifier: "/kit" },
      { hubUse: "GA4 mirror property", identifier: KIT_MIRROR, text: "G-KITMIRROR1" },
    ]),
    exp("zone", [
      { hubUse: "Hub route", identifier: "/zone" },
      { hubUse: "GA4 mirror property", identifier: "600000002", text: "G-ZONEOLD001", retired: true },
    ]),
    exp("seeds", [{ hubUse: "GA4 property", identifier: SSO_PROPERTY }]),
  );

  it("lists each experiment's live mirror, and skips retired ones", () => {
    expect(mirrorProperties(WITH_MIRRORS)).toEqual(new Map([["kit", [KIT_MIRROR]]]));
  });

  it("are read for where data comes from, never counted: Labs already has the same events", () => {
    const labs = read(LABS_PROPERTY_ID, [row("checkout_started", 5, { slug: "kit", traffic: "visitor" })]);
    const mirror = read(KIT_MIRROR, [row("checkout_started", 5, { slug: "kit", traffic: "visitor" })]);
    const withMirror = attributeEvents([labs, mirror], WITH_MIRRORS, CODE);
    expect(withMirror.bySlug.get("kit")!.traffic.visitor).toBe(5);
    expect(withMirror.unattributed).toBe(0);
    expect(withMirror).toEqual(attributeEvents([labs], WITH_MIRRORS, CODE));
  });

  it("never treats Labs or an owned property as a mirror, even when a Notion row names it one", () => {
    const clash = registryOf(
      exp("kit", [{ hubUse: "GA4 mirror property", identifier: SSO_PROPERTY, text: "G-WRONGROW01" }]),
      exp("zone", [{ hubUse: "GA4 mirror property", identifier: LABS_PROPERTY_ID, text: "G-WRONGROW02" }]),
      exp("seeds", [{ hubUse: "GA4 property", identifier: SSO_PROPERTY }]),
    );
    expect(mirrorProperties(clash)).toEqual(new Map());
    const owned = read(SSO_PROPERTY, [row("seed_added", 3, { slug: "seeds", traffic: "visitor" })]);
    expect(attributeEvents([owned], clash, CODE).bySlug.get("seeds")!.traffic.visitor).toBe(3);
  });

  it("marks a mirror's host rows with the experiment it mirrors, and no other property's", () => {
    const rows = hostRows(
      [
        read(LABS_PROPERTY_ID, [row("page_view", 4, { traffic: "visitor" })]),
        read(KIT_MIRROR, [row("page_view", 4, { traffic: "visitor" })]),
        read(SSO_PROPERTY, [row("page_view", 9, { host: "simpleseedorganizer.app", traffic: "visitor" })]),
      ],
      mirrorProperties(WITH_MIRRORS),
    );
    expect(rows.map((r) => [r.property_id, r.mirror_of])).toEqual([
      [LABS_PROPERTY_ID, ""],
      [KIT_MIRROR, "kit"],
      [SSO_PROPERTY, ""],
    ]);
  });
});

// --- levels (D10) ---------------------------------------------------------------------------

describe("levels", () => {
  it("is 0 with 'no route' when nothing is wired", () => {
    const r = computeLevel(
      levelInput({ slug: "empty", hubRoutes: [], tally: undefined, code: undefined, successEvent: undefined, adsActionIds: [] }),
    );
    expect(r.level).toBe(0);
    expect(r.gap).toMatch(/^no route/);
    expect(r.mismatches).toEqual([]);
  });

  it("meets rung 0 with a route, or with slug events from its own app", () => {
    const routed = computeLevel(levelInput({ code: undefined, successEvent: undefined }));
    expect(routed.level).toBe(0);
    expect(routed.gap).toMatch(/level 1 needs lib\/<slug>\/analytics.ts exporting EVENTS/);

    const ownApp = computeLevel(levelInput({ hubRoutes: [], tally: tally({ slugEventsOffHub: 3 }), code: undefined }));
    expect(ownApp.gap).not.toMatch(/^no route/);
  });

  it("stays at 0 when EVENTS exists but none was seen", () => {
    const r = computeLevel(levelInput({ tally: tally() }));
    expect(r.level).toBe(0);
    expect(r.gap).toBe("level 1 needs one of its 3 EVENTS seen in 60 days (none seen)");
  });

  it("is 1 with a seen event and no Success event row", () => {
    const r = computeLevel(levelInput({ successEvent: undefined }));
    expect(r.level).toBe(1);
    expect(r.gap).toMatch(/Success event row/);
  });

  it("is 2 when the success event is in EVENTS and the Admin API lists it as a key event", () => {
    const r = computeLevel(levelInput({ adsActionIds: [] }));
    expect(r.level).toBe(2);
    expect(r.keyEventCheck).toBe(`Admin API key events on ${LABS_PROPERTY_ID}`);
    expect(r.gap).toMatch(/Ads conversion action row/);
  });

  it("falls back to 'recorded key events in 60 days' when the Admin API errors, and says so", () => {
    const fallback = (rows: EventRow[]) =>
      levelInput({ properties: [read(LABS_PROPERTY_ID, rows, { keyEvents: { error: "403 SERVICE_DISABLED: off" } })] });

    const yes = computeLevel(fallback([row("purchase", 2, { keyEvents: 2 })]));
    expect(yes.level).toBe(3);
    expect(yes.keyEventCheck).toMatch(/^fallback on 506820302: "purchase" recorded key events in 60 days, because the Admin API answered: 403/);

    const no = computeLevel(fallback([row("purchase", 2, { keyEvents: 0 })]));
    expect(no.level).toBe(1);
    expect(no.mismatches).toEqual([
      '"purchase" recorded no key events on property 506820302 in 60 days (Admin API unavailable, so this is the fallback check)',
    ]);
  });

  it("is 3 with an enabled Ads conversion action row sent through the gate", () => {
    const r = computeLevel(levelInput());
    expect(r).toMatchObject({ level: 3, gap: "top level", mismatches: [] });
  });

  it("stays at 2 when the action isn't gated, isn't enabled, or Ads couldn't be read", () => {
    const notGated = computeLevel(levelInput({ ads: { campaigns: [], actions: [action({ sendTo: "AW-1/other" })] } }));
    expect(notGated.level).toBe(2);
    expect(notGated.gap).toMatch(/isn't sent through sendAdsConversion/);

    const removed = computeLevel(levelInput({ ads: { campaigns: [], actions: [action({ status: "Removed" })] } }));
    expect(removed.level).toBe(2);
    expect(removed.gap).toMatch(/is removed in Ads/);

    const unread = computeLevel(levelInput({ ads: { error: "401 unauthenticated" } }));
    expect(unread.level).toBe(2);
    expect(unread.gap).toMatch(/Ads couldn't be read/);
  });

  it("doesn't count a retired Hub route", () => {
    const rows = experimentRows({
      registry: registryOf(exp("old", [{ hubUse: "Hub route", identifier: "/old", retired: true }])),
      code: [],
      reads: [],
      attribution: attributeEvents([], REGISTRY, CODE),
      ads: { campaigns: [], actions: [] },
    });
    expect(rows[0]).toMatchObject({ level: 0, hub_routes: "" });
    expect(rows[0].level_gap).toMatch(/^no route/);
  });
});

describe("Notion and code mismatches (task 1.15)", () => {
  it("flags a success event the code doesn't define, and drops to the rung below", () => {
    const r = computeLevel(levelInput({ successEvent: "checkout_done" }));
    expect(r.level).toBe(1);
    expect(r.mismatches).toContain(`Success event "checkout_done" isn't in kit's EVENTS`);
    expect(r.gap).toMatch(/^level 2 needs: Success event "checkout_done" isn't in kit's EVENTS/);
  });

  it("flags a success event Analytics doesn't list as a key event", () => {
    const r = computeLevel(levelInput({ properties: [read(LABS_PROPERTY_ID, [], { keyEvents: { names: ["checkout_started"] } })] }));
    expect(r.level).toBe(1);
    expect(r.mismatches).toEqual([`Analytics doesn't list "purchase" as a key event on property ${LABS_PROPERTY_ID}`]);
  });

  it("says why level 2 is out of reach when no GA4 property could be read", () => {
    const r = computeLevel(levelInput({ properties: [] }));
    expect(r.level).toBe(1);
    expect(r.mismatches).toEqual([]);
    expect(r.gap).toBe(`level 2 needs "purchase" confirmed as a key event, which couldn't be checked: no GA4 property read`);
  });

  it("flags a success event for an experiment with no EVENTS export at all", () => {
    const r = computeLevel(levelInput({ slug: "seeds", hubRoutes: [], code: undefined, successEvent: "sign_up" }));
    expect(r.mismatches[0]).toBe(`Success event "sign_up" is in Notion, but the code exports no EVENTS for seeds`);
  });
});

// --- the experiments file end to end ------------------------------------------------------------

describe("experimentRows", () => {
  it("gives every Notion experiment a level, its gap and its traffic split", () => {
    const reads = [
      read(LABS_PROPERTY_ID, [
        row("purchase", 2, { slug: "kit", traffic: "visitor" }),
        row("purchase", 1, { slug: "kit", traffic: "internal" }),
      ], { keyEvents: { names: ["purchase"] } }),
      read(SSO_PROPERTY, [row("sign_up", 4, { host: "simpleseedorganizer.app", traffic: "visitor" })], {
        keyEvents: { names: ["sign_up"] },
      }),
    ];
    const ads: AdsRead = {
      campaigns: [
        { id: "9", name: "kit-burst1", status: "Enabled", start: "2026-12-01 00:00:00", impressions: 10, clicks: 2, cost: 5.25, conversions: 0, allConversions: 1 },
      ],
      actions: [action(), action({ id: "333", name: "Sign-up", sendTo: "AW-1/signup" })],
    };
    const rows = experimentRows({ registry: REGISTRY, code: CODE, reads, attribution: attributeEvents(reads, REGISTRY, CODE), ads });
    const by = Object.fromEntries(rows.map((r) => [r.slug, r]));

    expect(rows.map((r) => r.slug)).toEqual(["kit", "empty", "seeds", "zone"]);
    expect(by.kit).toMatchObject({
      level: 3,
      level_name: "3 Paid",
      events_60d_visitor: 2,
      events_60d_internal: 1,
      events_seen_60d: "1 of 3",
      success_event: "purchase",
      ads_action: "Kit purchase",
      campaigns: 1,
      ad_spend_usd: 5.25,
    });
    expect(by.seeds).toMatchObject({ level: 0, ga_properties: SSO_PROPERTY, events_60d_visitor: 4, events_defined: "none" });
    expect(by.seeds.mismatches).toMatch(/code exports no EVENTS for seeds/);
    expect(by.zone).toMatchObject({ level: 0, level_gap: "level 1 needs one of its 2 EVENTS seen in 60 days (none seen)" });
    expect(by.empty.level_gap).toMatch(/^no route/);
  });

  // property-per-experiment, task 3.9 (design D1, D5).
  it("links each experiment's own property, while a mirror's counts and level stay on Labs", () => {
    const MIRROR = "600000001";
    const registry = registryOf(
      exp("kit", [
        { hubUse: "Hub route", identifier: "/kit" },
        { hubUse: "Success event", identifier: "purchase" },
        { hubUse: "GA4 mirror property", identifier: MIRROR, text: "G-KITMIRROR1" },
      ]),
      exp("seeds", [{ hubUse: "GA4 property", identifier: SSO_PROPERTY }]),
      exp("zone", [
        { hubUse: "Hub route", identifier: "/zone" },
        { hubUse: "GA4 mirror property", identifier: "600000002", text: "G-ZONEOLD001", retired: true },
      ]),
    );
    const reads = [
      read(LABS_PROPERTY_ID, [row("purchase", 2, { slug: "kit", traffic: "visitor" })], { keyEvents: { names: ["purchase"] } }),
      // The mirror starts empty; it must not take over kit's counts or key-event check.
      read(MIRROR, [], { keyEvents: { names: [] } }),
    ];
    const rows = experimentRows({
      registry,
      code: CODE,
      reads,
      attribution: attributeEvents(reads, registry, CODE),
      ads: { campaigns: [], actions: [] },
    });
    const by = Object.fromEntries(rows.map((r) => [r.slug, r]));

    expect(by.kit).toMatchObject({
      level: 2,
      events_60d_visitor: 2,
      analytics_url: "https://analytics.google.com/analytics/web/#/p600000001/reports/intelligenthome",
    });
    expect(by.seeds.analytics_url).toBe(`https://analytics.google.com/analytics/web/#/p${SSO_PROPERTY}/reports/intelligenthome`);
    expect(by.zone.analytics_url).toBe("");
  });
});

// --- Ads files ----------------------------------------------------------------------------------

describe("Ads rows", () => {
  it("maps actions to experiments through Notion rows, and says whether each is gated", () => {
    const rows = actionRows(
      [action(), action({ id: "333", name: "Sign-up", sendTo: "AW-1/signup" }), action({ id: "999", name: "Old", status: "Removed", sendTo: null })],
      REGISTRY,
      CODE,
    );
    expect(rows.map((r) => [r.action, r.experiment, r.gated])).toEqual([
      ["Kit purchase", "kit", "yes"],
      ["Sign-up", "seeds", "no"],
      ["Old", "none", "n/a"],
    ]);
  });

  it("maps campaigns by their Ads campaign row, else by the naming convention", () => {
    const registry = registryOf(
      ...Object.values(REGISTRY.experiments),
      exp("named", [{ hubUse: "Ads campaign", identifier: "42", text: "Hand-made campaign" }]),
    );
    const base = { status: "ENABLED", impressions: 0, clicks: 0, cost: 0, conversions: 0, allConversions: 0 };
    const rows = campaignRows(
      [
        { ...base, id: "42", name: "Hand-made campaign", start: "2026-11-01" },
        { ...base, id: "43", name: "kit-burst2", start: "2026-12-02" },
        { ...base, id: "44", name: "SSO-validation-phase1", start: "2025-12-16" },
        { ...base, id: "45", name: "Something else", start: "2025-01-01" },
      ],
      registry,
    );
    expect(rows.map((r) => [r.campaign, r.experiment, r.status])).toEqual([
      ["kit-burst2", "kit", "Enabled"],
      ["Hand-made campaign", "named", "Enabled"],
      ["SSO-validation-phase1", "legacy", "Enabled"],
      ["Something else", "unattributed", "Enabled"],
    ]);
  });
});

// --- the real code contract ----------------------------------------------------------------------

describe("EXPERIMENT_CODE", () => {
  it("reads each experiment's own event list", () => {
    expect(EXPERIMENT_CODE.map((c) => c.slug)).toEqual([
      "etsy-listing-kit",
      "landing-zone",
      "estate-sale-planner",
      "simple-seed-organizer",
      "best-day-ever",
      "image-dithering",
      "peace-love-and-compost",
    ]);
    const events = (slug: string) => EXPERIMENT_CODE.find((c) => c.slug === slug)!.events;
    expect(events("etsy-listing-kit")).toContain("purchase");
    expect(events("landing-zone")).toContain("waitlist_join");
    expect(events("estate-sale-planner").every((e) => e.startsWith("esp_"))).toBe(true);
    expect(events("simple-seed-organizer")).toEqual(expect.arrayContaining(["sign_up", "seed_added"]));
    expect(events("best-day-ever").every((e) => e.startsWith("bde_waitlist_"))).toBe(true);
    expect(events("image-dithering")).toEqual(["png_downloaded", "dxf_downloaded"]);
    expect(events("peace-love-and-compost")).toEqual(["plc_simple_seed_click"]);
  });

  it("names a file that exists for every experiment's events", () => {
    for (const c of EXPERIMENT_CODE) expect(existsSync(codeSource(c)), codeSource(c)).toBe(true);
  });

  it("lists only events Seed Organizer's code sends", () => {
    // trackEvent takes only EVENTS names (a type error otherwise); this checks the other way.
    const sends = readFileSync("experiments/simple-seed-organizer/prototype/app/lib/analytics.ts", "utf8");
    for (const event of EXPERIMENT_CODE.find((c) => c.slug === "simple-seed-organizer")!.events) {
      expect(sends).toContain(`"${event}"`);
    }
  });

  it("gives the three off-hub experiments event names no other experiment uses", () => {
    for (const slug of ["best-day-ever", "image-dithering", "peace-love-and-compost"]) {
      const own = EXPERIMENT_CODE.find((c) => c.slug === slug)!.events;
      const others = EXPERIMENT_CODE.filter((c) => c.slug !== slug).flatMap((c) => c.events);
      expect(own.filter((e) => others.includes(e))).toEqual([]);
    }
  });

  it("lists only send_to values the code really passes to sendAdsConversion", () => {
    const elk = readFileSync("lib/etsy-listing-kit/analytics.ts", "utf8");
    const lz = readFileSync("lib/landing-zone/waitlist.ts", "utf8");
    expect(elk).toMatch(/sendAdsConversion\(ADS_CONVERSION_PURCHASE\b/);
    expect(elk).toMatch(/sendAdsConversion\(ADS_CONVERSION_CHECKOUT_STARTED\b/);
    const sso = readFileSync("experiments/simple-seed-organizer/prototype/app/lib/analytics.ts", "utf8");
    expect(lz).toMatch(/sendAdsConversion\(ADS_CONVERSION_WAITLIST\b/);
    expect(sso).toMatch(/sendAdsConversion\(ADS_CONVERSION_SIGN_UP\b/);
    // Peace Love & Compost's WordPress plugin has its own visitor-only sender,
    // covered in tests/experiments/plc-analytics.test.ts.
    const plc = readFileSync("sites/peaceloveandcompost/plc-site-fixes/plc-site-fixes.php", "utf8");
    expect(plc).toMatch(/if \(visitor\) gtag\('event', 'conversion', \{ send_to: ads\.sendTo/);
    expect(EXPERIMENT_CODE.flatMap((c) => c.gatedConversions)).toHaveLength(5);
  });
});

describe("windowFor", () => {
  it("covers 60 calendar days ending on the read date in Chicago", () => {
    // 03:00 UTC on Dec 6 is still Dec 5 in Chicago; Oct 7 to Dec 5 inclusive is 60 days.
    expect(windowFor(new Date("2026-12-06T03:00:00Z"))).toEqual({ from: "2026-10-07", to: "2026-12-05" });
  });
});
