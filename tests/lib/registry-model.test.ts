/**
 * notion-only-registry, task 3.1: turning Notion rows into the registry, the
 * format checks that refuse a mistyped row by name (design Risks), and the
 * adapters that give readers today's shapes (design D3).
 */
import { describe, expect, it } from "vitest";
import {
  isNotionRow,
  parseRegistry,
  RegistryFormatError,
  toAds,
  toLinkExtras,
  toOrganic,
  VERCEL_TEAM_ID,
  type NotionRow,
  type RawRegistry,
} from "@/lib/registry/model";

const nameOf = (r: NotionRow): string => {
  const title = r.properties?.Name?.title;
  return Array.isArray(title) ? String(title[0]?.plain_text ?? "") : "";
};

// --- Notion property builders ------------------------------------------------

const title = (s: string) => ({ title: [{ plain_text: s }] });
const text = (s?: string) => ({ rich_text: s ? [{ plain_text: s }] : [] });
const select = (s?: string) => ({ select: s ? { name: s } : null });
const date = (s?: string) => ({ date: s ? { start: s } : null });
const url = (s?: string) => ({ url: s ?? null });
const multi = (...names: string[]) => ({ multi_select: names.map((name) => ({ name })) });
const relation = (...ids: string[]) => ({ relation: ids.map((id) => ({ id })) });

const DITHER = "429b908d-7b37-8110-968e-d91051fc5746";
const SSO = "399b908d-7b37-8066-856e-e828e8301f9f";
const PLC = "40eb908d-7b37-8132-b9fb-ce69fb472cd0";
const MVDS = "399b908d-7b37-80f4-ae7d-dc8e189e0320";
const KIT = "3c3b908d-7b37-8138-ae0c-c3bc31c19840";

function experiment(id: string, slug: string, props: Record<string, unknown> = {}) {
  return {
    id,
    properties: { Name: title(slug), repo: text(slug), Public: { checkbox: true }, ...props },
  };
}

interface AssetFields {
  identifier?: string;
  url?: string;
  provider?: string;
  text?: string;
  readiness?: string;
  retiredOn?: string;
}

let assetCount = 0;
function asset(name: string, hubUse: string, product: string | null, f: AssetFields = {}) {
  assetCount += 1;
  return {
    id: `asset-${assetCount}`,
    properties: {
      Name: title(name),
      "Hub use": select(hubUse),
      Product: product ? relation(product) : relation(),
      "Resource identifier": text(f.identifier),
      URL: url(f.url),
      Provider: text(f.provider),
      Text: text(f.text),
      Readiness: select(f.readiness ?? "Ready"),
      "Retired on": date(f.retiredOn),
    },
  };
}

function checkpoint(name: string, day: string, exp: string) {
  return { id: `cp-${name}`, properties: { Name: title(name), Date: date(day), Experiment: relation(exp) } };
}

