import { describe, it, expect, vi } from "vitest";
import { mkdir, mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  UnregisteredExperimentError,
  checkpointRange,
  organicExperiment,
  type OrganicExperiment,
} from "../lib/organic/registry";
import { RegistryUnavailableError } from "../lib/registry/load";
import { toOrganic } from "../lib/registry/model";
import { registrySnapshot, registryWith } from "./fixtures/registry";

/** The registry as Notion held it, saved; tests never call Notion. */
const REGISTRY = registrySnapshot();
const ORGANIC = toOrganic(REGISTRY);
import { GoogleApiError, readoutCredentials } from "../lib/organic/google";
import { describeSourceError } from "../lib/organic/errors";
import { combineSearchConsole, inspectUrls, propertyWindows, readSearchConsole } from "../lib/organic/search-console";
import { readGa4 } from "../lib/organic/ga4";
import { readVercel } from "../lib/organic/vercel";
import { buildReadout, saveReadout } from "../lib/organic/readout";
import { checkpointRow, formatReadout } from "../lib/organic/format";

// ---------------------------------------------------------------------------
// Fake fetch: routes by URL substring, records every call
// ---------------------------------------------------------------------------

interface Route {
  match: (url: string, body: Record<string, unknown> | undefined) => boolean;
  status?: number;
  json: unknown;
}

interface Call {
  url: string;
  body: Record<string, unknown> | undefined;
}

function fakeFetch(routes: Route[]) {
  const calls: Call[] = [];
  const fetcher = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    let body: Record<string, unknown> | undefined;
    if (typeof init?.body === "string") {
      try {
        body = JSON.parse(init.body) as Record<string, unknown>;
      } catch {
        body = Object.fromEntries(new URLSearchParams(init.body));
      }
    }
    calls.push({ url, body });
    const route = routes.find((r) => r.match(url, body));
    if (!route) throw new Error(`No fake route for ${url}`);
    return new Response(JSON.stringify(route.json), {
      status: route.status ?? 200,
      headers: { "Content-Type": "application/json" },
    });
  }) as typeof fetch;
  return { fetcher, calls };
}

const SITE = "https://dither.beckharrisdesign.com/";
const isSearch = (url: string) => url.includes("/searchAnalytics/query");
const dims = (body: Record<string, unknown> | undefined) =>
  JSON.stringify((body?.dimensions as string[] | undefined) ?? []);
const hasFilter = (body: Record<string, unknown> | undefined) => Array.isArray(body?.dimensionFilterGroups);

/** Search Console responses shaped like Dither's Nov 12–30 hand read (4 impressions, 1 click, 115). */
function searchRoutes(opts: { family?: Record<string, unknown>; incompleteFrom?: string } = {}): Route[] {
  return [
    {
      match: (u, b) => isSearch(u) && dims(b) === '["date"]',
      json: {
        rows: [
          { keys: ["2026-11-12"], clicks: 0, impressions: 2, ctr: 0, position: 180.5 },
          { keys: ["2026-11-14"], clicks: 1, impressions: 1, ctr: 1, position: 79 },
          { keys: ["2026-11-28"], clicks: 0, impressions: 1, ctr: 0, position: 21 },
          // Fresh days can come back as zero-impression rows (seen live 2026-12-01).
          { keys: ["2026-11-30"], clicks: 0, impressions: 0, ctr: 0, position: 0 },
        ],
        ...(opts.incompleteFrom ? { metadata: { firstIncompleteDate: opts.incompleteFrom } } : {}),
      },
    },
    {
      match: (u, b) => isSearch(u) && dims(b) === "[]",
      json: { rows: [{ clicks: 1, impressions: 4, ctr: 0.25, position: 115.25 }] },
    },
    {
      match: (u, b) => isSearch(u) && dims(b) === '["query"]' && hasFilter(b),
      json: {},
    },
    {
      match: (u, b) => isSearch(u) && dims(b) === '["query"]',
      json: {
        rows: [
          { keys: ["site:vercel.app free"], clicks: 1, impressions: 1, ctr: 1, position: 79 },
          { keys: ["site:vercel.app test"], clicks: 0, impressions: 1, ctr: 0, position: 21 },
        ],
      },
    },
    {
      match: (u, b) => isSearch(u) && dims(b) === '["page"]',
      json: { rows: [{ keys: [SITE], clicks: 1, impressions: 4, ctr: 0.25, position: 115.25 }] },
    },
  ];
}

const inspectRoute = (indexStatusResult: Record<string, unknown>, status = 200): Route => ({
  match: (u) => u.includes("urlInspection/index:inspect"),
  status,
  json: status === 200 ? { inspectionResult: { indexStatusResult } } : indexStatusResult,
});

const tokenRoute: Route = {
  match: (u) => u.includes("oauth2.googleapis.com/token"),
  json: { access_token: "ya29.fake", expires_in: 3600 },
};

