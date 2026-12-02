import { describe, it, expect } from "vitest";
import { mkdir, mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  ORGANIC_EXPERIMENTS,
  UnregisteredExperimentError,
  checkpointRange,
  organicExperiment,
  type OrganicExperiment,
} from "../lib/organic/registry";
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
    const exp = organicExperiment("image-dithering");
    expect(exp.searchConsole?.site).toBe(SITE);
    expect(exp.vercel?.projectId).toBe("prj_zzPmzW4cVZnaGS67a4QzhQzqfOjU");
    expect(exp.keywordFamily).toHaveLength(6);
  });

  it("registers Seed Organizer's GA4 property", () => {
    expect(organicExperiment("simple-seed-organizer").ga4?.propertyId).toBe("383008267");
  });

  it("registers all four sites with a Search Console property", () => {
    for (const slug of ["image-dithering", "simple-seed-organizer", "peace-love-and-compost", "mvds"]) {
      expect(organicExperiment(slug).searchConsole?.site).toBeTruthy();
    }
    expect(organicExperiment("peace-love-and-compost").ga4?.propertyId).toBe("388472804");
    expect(organicExperiment("mvds").vercel?.projectId).toBe("prj_eo3CjqK3eJTd41bcfWicvQNs7ZPC");
  });

  it("every key URL sits inside its Search Console property, so URL Inspection accepts it", () => {
    for (const exp of Object.values(ORGANIC_EXPERIMENTS) as OrganicExperiment[]) {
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

  it("refuses an unregistered slug and says where the registry is", () => {
    expect(() => organicExperiment("not-an-experiment")).toThrow(UnregisteredExperimentError);
    expect(() => organicExperiment("not-an-experiment")).toThrow(/lib\/organic\/registry\.ts/);
  });

  it("turns a checkpoint name into a day-0-to-date range", () => {
    const exp = organicExperiment("image-dithering");
    expect(checkpointRange(exp, "Day 28")).toEqual({
      from: "2026-11-12",
      to: "2026-12-10",
      checkpoint: { name: "Day 28", date: "2026-12-10" },
    });
    expect(() => checkpointRange(exp, "Day 99")).toThrow(/Day 7, Day 28, Week 6 \(decision\)/);
  });

  it("every column key in the registry is one the formatter knows", () => {
    for (const exp of Object.values(ORGANIC_EXPERIMENTS) as OrganicExperiment[]) {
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
      `Search Console: the Google account behind the readout can't read ${SITE}. Share it with that account, or fix the registry entry.`,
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
  const vercel = ORGANIC_EXPERIMENTS["image-dithering"].vercel;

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
      buildReadout({ slug: "nope", from: "2026-11-01", to: "2026-11-30" }, { fetcher, env: ENV, now: NOW }),
    ).rejects.toThrow(UnregisteredExperimentError);
    expect(calls).toHaveLength(0);
  });

  it("names its sources and prints the dashboard line when Vercel doesn't answer", async () => {
    const { fetcher } = dither(404);
    const readout = await buildReadout(
      { slug: "image-dithering", from: "2026-11-12", to: "2026-11-30" },
      { fetcher, env: ENV, now: NOW },
    );
    const md = formatReadout(readout);
    expect(md).toContain("## Organic readout: image-dithering, 2026-11-12 to 2026-11-30");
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
      { fetcher, env: ENV, now: NOW },
    );
    expect(checkpointRow(readout)).toBe("| Day 7 | 2026-11-19 | 4 | 1 | 115.3 | yes | — | — | — | — | — |");
  });

  it("fills the Vercel columns when the API answers", async () => {
    const { fetcher } = dither(200);
    const readout = await buildReadout(
      { slug: "image-dithering", checkpoint: "Day 7" },
      { fetcher, env: ENV, now: NOW },
    );
    expect(checkpointRow(readout)).toBe("| Day 7 | 2026-11-19 | 4 | 1 | 115.3 | yes | 22 | 1 | 1 | 0 | 0 |");
  });

  it("keeps printing other sources when Google sign-in fails", async () => {
    const { fetcher } = dither(404);
    const readout = await buildReadout(
      { slug: "image-dithering", from: "2026-11-12", to: "2026-11-30" },
      { fetcher, env: { VERCEL_TOKEN: "v" }, now: NOW },
    );
    const md = formatReadout(readout);
    expect(md).toMatch(/Search Console: GOOGLE_READOUT_CLIENT_ID, .* not set/);
    expect(md).toContain("Read from the Vercel dashboard");
  });

  it("says when an experiment has no site analytics registered", async () => {
    const registry = {
      "search-only": { searchConsole: { site: SITE }, keyUrls: [], keywordFamily: [] },
    } satisfies Record<string, OrganicExperiment>;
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
    const registry = {
      moved: { searchConsole: moved, keyUrls: [], keywordFamily: ["image dithering"] },
    } satisfies Record<string, OrganicExperiment>;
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

  it("combines nothing when only one property is involved", () => {
    const one = { site: SITE, from: "a", to: "b", requestedTo: "b", cut: false, freshFrom: null, lastImpressionDay: null,
      totals: { impressions: 0, clicks: 0, ctr: 0, position: null }, topQueries: [], topPages: [], family: [], rareSearchesLeftOut: false };
    expect(combineSearchConsole([one])).toBe(one);
  });
});