/** The rows written in task 2.3, as Notion returns them. */
function liveRows(): RawRegistry {
  return {
    experiments: [
      experiment(DITHER, "image-dithering", {
        "Day 0": date("2026-11-12"),
        "Key URLs": text("https://dither.beckharrisdesign.com/\nhttps://dither.beckharrisdesign.com/wood/"),
        "Keyword family": multi("image dithering", "dither effect"),
      }),
      experiment(SSO, "simple-seed-organizer", { "Key URLs": text("https://simpleseedorganizer.app") }),
      experiment(PLC, "peace-love-and-compost"),
      experiment(MVDS, "mvds"),
      experiment(KIT, "etsy-listing-kit"),
      // A row with no slug is not an experiment the hub can address.
      { id: "no-slug", properties: { Name: title("Snap Issue (old)"), repo: text("") } },
    ],
    assets: [
      asset("Dither · Search Console", "Search Console property", DITHER, {
        identifier: "https://dither.beckharrisdesign.com/",
      }),
      asset("Dither · Search Console (vercel.app)", "Search Console property", DITHER, {
        identifier: "https://dither-halftone-generator.vercel.app/",
        readiness: "Retired",
        retiredOn: "2026-11-30",
        // Google dropped the account's access to this property after the move (2026-12-10).
        text: "2026-11-12 to 2026-11-30: 4 impressions, 1 click, position 115.25, read 2026-12-01",
      }),
      asset("Dither · Vercel project", "Vercel project", DITHER, {
        identifier: "prj_zzPmzW4cVZnaGS67a4QzhQzqfOjU",
        url: "https://vercel.com/katy-beckharrisdes-projects/dither-halftone-generator",
      }),
      asset("Dither · Download: screen-dither", "Tracked download", DITHER, { identifier: "/downloaded/screen-dither" }),
      asset("Dither · Download: laser-dither", "Tracked download", DITHER, { identifier: "/downloaded/laser-dither" }),
      asset("Dither · Event: png_downloaded", "Tracked event", DITHER, { identifier: "png_downloaded" }),
      asset("SSO · Search Console", "Search Console property", SSO, { identifier: "sc-domain:simpleseedorganizer.app" }),
      asset("SSO · GA4 property", "GA4 property", SSO, { identifier: "383008267" }),
      asset("SSO · Vercel", "Hosting", SSO, {
        provider: "Vercel",
        url: "https://vercel.com/katy-beckharrisdes-projects/simple-seed-organizer",
      }),
      asset("SSO · Ads conversion: Sign-up", "Ads conversion action", SSO, { identifier: "7659388987", text: "Sign-up" }),
      asset("SSO · Ads campaign: SSO-validation-phase1", "Ads campaign", SSO, {
        identifier: "23959912764",
        text: "SSO-validation-phase1",
      }),
      asset("Peace Love & Compost · WordPress install", "Site admin", PLC, {
        url: "https://peaceloveandcompost.com/wp-admin/",
        provider: "WordPress (self-hosted)",
      }),
      asset("Peace Love & Compost · Hosting", "Hosting", PLC, { provider: "IONOS", url: "https://my.ionos.com/" }),
      asset("Peace Love & Compost · Search Console", "Search Console property", PLC, {
        identifier: "https://peaceloveandcompost.com/",
      }),
      asset("Peace Love & Compost · GA4 property", "GA4 property", PLC, { identifier: "388472804" }),
      asset("MVDS — Repository", "Repository", MVDS, { identifier: "beckharrisdesign/mvds" }),
      asset("MVDS — Vercel project", "Vercel project", MVDS, {
        identifier: "prj_eo3CjqK3eJTd41bcfWicvQNs7ZPC",
        url: "https://vercel.com/katy-beckharrisdes-projects/mvds",
      }),
      asset("Etsy Listing Kit · Ads conversion: purchase", "Ads conversion action", KIT, {
        identifier: "7917701953",
        text: "Etsy Listing Kit purchase",
      }),
    ],
    checkpoints: [checkpoint("Day 28", "2026-12-10", DITHER), checkpoint("Day 7", "2026-11-19", DITHER)],
  };
}

/** The refusal message for rows with one change applied. */
function refusal(change: (raw: RawRegistry) => void): string {
  const raw = liveRows();
  change(raw);
  try {
    parseRegistry(raw);
  } catch (err) {
    expect(err).toBeInstanceOf(RegistryFormatError);
    return (err as Error).message;
  }
  throw new Error("expected parseRegistry to refuse");
}

const withAsset = (...rows: ReturnType<typeof asset>[]) => (raw: RawRegistry) => raw.assets.push(...rows);

// --- parseRegistry -----------------------------------------------------------