const ENV = {
  GOOGLE_READOUT_CLIENT_ID: "id",
  GOOGLE_READOUT_CLIENT_SECRET: "secret",
  GOOGLE_READOUT_REFRESH_TOKEN: "refresh",
  VERCEL_TOKEN: "vercel",
};

const NOW = new Date("2026-12-01T20:00:00Z");

// ---------------------------------------------------------------------------
// Registry (1.1, 1.2)
// ---------------------------------------------------------------------------

describe("registry", () => {
  it("knows Dither's sources without being told them", () => {
    const exp = organicExperiment("image-dithering", REGISTRY);
    expect(exp.searchConsole?.site).toBe(SITE);
    expect(exp.vercel?.projectId).toBe("prj_zzPmzW4cVZnaGS67a4QzhQzqfOjU");
    expect(exp.keywordFamily).toHaveLength(6);
  });

  it("registers Seed Organizer's GA4 property", () => {
    expect(organicExperiment("simple-seed-organizer", REGISTRY).ga4?.propertyId).toBe("383008267");
  });

  it("registers all four sites with a Search Console property", () => {
    for (const slug of ["image-dithering", "simple-seed-organizer", "peace-love-and-compost", "mvds"]) {
      expect(organicExperiment(slug, REGISTRY).searchConsole?.site).toBeTruthy();
    }
    expect(organicExperiment("peace-love-and-compost", REGISTRY).ga4?.propertyId).toBe("388472804");
    expect(organicExperiment("mvds", REGISTRY).vercel?.projectId).toBe("prj_eo3CjqK3eJTd41bcfWicvQNs7ZPC");
  });

  it("every key URL sits inside its Search Console property, so URL Inspection accepts it", () => {
    for (const exp of Object.values(ORGANIC) as OrganicExperiment[]) {
      const site = exp.searchConsole?.site;
      for (const url of exp.keyUrls ?? []) {
        expect(site).toBeTruthy();
        if (site!.startsWith("sc-domain:")) {
          const domain = site!.slice("sc-domain:".length);
          const host = new URL(url).hostname;
          expect(host === domain || host.endsWith(`.${domain}`)).toBe(true);
        } else {
          expect(url.startsWith(site!) || `${url}/` === site).toBe(true);
        }
      }
    }
  });

  it("refuses a slug Notion doesn't have, naming the database", () => {
    expect(() => organicExperiment("not-an-experiment", REGISTRY)).toThrow(UnregisteredExperimentError);
    expect(() => organicExperiment("not-an-experiment", REGISTRY)).toThrow(
      'No experiment has repo = "not-an-experiment" in the BHD Labs Database.',
    );
  });

  it("refuses an experiment with no source to read, naming the Assets field to fill", () => {
    // Landing Zone has a Notion row, but only Ads, mirror, route and event rows in Assets.
    expect(() => organicExperiment("landing-zone", REGISTRY)).toThrow(
      /\(repo = "landing-zone"\) has no BHD Labs Assets row with Hub use = Search Console property, GA4 property or Vercel project/,
    );
  });

  it("turns a checkpoint name into a day-0-to-date range", () => {
    const exp = organicExperiment("image-dithering", REGISTRY);
    expect(checkpointRange(exp, "Day 28")).toEqual({
      from: "2026-11-12",
      to: "2026-12-10",
      checkpoint: { name: "Day 28", date: "2026-12-10" },
    });
    expect(() => checkpointRange(exp, "Day 99", "image-dithering")).toThrow(
      /No checkpoint "Day 99" for image-dithering in BHD Labs Checkpoints\. Known checkpoints: Day 7, Day 28, Week 6 \(decision\)/,
    );
  });

  it("every column key in the registry is one the formatter knows", () => {
    for (const exp of Object.values(ORGANIC) as OrganicExperiment[]) {
      for (const col of exp.columns ?? []) {
        expect(col).toMatch(/^(sc\.(impressions|clicks|position)|index\.verdict|ga4\.sessions|vercel\.pageviews|vercel\.download:.+)$/);
      }
    }
  });
});

// ---------------------------------------------------------------------------
// Credentials and errors (1.6)
// ---------------------------------------------------------------------------

describe("credentials and errors", () => {
  it("names the missing variable and its vault reference", () => {
    expect(() => readoutCredentials({})).toThrow(/GOOGLE_READOUT_REFRESH_TOKEN="op:\/\/BHD Labs\/Google Readout API\/refresh token"/);
  });

  it("maps a revoked token to re-running the auth script", () => {
    const err = new GoogleApiError(400, "invalid_grant", "Token has been expired or revoked.");
    expect(describeSourceError(err, { source: "Search Console" })).toMatch(/google-readout-auth\.ts/);
  });

  it("maps a disabled API to turning it on in bhd-experiment-hub", () => {
    const err = new GoogleApiError(403, "SERVICE_DISABLED", "has not been used", "analyticsdata.googleapis.com");
    expect(describeSourceError(err, { source: "GA4", property: "properties/383008267" })).toBe(
      "GA4: turn on the Google Analytics Data API in Cloud project bhd-experiment-hub.",
    );
  });

  it("maps a 403 on a property to naming the property", () => {
    const err = new GoogleApiError(403, "PERMISSION_DENIED", "User does not have sufficient permission for site.");
    expect(describeSourceError(err, { source: "Search Console", property: SITE })).toBe(
      `Search Console: the Google account behind the readout can't read ${SITE}. Share it with that account, or fix its Resource identifier in the BHD Labs Assets row.`,
    );
  });
});