describe("isNotionRow", () => {
  it("lets through a result with a string id and a properties object, and nothing else", () => {
    expect(isNotionRow({ id: "p-1", properties: { Name: { title: [] } } })).toBe(true);
    expect(isNotionRow({ id: "p-1" })).toBe(true);
    expect(isNotionRow({ properties: {} })).toBe(false);
    expect(isNotionRow({ id: 7, properties: {} })).toBe(false);
    expect(isNotionRow({ id: "p-1", properties: "Name" })).toBe(false);
    expect(isNotionRow(null)).toBe(false);
  });

  it("reads a malformed property as empty instead of throwing", () => {
    const registry = parseRegistry({
      experiments: [
        {
          id: "e-1",
          properties: {
            Name: { title: "not a list" },
            repo: { rich_text: [{ plain_text: "mvds" }, "junk", null] },
            "Day 0": { date: { start: 20261201 } },
          },
        },
      ],
      assets: [],
      checkpoints: [],
    });
    expect(registry.experiments.mvds).toMatchObject({ slug: "mvds", name: "mvds" });
    expect(registry.experiments.mvds.day0).toBeUndefined();
  });
});

describe("parseRegistry", () => {
  it("keys experiments by their repo slug and skips rows without one", () => {
    const reg = parseRegistry(liveRows());
    expect(Object.keys(reg.experiments).sort()).toEqual([
      "etsy-listing-kit",
      "image-dithering",
      "mvds",
      "peace-love-and-compost",
      "simple-seed-organizer",
    ]);
  });

  it("matches relations whether Notion sends the page ID with or without dashes", () => {
    const raw = liveRows();
    raw.assets.push(asset("SSO · undashed", "GA4 property", SSO.replace(/-/g, ""), { identifier: "1" }));
    raw.assets = raw.assets.filter((a) => nameOf(a) !== "SSO · GA4 property");
    expect(toOrganic(parseRegistry(raw))["simple-seed-organizer"].ga4).toEqual({ propertyId: "1" });
  });

  it("reads Day 0, one key URL per line, the keyword family and dated checkpoints", () => {
    const dither = parseRegistry(liveRows()).experiments["image-dithering"];
    expect(dither.day0).toBe("2026-11-12");
    expect(dither.keyUrls).toEqual(["https://dither.beckharrisdesign.com/", "https://dither.beckharrisdesign.com/wood/"]);
    expect(dither.keywordFamily).toEqual(["image dithering", "dither effect"]);
    expect(dither.checkpoints).toEqual([
      { name: "Day 7", date: "2026-11-19" },
      { name: "Day 28", date: "2026-12-10" },
    ]);
  });

  it("ignores Assets rows with no Hub use", () => {
    const raw = liveRows();
    raw.assets.push(asset("Brand guide", "", DITHER, { identifier: "not checked" }));
    expect(() => parseRegistry(raw)).not.toThrow();
  });

  it("keeps only the Assets fields the hub reads, since the snapshot is checked in", () => {
    const raw = liveRows();
    raw.assets.push(
      asset("PLC · admin", "Site admin", PLC, {
        identifier: "WP 7.1.4 · theme Riverbank",
        url: "https://peaceloveandcompost.com/wp-admin/",
        provider: "WordPress (self-hosted)",
        text: "notes",
      }),
    );
    raw.assets = raw.assets.filter((a) => nameOf(a) !== "Peace Love & Compost · WordPress install");
    const admin = parseRegistry(raw).experiments["peace-love-and-compost"].assets.find((a) => a.hubUse === "Site admin");
    expect(admin).toEqual({ row: "PLC · admin", hubUse: "Site admin", url: "https://peaceloveandcompost.com/wp-admin/", retired: false });
  });

  it("refuses two experiments with the same slug", () => {
    expect(refusal((raw) => raw.experiments.push(experiment("dup", "mvds")))).toMatch(
      /2 rows in the BHD Labs Database have repo = "mvds"/,
    );
  });
});

// --- format checks (design Risks) ----------------------------------------------