// ---------------------------------------------------------------------------
// Search Console (1.3–1.5)
// ---------------------------------------------------------------------------

describe("Search Console", () => {
  const family = ["image dithering", "dither effect"];

  it("reports property totals from the no-dimension query, sent with fresh data", async () => {
    const { fetcher, calls } = fakeFetch(searchRoutes());
    const sc = await readSearchConsole({ site: SITE, from: "2026-11-12", to: "2026-11-30", family }, "t", fetcher, NOW);
    expect(sc.totals).toEqual({ impressions: 4, clicks: 1, ctr: 0.25, position: 115.25 });
    for (const call of calls) {
      expect(call.body).toMatchObject({ dataState: "all", type: "web" });
    }
    expect(calls[0].url).toContain(encodeURIComponent(SITE));
  });

  it("flags when top queries add up to less than the totals", async () => {
    const { fetcher } = fakeFetch(searchRoutes());
    const sc = await readSearchConsole({ site: SITE, from: "2026-11-12", to: "2026-11-30", family }, "t", fetcher, NOW);
    expect(sc.topQueries.map((r) => r.key)).toEqual(["site:vercel.app free", "site:vercel.app test"]);
    expect(sc.rareSearchesLeftOut).toBe(true);
  });

  it("gives every family term a row, null when Search Console has none", async () => {
    const { fetcher, calls } = fakeFetch(searchRoutes());
    const sc = await readSearchConsole({ site: SITE, from: "2026-11-12", to: "2026-11-30", family }, "t", fetcher, NOW);
    expect(sc.family).toEqual([
      { term: "image dithering", row: null },
      { term: "dither effect", row: null },
    ]);
    const filtered = calls.filter((c) => hasFilter(c.body));
    expect(filtered).toHaveLength(2);
    expect(filtered[0].body?.dimensionFilterGroups).toEqual([
      { filters: [{ dimension: "query", operator: "equals", expression: "image dithering" }] },
    ]);
  });

  it("cuts a range that runs past today and names the day", async () => {
    const { fetcher, calls } = fakeFetch(searchRoutes({ incompleteFrom: "2026-11-29" }));
    const sc = await readSearchConsole({ site: SITE, from: "2026-11-12", to: "2026-12-24", family: [] }, "t", fetcher, NOW);
    expect(sc.to).toBe("2026-12-01");
    expect(sc.cut).toBe(true);
    expect(sc.freshFrom).toBe("2026-11-29");
    expect(sc.lastImpressionDay).toBe("2026-11-28");
    expect(calls.every((c) => c.body?.endDate === "2026-12-01")).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// URL Inspection (1.7)
// ---------------------------------------------------------------------------

describe("URL Inspection", () => {
  it("shows the UI's verdict, coverage state and last crawl in Pacific Time", async () => {
    const { fetcher } = fakeFetch([
      inspectRoute({ verdict: "PASS", coverageState: "Submitted and indexed", lastCrawlTime: "2026-11-26T05:10:00Z" }),
    ]);
    const [row] = await inspectUrls(SITE, [SITE], "t", fetcher);
    expect(row).toEqual({
      url: SITE,
      onGoogle: true,
      verdict: "URL is on Google",
      coverageState: "Submitted and indexed",
      lastCrawl: "2026-11-25",
    });
  });

  it("says never crawled when Google hasn't crawled it", async () => {
    const { fetcher } = fakeFetch([inspectRoute({ verdict: "NEUTRAL", coverageState: "URL is unknown to Google" })]);
    const [row] = await inspectUrls(SITE, [SITE], "t", fetcher);
    expect(row.verdict).toBe("URL is not on Google");
    expect(row.lastCrawl).toBe("never crawled");
  });
});

// ---------------------------------------------------------------------------
// GA4 (1.10)
// ---------------------------------------------------------------------------

describe("GA4", () => {
  it("reports sessions and key events with zero counts dropped", async () => {
    const { fetcher, calls } = fakeFetch([
      {
        match: (_u, b) => JSON.stringify(b?.metrics) === '[{"name":"sessions"}]',
        json: { rows: [{ metricValues: [{ value: "57" }] }], metadata: { timeZone: "America/Los_Angeles" } },
      },
      {
        match: (_u, b) => JSON.stringify(b?.metrics) === '[{"name":"keyEvents"}]',
        json: {
          rows: [
            { dimensionValues: [{ value: "sign_up" }], metricValues: [{ value: "2" }] },
            { dimensionValues: [{ value: "page_view" }], metricValues: [{ value: "0" }] },
          ],
        },
      },
    ]);
    const ga4 = await readGa4({ propertyId: "383008267", from: "2026-11-01", to: "2026-11-30" }, "t", fetcher);
    expect(ga4).toEqual({
      propertyId: "383008267",
      timeZone: "America/Los_Angeles",
      sessions: 57,
      keyEvents: [{ name: "sign_up", count: 2 }],
    });
    expect(calls[0].url).toBe("https://analyticsdata.googleapis.com/v1beta/properties/383008267:runReport");
    expect(calls[0].body?.dateRanges).toEqual([{ startDate: "2026-11-01", endDate: "2026-11-30" }]);
  });
});

// ---------------------------------------------------------------------------
// Vercel (1.11, 1.12)
// ---------------------------------------------------------------------------

/** Vercel answers shaped like the live 2026-12-01 responses (Dither, Nov 12–30). */
const byParam = (url: string) => new URL(url).searchParams.get("by");
function vercelRoutes(): Route[] {
  return [
    {
      match: (u) => u.includes("/visits/aggregate") && byParam(u) === "environment",
      json: { data: [{ environment: "production", visitors: 14, pageviews: 22 }] },
    },
    {
      match: (u) => u.includes("/visits/aggregate") && byParam(u) === "requestPath",
      json: {
        data: [
          { requestPath: "/downloaded/laser-dither", visitors: 1, pageviews: 1 },
          { requestPath: "/downloaded/laser-halftone", visitors: 1, pageviews: 1 },
        ],
      },
    },
  ];
}
const vercelEventsRoute: Route = {
  match: (u) => u.includes("/events/aggregate"),
  json: { data: [{ eventName: "png_downloaded", visitors: 2, count: 4 }] },
};

describe("Vercel", () => {
  const vercel = ORGANIC["image-dithering"].vercel!;

  it("splits page views from download paths when the API answers", async () => {
    const { fetcher, calls } = fakeFetch([...vercelRoutes(), vercelEventsRoute]);
    const result = await readVercel({ ...vercel, from: "2026-11-12", to: "2026-11-30" }, "tok", fetcher);
    expect(result).toEqual({
      ok: true,
      pageViews: 22,
      downloads: { "screen-dither": 0, "screen-halftone": 0, "laser-dither": 1, "laser-halftone": 1 },
      customEvents: 4,
    });
    const url = new URL(calls[0].url);
    expect(url.searchParams.get("since")).toBe("2026-11-12T00:00:00.000Z");
    expect(url.searchParams.get("until")).toBe("2026-11-30T23:59:59.999Z");
    expect(url.searchParams.get("projectId")).toBe(vercel.projectId);
    expect(url.searchParams.get("teamId")).toBe(vercel.teamId);
  });

  it("filters on Vercel's side, so the 100-group cap can't mix downloads into page views", async () => {
    const { fetcher, calls } = fakeFetch([...vercelRoutes(), vercelEventsRoute]);
    await readVercel({ ...vercel, from: "2026-11-12", to: "2026-11-30" }, "tok", fetcher);
    const [total, paths, events] = calls.map((c) => new URL(c.url).searchParams);
    expect(total.getAll("by")).toEqual(["environment"]);
    expect(total.get("filter")).toBe("environment eq 'production' and not startswith(requestPath, '/downloaded/')");
    expect(paths.getAll("by")).toEqual(["requestPath"]);
    expect(paths.get("filter")).toBe(
      "environment eq 'production' and requestPath in ('/downloaded/laser-dither', '/downloaded/laser-halftone', '/downloaded/screen-dither', '/downloaded/screen-halftone')",
    );
    expect(events.get("filter")).toBe("environment eq 'production' and eventName eq 'png_downloaded'");
  });

  it("falls back to the dashboard with Vercel's status and message", async () => {
    const { fetcher } = fakeFetch([
      { match: () => true, status: 404, json: { error: { code: "not_found", message: "Web Analytics not found." } } },
    ]);
    const result = await readVercel({ ...vercel, from: "2026-11-12", to: "2026-11-30" }, "tok", fetcher);
    expect(result).toEqual({ ok: false, reason: "404 Web Analytics not found." });
  });

  it("treats a response without counts as unread, not zero", async () => {
    const { fetcher } = fakeFetch([
      { match: (u) => u.includes("/visits/aggregate"), json: { data: [{ requestPath: "/" }] } },
    ]);
    const result = await readVercel({ ...vercel, from: "2026-11-12", to: "2026-11-30" }, "tok", fetcher);
    expect(result.ok).toBe(false);
  });

  it("falls back when there is no token", async () => {
    const result = await readVercel({ ...vercel, from: "2026-11-12", to: "2026-11-30" }, undefined, fakeFetch([]).fetcher);
    expect(result).toEqual({ ok: false, reason: 'VERCEL_TOKEN is not set (op://BHD Labs/Vercel/token)' });
  });
});

// ---------------------------------------------------------------------------
// Assembled readout and output (1.1, 1.2, 1.8, 1.9, 1.12, 1.13)
// ---------------------------------------------------------------------------

describe("readout", () => {
  const dither = (vercelStatus: number) =>
    fakeFetch([
      tokenRoute,
      ...searchRoutes(),
      inspectRoute({ verdict: "PASS", coverageState: "Submitted and indexed", lastCrawlTime: "2026-11-26T05:10:00Z" }),
      ...(vercelStatus === 200
        ? [...vercelRoutes(), vercelEventsRoute]
        : [
            {
              match: (u: string) => u.includes("api.vercel.com"),
              status: vercelStatus,
              json: { error: { code: "not_found", message: "Web Analytics not found." } },
            },
          ]),
    ]);

  it("refuses an unregistered experiment before any call", async () => {
    const { fetcher, calls } = fakeFetch([]);
    await expect(
      buildReadout({ slug: "nope", from: "2026-11-01", to: "2026-11-30" }, { fetcher, env: ENV, now: NOW, registry: REGISTRY }),
    ).rejects.toThrow(UnregisteredExperimentError);
    expect(calls).toHaveLength(0);
  });

  it("stops before any call when the registry can't be read from Notion", async () => {
    vi.stubEnv("NOTION_TOKEN", "");
    vi.stubEnv("NOTION_EXPERIMENTS_DATA_SOURCE_ID", "");
    try {
      const { fetcher, calls } = fakeFetch([]);
      // No registry given, so the readout loads it, and Notion isn't reachable here.
      const err = await buildReadout({ slug: "image-dithering", from: "2026-11-12", to: "2026-11-30" }, { fetcher, env: ENV, now: NOW }).catch(
        (e: unknown) => e,
      );
      expect(err).toBeInstanceOf(RegistryUnavailableError);
      expect(calls).toHaveLength(0);
    } finally {
      vi.unstubAllEnvs();
    }
  });

  // Nov 12–19, not Nov 12–30: the old property's stored reading answers exactly Nov 12–30 without a call.
  it("names its sources and prints the dashboard line when Vercel doesn't answer", async () => {
    const { fetcher } = dither(404);
    const readout = await buildReadout(
      { slug: "image-dithering", from: "2026-11-12", to: "2026-11-19" },
      { fetcher, env: ENV, now: NOW, registry: REGISTRY },
    );
    const md = formatReadout(readout);
    expect(md).toContain("## Organic readout: image-dithering, 2026-11-12 to 2026-11-19");
    expect(md).toContain(`Search Console property ${SITE}`);
    expect(md).toContain("Vercel project dither-halftone-generator");
    expect(md).toContain("| 4 | 1 | 25.0% | 115.3 |");
    expect(md).toContain("| image dithering | not seen |");
    expect(md).toContain("Google leaves out rare searches");
    expect(md).toContain("URL is on Google");
    expect(md).toContain("Read from the Vercel dashboard (404 Web Analytics not found.)");
    expect(md).toContain("https://vercel.com/katy-beckharrisdes-projects/dither-halftone-generator/analytics");
  });

  it("prints a checkpoint row in the README's column order, with — for unread sources", async () => {
    const { fetcher } = dither(404);
    const readout = await buildReadout(
      { slug: "image-dithering", checkpoint: "Day 7" },
      { fetcher, env: ENV, now: NOW, registry: REGISTRY },
    );
    expect(checkpointRow(readout)).toBe("| Day 7 | 2026-11-19 | 4 | 1 | 115.3 | yes | — | — | — | — | — |");
  });

  it("fills the Vercel columns when the API answers", async () => {
    const { fetcher } = dither(200);
    const readout = await buildReadout(
      { slug: "image-dithering", checkpoint: "Day 7" },
      { fetcher, env: ENV, now: NOW, registry: REGISTRY },
    );
    expect(checkpointRow(readout)).toBe("| Day 7 | 2026-11-19 | 4 | 1 | 115.3 | yes | 22 | 1 | 1 | 0 | 0 |");
  });

  it("keeps printing other sources when Google sign-in fails", async () => {
    const { fetcher } = dither(404);
    const readout = await buildReadout(
      { slug: "image-dithering", from: "2026-11-12", to: "2026-11-19" },
      { fetcher, env: { VERCEL_TOKEN: "v" }, now: NOW, registry: REGISTRY },
    );
    const md = formatReadout(readout);
    expect(md).toMatch(/Search Console: GOOGLE_READOUT_CLIENT_ID, .* not set/);
    expect(md).toContain("Read from the Vercel dashboard");
  });

  it("says when an experiment has no site analytics registered", async () => {
    const registry = registryWith("search-only", [{ hubUse: "Search Console property", identifier: SITE }]);
    const { fetcher } = fakeFetch([tokenRoute, ...searchRoutes()]);
    const readout = await buildReadout(
      { slug: "search-only", from: "2026-11-12", to: "2026-11-30" },
      { fetcher, env: ENV, now: NOW, registry },
    );
    const md = formatReadout(readout);
    expect(md).toContain("No site analytics registered for this experiment: search numbers only.");
    expect(md).not.toContain("### GA4");
  });

  it("saves a dated copy in the experiment's folder", async () => {
    const root = await mkdtemp(join(tmpdir(), "organic-"));
    await mkdir(join(root, "experiments", "image-dithering"), { recursive: true });
    const path = await saveReadout("# hi\n", "image-dithering", "2026-11-12", "2026-11-30", root);
    expect(path).toBe(join(root, "experiments", "image-dithering", "readouts", "2026-11-12_2026-11-30.md"));
    expect(await readFile(path, "utf8")).toBe("# hi\n");
  });

  // Copilot review on PR #686: registered sites that aren't hub experiments (PL&C, MVDS).
  it("refuses to save for a site with no experiments/<slug>/ folder", async () => {
    const root = await mkdtemp(join(tmpdir(), "organic-"));
    await expect(saveReadout("# hi\n", "peace-love-and-compost", "2026-11-12", "2026-11-30", root)).rejects.toThrow(
      /experiments\/peace-love-and-compost\/, which doesn't exist/,
    );
  });
});

// Copilot review on PR #686: Dither moved properties on 2026-12-01; history must survive.
describe("a site that moved Search Console properties", () => {
  const OLD = "https://dither-halftone-generator.vercel.app/";
  const moved = { site: SITE, previous: { site: OLD, through: "2026-11-30" } };

  it("splits a range at the move", () => {
    expect(propertyWindows(moved, "2026-11-12", "2026-11-19")).toEqual([{ site: OLD, from: "2026-11-12", to: "2026-11-19" }]);
    expect(propertyWindows(moved, "2026-12-02", "2026-12-10")).toEqual([{ site: SITE, from: "2026-12-02", to: "2026-12-10" }]);
    expect(propertyWindows(moved, "2026-11-12", "2026-12-10")).toEqual([
      { site: OLD, from: "2026-11-12", to: "2026-11-30" },
      { site: SITE, from: "2026-12-01", to: "2026-12-10" },
    ]);
    expect(propertyWindows({ site: SITE }, "2026-11-12", "2026-12-10")).toEqual([{ site: SITE, from: "2026-11-12", to: "2026-12-10" }]);
  });

  it("reads both properties for a range across the move and adds them up", async () => {
    const { fetcher, calls } = fakeFetch([tokenRoute, ...searchRoutes()]);
    // A site that moved: the old Search Console row is Retired, with its last day in Retired on.
    const registry = registryWith(
      "moved",
      [
        { hubUse: "Search Console property", identifier: SITE },
        { hubUse: "Search Console property", identifier: OLD, retired: true, retiredOn: "2026-11-30" },
      ],
      { keywordFamily: ["image dithering"] },
    );
    const readout = await buildReadout(
      { slug: "moved", from: "2026-11-12", to: "2026-12-10" },
      { fetcher, env: ENV, now: new Date("2026-12-12T20:00:00Z"), registry },
    );
    const searchCalls = calls.filter((c) => isSearch(c.url));
    expect(searchCalls.some((c) => c.url.includes(encodeURIComponent(OLD)) && c.body?.endDate === "2026-11-30")).toBe(true);
    expect(searchCalls.some((c) => c.url.includes(encodeURIComponent(SITE)) && c.body?.startDate === "2026-12-01")).toBe(true);
    expect(readout.search?.ok).toBe(true);
    const sc = readout.search?.ok ? readout.search.value : null;
    // The fake answers 4 impressions / 1 click / 115.25 for each property.
    expect(sc?.totals).toMatchObject({ impressions: 8, clicks: 2, ctr: 0.25, position: 115.25 });
    expect(sc?.from).toBe("2026-11-12");
    expect(sc?.to).toBe("2026-12-10");
    expect(sc?.topQueries.find((q) => q.key === "site:vercel.app free")).toMatchObject({ impressions: 2, clicks: 2 });
    expect(formatReadout(readout)).toContain(`Search Console property ${SITE} (days through 2026-11-30 from ${OLD})`);
  });

  // Day 28, 2026-12-10: Google no longer let the account read the vercel.app property.
  describe("with the old property's reading stored in Notion", () => {
    const STORED = { from: "2026-11-12", to: "2026-11-30", impressions: 4, clicks: 1, position: 115.25, readOn: "2026-12-01" };
    const registry = registryWith(
      "moved",
      [
        { hubUse: "Search Console property", identifier: SITE },
        {
          hubUse: "Search Console property",
          identifier: OLD,
          retired: true,
          retiredOn: "2026-11-30",
          text: "2026-11-12 to 2026-11-30: 4 impressions, 1 click, position 115.25, read 2026-12-01",
        },
      ],
      { keywordFamily: ["image dithering"], day0: "2026-11-12", checkpoints: [{ name: "Day 28", date: "2026-12-10" }] },
    );
    /** The old property refuses, as it did live; the new one answers like the fake's 4 / 1 / 115.25. */
    const routes = (): Route[] => [
      tokenRoute,
      {
        match: (u) => isSearch(u) && u.includes(encodeURIComponent(OLD)),
        status: 403,
        json: { error: { code: 403, status: "PERMISSION_DENIED", message: `User does not have sufficient permission for site '${OLD}'.` } },
      },
      ...searchRoutes(),
    ];

    it("uses it for exactly the old property's days, and reads only the new property", async () => {
      const { fetcher, calls } = fakeFetch(routes());
      const readout = await buildReadout(
        { slug: "moved", checkpoint: "Day 28" },
        { fetcher, env: ENV, now: new Date("2026-12-12T20:00:00Z"), registry },
      );
      expect(readout.exp.searchConsole?.previous?.stored).toEqual(STORED);
      expect(calls.some((c) => c.url.includes(encodeURIComponent(OLD)))).toBe(false);
      expect(readout.search?.ok).toBe(true);
      const sc = readout.search?.ok ? readout.search.value : null;
      expect(sc?.totals).toMatchObject({ impressions: 8, clicks: 2, position: 115.25 });
      expect(sc?.family).toEqual([{ term: "image dithering", row: null }]);

      const cells = checkpointRow(readout).replace(/^\| | \|$/g, "").split(" | ");
      expect(cells.slice(0, 5)).toEqual([
        "Day 28",
        "2026-12-10",
        "8 (stored 4 through 2026-11-30, live 4 after)",
        "2 (stored 1 through 2026-11-30, live 1 after)",
        "115.3",
      ]);
      const text = formatReadout(readout);
      expect(text).toContain(`(days through 2026-11-30 from ${OLD}, as read on 2026-12-01 and stored in Notion)`);
      expect(text).toContain(`2026-11-12 to 2026-11-30: 4 impressions and 1 click from ${OLD}, as read on 2026-12-01`);
    });

    it("reads the old property live when the range asks for other days, and names only it on failure", async () => {
      const { fetcher, calls } = fakeFetch(routes());
      const readout = await buildReadout(
        { slug: "moved", from: "2026-11-12", to: "2026-11-19" },
        { fetcher, env: ENV, now: new Date("2026-12-12T20:00:00Z"), registry },
      );
      expect(calls.some((c) => c.url.includes(encodeURIComponent(OLD)))).toBe(true);
      expect(readout.search?.ok).toBe(false);
      expect(readout.search?.ok === false && readout.search.error).toContain(`can't read ${OLD}.`);
    });
  });

  it("combines nothing when only one property is involved", () => {
    const one = { site: SITE, from: "a", to: "b", requestedTo: "b", cut: false, freshFrom: null, lastImpressionDay: null,
      totals: { impressions: 0, clicks: 0, ctr: 0, position: null }, topQueries: [], topPages: [], family: [], rareSearchesLeftOut: false };
    expect(combineSearchConsole([one])).toBe(one);
  });
});

// ---------------------------------------------------------------------------
// A site the hub took over (bde-dither-on-hub 3.16, design D6)
// ---------------------------------------------------------------------------

describe("a site the hub took over from its Vercel project", () => {
  const LAST_VERCEL_DAY = "2026-12-08";
  const LABS = "properties/506820302:runReport";

  /** Dither as Notion will hold it after the move: its Vercel project Retired, with its last day. */
  function movedRegistry(): typeof REGISTRY {
    const reg = structuredClone(REGISTRY);
    const project = reg.experiments["image-dithering"].assets.find((a) => a.hubUse === "Vercel project")!;
    project.retired = true;
    project.retiredOn = LAST_VERCEL_DAY;
    return reg;
  }

  const isLabs = (u: string) => u.includes(LABS);
  const hubRoutes = (opts: { kinds?: "ok" | "missing"; total?: number } = {}): Route[] => [
    {
      match: (u, b) => isLabs(u) && JSON.stringify(b?.metrics).includes("screenPageViews"),
      json: { rows: [{ metricValues: [{ value: "30" }, { value: "12" }] }], metadata: { timeZone: "America/Los_Angeles" } },
    },
    opts.kinds === "missing"
      ? {
          match: (u, b) => isLabs(u) && Array.isArray(b?.dimensions),
          status: 400,
          json: { error: { code: 400, status: "INVALID_ARGUMENT", message: "Field customEvent:export_for is not a valid dimension." } },
        }
      : {
          match: (u, b) => isLabs(u) && Array.isArray(b?.dimensions),
          json: { rows: [{ dimensionValues: [{ value: "laser" }, { value: "dither" }], metricValues: [{ value: "2" }] }] },
        },
    { match: (u) => isLabs(u), json: { rows: [{ metricValues: [{ value: String(opts.total ?? 5) }] }] } },
  ];

  function fetcherFor(opts: { kinds?: "ok" | "missing"; total?: number } = {}) {
    return fakeFetch([
      tokenRoute,
      ...searchRoutes(),
      inspectRoute({ verdict: "PASS", coverageState: "Submitted and indexed", lastCrawlTime: "2026-11-26T05:10:00Z" }),
      ...vercelRoutes(),
      vercelEventsRoute,
      ...hubRoutes(opts),
    ]);
  }

  async function read(from: string, to: string, opts: { kinds?: "ok" | "missing"; total?: number } = {}) {
    const { fetcher, calls } = fetcherFor(opts);
    const readout = await buildReadout(
      { slug: "image-dithering", from, to },
      { fetcher, env: ENV, now: new Date("2026-12-26T20:00:00Z"), registry: movedRegistry() },
    );
    // A checkpoint row for this range, to read its cells.
    readout.checkpoint = { name: "Test", date: to };
    const cells = checkpointRow(readout).replace(/^\| | \|$/g, "").split(" | ");
    const column = (header: string) => cells[2 + readout.exp.columns!.findIndex((k) => columnHeaderOf(k) === header)];
    return { readout, calls, column, text: formatReadout(readout) };
  }
  const columnHeaderOf = (k: string) => (k === "vercel.pageviews" ? "pageviews" : k.replace(/^vercel\.download:/, ""));

  it("reads the Retired project's last day from Notion", () => {
    expect(toOrganic(movedRegistry())["image-dithering"].vercel?.through).toBe(LAST_VERCEL_DAY);
    // Notion itself has Dither's project Retired on 2026-12-07, the day before the hub took over.
    expect(ORGANIC["image-dithering"].vercel?.through).toBe("2026-12-07");
  });

  it("a week before the move reads Vercel alone", async () => {
    const { readout, calls, column } = await read("2026-12-01", "2026-12-07");
    expect(calls.some((c) => isLabs(c.url))).toBe(false);
    expect(readout.hub).toBeNull();
    expect(column("pageviews")).toBe("22");
  });

  it("a week across the move adds Vercel through its last day to GA4 after, and says so", async () => {
    const { readout, calls, column, text } = await read("2026-12-05", "2026-12-11");
    const vercelUntil = calls.filter((c) => c.url.includes("api.vercel.com")).map((c) => new URL(c.url).searchParams.get("until"));
    expect(new Set(vercelUntil)).toEqual(new Set(["2026-12-08T23:59:59.999Z"]));
    const labs = calls.filter((c) => isLabs(c.url));
    expect(labs.every((c) => JSON.stringify(c.body?.dateRanges) === '[{"startDate":"2026-12-09","endDate":"2026-12-11"}]')).toBe(true);
    expect(JSON.stringify(labs[0].body?.dimensionFilter)).toContain('"value":"image-dithering"');
    expect(JSON.stringify(labs[0].body?.dimensionFilter)).toContain('"value":"visitor"');

    expect(readout.hub?.ok).toBe(true);
    expect(column("pageviews")).toBe("52 (Vercel 22 through 2026-12-08, GA4 30 from 2026-12-09)");
    expect(column("laser-dither")).toBe("3 (Vercel 1 through 2026-12-08, GA4 2 from 2026-12-09)");
    expect(column("screen-halftone")).toBe("0 (Vercel 0 through 2026-12-08, GA4 0 from 2026-12-09)");
    expect(text).toContain("Vercel project dither-halftone-generator (through 2026-12-08)");
    expect(text).toContain("### GA4, since the hub took the site over");
    expect(text).toContain("Page views: 30. Sessions: 12.");
  });

  it("a week after the move reads GA4 alone, and names it", async () => {
    const { readout, calls, column, text } = await read("2026-12-18", "2026-12-24");
    expect(calls.some((c) => c.url.includes("api.vercel.com"))).toBe(false);
    expect(readout.vercel).toBeNull();
    expect(column("pageviews")).toBe("30 (GA4)");
    expect(column("laser-dither")).toBe("2 (GA4)");
    expect(text).not.toContain("### Vercel Web Analytics");
    expect(text).toContain("GA4 Labs, experiment_slug = image-dithering, visitors only");
  });

  it("without export_for and mode dimensions in Labs, counts downloads in all and leaves the kinds unread", async () => {
    const { readout, column, text } = await read("2026-12-18", "2026-12-24", { kinds: "missing" });
    expect(readout.hub?.ok && readout.hub.value.downloadTotal).toBe(5);
    expect(column("pageviews")).toBe("30 (GA4)");
    expect(column("laser-dither")).toBe("—");
    expect(text).toContain("Downloads (`png_downloaded`): 5 in all.");
  });

  // Day 28, 2026-12-10: no downloads after the move left every kind "—".
  it("without the dimensions but with no downloads at all, counts each kind as 0", async () => {
    const { column } = await read("2026-12-05", "2026-12-11", { kinds: "missing", total: 0 });
    expect(column("laser-dither")).toBe("1 (Vercel 1 through 2026-12-08, GA4 0 from 2026-12-09)");
    expect(column("screen-halftone")).toBe("0 (Vercel 0 through 2026-12-08, GA4 0 from 2026-12-09)");
  });
});