describe("format checks", () => {
  it("refuses a Search Console URL without its trailing slash, naming the row", () => {
    const msg = refusal(
      withAsset(asset("PLC · SC typo", "Search Console property", PLC, { identifier: "https://peaceloveandcompost.com" })),
    );
    expect(msg).toContain('"PLC · SC typo"');
    expect(msg).toContain("Resource identifier");
    expect(msg).toMatch(/sc-domain:|ending in \//);
  });

  it("accepts both kinds of Search Console property", () => {
    expect(() => parseRegistry(liveRows())).not.toThrow();
  });

  it("refuses a GA4 property ID that isn't a number", () => {
    const msg = refusal((raw) => {
      raw.assets = raw.assets.filter((a) => nameOf(a) !== "SSO · GA4 property");
      raw.assets.push(asset("SSO · GA4 typo", "GA4 property", SSO, { identifier: "G-55FCZN34SZ" }));
    });
    expect(msg).toContain('"SSO · GA4 typo"');
    expect(msg).toMatch(/number/);
  });

  // property-per-experiment, task 3.1 (design D1).
  it("reads a GA4 mirror property's ID and measurement ID", () => {
    const raw = liveRows();
    raw.assets.push(asset("Kit · mirror", "GA4 mirror property", KIT, { identifier: "512345678", text: "G-ABC123XYZ9" }));
    const mirror = parseRegistry(raw).experiments["etsy-listing-kit"].assets.find((a) => a.hubUse === "GA4 mirror property");
    expect(mirror).toMatchObject({ identifier: "512345678", text: "G-ABC123XYZ9" });
  });

  it("refuses a GA4 mirror property with a malformed ID or measurement ID", () => {
    expect(
      refusal(withAsset(asset("Kit · mirror typo", "GA4 mirror property", KIT, { identifier: "G-ABC123XYZ9", text: "G-ABC123XYZ9" }))),
    ).toMatch(/"Kit · mirror typo".*number/);
    expect(
      refusal(withAsset(asset("Kit · mirror no G", "GA4 mirror property", KIT, { identifier: "512345678", text: "512345678" }))),
    ).toMatch(/"Kit · mirror no G".*G-/);
  });

  it("refuses a second live GA4 mirror property for one experiment", () => {
    const msg = refusal((raw) => {
      raw.assets.push(asset("Kit · mirror 1", "GA4 mirror property", KIT, { identifier: "512345678", text: "G-ABC123XYZ9" }));
      raw.assets.push(asset("Kit · mirror 2", "GA4 mirror property", KIT, { identifier: "512345679", text: "G-ABC123XYZ8" }));
    });
    expect(msg).toContain("2 live GA4 mirror property rows");
  });

  it("refuses an Ads ID that isn't a number, and a conversion action with no name in Text", () => {
    expect(
      refusal(withAsset(asset("Kit · bad campaign", "Ads campaign", KIT, { identifier: "camp-1", text: "x" }))),
    ).toContain('"Kit · bad campaign"');
    expect(
      refusal((raw) => {
        raw.assets = raw.assets.filter((a) => !nameOf(a).startsWith("Etsy Listing Kit"));
        raw.assets.push(asset("Kit · unnamed action", "Ads conversion action", KIT, { identifier: "7917701953" }));
      }),
    ).toMatch(/"Kit · unnamed action".*Text/);
  });

  it("refuses a Vercel project ID without prj_ and a URL that isn't vercel.com/<team>/<project>", () => {
    expect(
      refusal((raw) => {
        const row = raw.assets.find((a) => nameOf(a) === "MVDS — Vercel project")!;
        row.properties!["Resource identifier"] = text("mvds");
      }),
    ).toMatch(/"MVDS — Vercel project".*prj_/);
    expect(
      refusal((raw) => {
        const row = raw.assets.find((a) => nameOf(a) === "MVDS — Vercel project")!;
        row.properties!.URL = url("https://mvds-roan.vercel.app/");
      }),
    ).toMatch(/"MVDS — Vercel project".*URL/);
  });

  it("refuses a tracked download that isn't a path inside a folder", () => {
    expect(
      refusal(withAsset(asset("Dither · bad download", "Tracked download", DITHER, { identifier: "screen-halftone" }))),
    ).toContain('"Dither · bad download"');
  });

  it("refuses downloads under two different folders", () => {
    expect(
      refusal(withAsset(asset("Dither · stray", "Tracked download", DITHER, { identifier: "/dl/screen-halftone" }))),
    ).toMatch(/image-dithering.*folder/);
  });

  it("refuses a retired Search Console property with no Retired on date", () => {
    expect(
      refusal((raw) => {
        const row = raw.assets.find(
          (a) => nameOf(a) === "Dither · Search Console (vercel.app)",
        )!;
        row.properties!["Retired on"] = date();
      }),
    ).toMatch(/"Dither · Search Console \(vercel\.app\)".*Retired on/);
  });

  it("refuses a stored reading that isn't in the stored-reading form, or on a property still in use", () => {
    const vercelApp = (raw: RawRegistry) => raw.assets.find((a) => nameOf(a) === "Dither · Search Console (vercel.app)")!;
    expect(
      refusal((raw) => {
        vercelApp(raw).properties!["Text"] = text("4 impressions, 1 click");
      }),
    ).toMatch(/"Dither · Search Console \(vercel\.app\)".*stored reading, like "2026-11-12 to 2026-11-30/);
    expect(
      refusal((raw) => {
        vercelApp(raw).properties!["Text"] = text("2026-11-30 to 2026-11-12: 4 impressions, 1 click, position 115.25, read 2026-12-01");
      }),
    ).toMatch(/stored reading, like/);
    expect(
      refusal((raw) => {
        const current = raw.assets.find((a) => nameOf(a) === "Dither · Search Console")!;
        current.properties!["Text"] = text("2026-12-01 to 2026-12-10: 109 impressions, 1 click, position 16.8, read 2026-12-10");
      }),
    ).toMatch(/"Dither · Search Console".*only a Retired property/);
  });

  it("refuses two current properties of the same kind for one experiment", () => {
    expect(
      refusal(
        withAsset(asset("SSO · second SC", "Search Console property", SSO, { identifier: "https://simpleseedorganizer.app/" })),
      ),
    ).toMatch(/simple-seed-organizer.*2 current Search Console property rows/);
  });

  it("reads Hub route and Success event rows, keeping only the identifier", () => {
    const raw = liveRows();
    raw.assets.push(
      asset("ELK · Hub route: /etsy-listing-kit", "Hub route", KIT, { identifier: "/etsy-listing-kit", text: "notes" }),
      asset("ELK · Hub route: /etsy-listing-kit/order", "Hub route", KIT, { identifier: "/etsy-listing-kit/order" }),
      asset("ELK · Success event: purchase", "Success event", KIT, { identifier: "purchase" }),
    );
    const assets = parseRegistry(raw).experiments["etsy-listing-kit"].assets;
    expect(assets.filter((a) => a.hubUse === "Hub route").map((a) => a.identifier)).toEqual([
      "/etsy-listing-kit",
      "/etsy-listing-kit/order",
    ]);
    expect(assets.find((a) => a.hubUse === "Success event")).toEqual({
      row: "ELK · Success event: purchase",
      hubUse: "Success event",
      identifier: "purchase",
      retired: false,
    });
  });

  it("refuses a Hub route that isn't a path under the hub's root", () => {
    for (const bad of [
      "etsy-listing-kit",
      "/",
      "https://labs.beckharrisdesign.com/etsy-listing-kit",
      "/etsy-listing-kit/",
      "/..",
      "/.",
      "/etsy-listing-kit/..",
      "/etsy-listing-kit/./order",
    ]) {
      expect(refusal(withAsset(asset("ELK · bad route", "Hub route", KIT, { identifier: bad })))).toMatch(
        /"ELK · bad route".*Resource identifier/,
      );
    }
  });

  it("refuses a Success event that isn't an event name, and a second one for the same experiment", () => {
    // GA4's rules: a leading letter, then letters, digits or underscores, 40 characters at most.
    for (const bad of ["checkout started", "checkout-started", "1purchase", "purchase.done", "a".repeat(41)]) {
      expect(
        refusal(withAsset(asset("ELK · bad event", "Success event", KIT, { identifier: bad }))),
      ).toMatch(/"ELK · bad event".*event name/);
    }
    expect(
      refusal(
        withAsset(
          asset("ELK · Success event: purchase", "Success event", KIT, { identifier: "purchase" }),
          asset("ELK · Success event: begin_checkout", "Success event", KIT, { identifier: "begin_checkout" }),
        ),
      ),
    ).toMatch(/etsy-listing-kit.*2 Success event rows/);
  });

  it("refuses a Hub use row that links to no experiment with a slug", () => {
    expect(refusal(withAsset(asset("Orphan GA4", "GA4 property", null, { identifier: "123" })))).toMatch(
      /"Orphan GA4".*Product/,
    );
  });

  it("refuses checkpoints on an experiment with no Day 0", () => {
    expect(refusal((raw) => raw.checkpoints.push(checkpoint("Day 7", "2026-12-09", MVDS)))).toMatch(
      /mvds.*Day 0/,
    );
  });

  it("refuses a key URL that isn't a web address", () => {
    expect(
      refusal((raw) => {
        raw.experiments[3].properties!["Key URLs"] = text("mvds-roan.vercel.app");
      }),
    ).toMatch(/mvds.*Key URLs/);
  });

  it("refuses hosting from a provider the Links card doesn't know, and a repo outside beckharrisdesign", () => {
    expect(
      refusal(withAsset(asset("MVDS · Netlify", "Hosting", MVDS, { provider: "Netlify", url: "https://app.netlify.com/" }))),
    ).toMatch(/"MVDS · Netlify".*Provider/);
    expect(
      refusal((raw) => {
        const row = raw.assets.find((a) => nameOf(a) === "MVDS — Repository")!;
        row.properties!["Resource identifier"] = text("someone/mvds");
      }),
    ).toMatch(/"MVDS — Repository".*beckharrisdesign/);
  });

  it("lists every problem in one refusal", () => {
    const msg = refusal(
      withAsset(
        asset("A · bad GA4", "GA4 property", MVDS, { identifier: "x" }),
        asset("B · bad SC", "Search Console property", KIT, { identifier: "kit.example" }),
      ),
    );
    expect(msg).toContain('"A · bad GA4"');
    expect(msg).toContain('"B · bad SC"');
  });
});

// --- adapters --------------------------------------------------------------------

describe("toOrganic", () => {
  const organic = toOrganic(parseRegistry(liveRows()));

  it("lists only experiments with a Search Console, GA4 or Vercel project row", () => {
    expect(Object.keys(organic).sort()).toEqual(["image-dithering", "mvds", "peace-love-and-compost", "simple-seed-organizer"]);
  });

  it("reads a retired Search Console row as previous, through its Retired on date", () => {
    expect(organic["image-dithering"].searchConsole).toEqual({
      site: "https://dither.beckharrisdesign.com/",
      previous: {
        site: "https://dither-halftone-generator.vercel.app/",
        through: "2026-11-30",
        stored: { from: "2026-11-12", to: "2026-11-30", impressions: 4, clicks: 1, position: 115.25, readOn: "2026-12-01" },
      },
    });
  });

  it("reads a stored reading with no position, and in the singular", () => {
    const raw = liveRows();
    const row = raw.assets.find((a) => nameOf(a) === "Dither · Search Console (vercel.app)")!;
    row.properties!["Text"] = text("2026-11-12 to 2026-11-30: 1 impression, 0 clicks, position none, read 2026-12-01");
    expect(toOrganic(parseRegistry(raw))["image-dithering"].searchConsole?.previous?.stored).toEqual({
      from: "2026-11-12", to: "2026-11-30", impressions: 1, clicks: 0, position: null, readOn: "2026-12-01",
    });
  });

  it("gives null Search Console when an experiment has none", () => {
    const raw = liveRows();
    raw.assets = raw.assets.filter((a) => nameOf(a) !== "SSO · Search Console");
    expect(toOrganic(parseRegistry(raw))["simple-seed-organizer"].searchConsole).toBeNull();
  });

  it("turns download paths into names and their folder, and the project URL into the dashboard", () => {
    expect(organic["image-dithering"].vercel).toEqual({
      teamId: VERCEL_TEAM_ID,
      projectId: "prj_zzPmzW4cVZnaGS67a4QzhQzqfOjU",
      projectName: "dither-halftone-generator",
      dashboard: "https://vercel.com/katy-beckharrisdes-projects/dither-halftone-generator/analytics",
      excludePathPrefix: "/downloaded/",
      downloads: ["laser-dither", "screen-dither"],
      customEvent: "png_downloaded",
    });
    expect(organic.mvds.vercel).toEqual({
      teamId: VERCEL_TEAM_ID,
      projectId: "prj_eo3CjqK3eJTd41bcfWicvQNs7ZPC",
      projectName: "mvds",
      dashboard: "https://vercel.com/katy-beckharrisdes-projects/mvds/analytics",
    });
  });

  it("derives checkpoint columns from the sources, only for an experiment with checkpoints", () => {
    expect(organic["image-dithering"].columns).toEqual([
      "sc.impressions",
      "sc.clicks",
      "sc.position",
      "index.verdict",
      "vercel.pageviews",
      "vercel.download:laser-dither",
      "vercel.download:screen-dither",
    ]);
    expect(organic.mvds.columns).toBeUndefined();
    expect(organic["simple-seed-organizer"].columns).toBeUndefined();
  });

  it("adds a GA4 sessions column when a checkpointed experiment has GA4", () => {
    const raw = liveRows();
    raw.assets.push(asset("Dither · GA4", "GA4 property", DITHER, { identifier: "999" }));
    expect(toOrganic(parseRegistry(raw))["image-dithering"].columns).toContain("ga4.sessions");
  });

  it("carries GA4, key URLs, Day 0 and the keyword family; leaves out what's empty", () => {
    expect(organic["simple-seed-organizer"]).toEqual({
      searchConsole: { site: "sc-domain:simpleseedorganizer.app" },
      ga4: { propertyId: "383008267" },
      keyUrls: ["https://simpleseedorganizer.app"],
    });
    expect(organic["image-dithering"].day0).toBe("2026-11-12");
    expect(organic["image-dithering"].keywordFamily).toEqual(["image dithering", "dither effect"]);
  });
});

describe("toAds", () => {
  it("gives each experiment its conversion action, named from Text", () => {
    expect(toAds(parseRegistry(liveRows()))).toEqual({
      "etsy-listing-kit": { conversionActionId: "7917701953", conversionActionName: "Etsy Listing Kit purchase" },
      "simple-seed-organizer": { conversionActionId: "7659388987", conversionActionName: "Sign-up" },
    });
  });
});

describe("toLinkExtras", () => {
  it("reads hosting, site admin, repo and campaigns into today's extras", () => {
    expect(toLinkExtras(parseRegistry(liveRows()))).toEqual({
      "simple-seed-organizer": {
        vercelProject: "simple-seed-organizer",
        campaigns: [{ id: "23959912764", name: "SSO-validation-phase1" }],
      },
      "peace-love-and-compost": { wordpress: "https://peaceloveandcompost.com/", ionos: true },
      mvds: { repo: "mvds" },
    });
  });
});
