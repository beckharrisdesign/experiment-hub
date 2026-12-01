/**
 * Search Console for the organic readout (design Decisions 4–5): totals that
 * match the Performance view, top queries and pages, keyword-family rows,
 * and URL Inspection for key URLs. Search Console counts days in Pacific Time.
 */
import { googleJson, type Fetcher } from "./google";

const BASE = "https://searchconsole.googleapis.com";
export const SEARCH_CONSOLE_TIME_ZONE = "America/Los_Angeles";

export interface SearchTotals {
  impressions: number;
  clicks: number;
  ctr: number;
  /** Impression-weighted average position; null when there were no impressions. */
  position: number | null;
}

export interface SearchRow {
  key: string;
  impressions: number;
  clicks: number;
  ctr: number;
  position: number;
}

export interface SearchConsoleResult {
  site: string;
  from: string;
  /** The last day counted: the requested end, or today (Pacific) if that came first. */
  to: string;
  requestedTo: string;
  cut: boolean;
  /** First day Search Console says is still being processed, if the range reaches it. */
  freshFrom: string | null;
  /** Last day in the range with any impressions; null if none. */
  lastImpressionDay: string | null;
  totals: SearchTotals;
  topQueries: SearchRow[];
  topPages: SearchRow[];
  family: { term: string; row: SearchRow | null }[];
  /** True when the query rows add up to fewer impressions than the totals. */
  rareSearchesLeftOut: boolean;
}

interface ApiRow {
  keys?: string[];
  clicks: number;
  impressions: number;
  ctr: number;
  position: number;
}

interface QueryResponse {
  rows?: ApiRow[];
  metadata?: { firstIncompleteDate?: string };
}

export function dateIn(timeZone: string, at: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(at);
}

function toRow(r: ApiRow): SearchRow {
  return { key: r.keys?.[0] ?? "", impressions: r.impressions, clicks: r.clicks, ctr: r.ctr, position: r.position };
}

const byClicksThenImpressions = (a: SearchRow, b: SearchRow) =>
  b.clicks - a.clicks || b.impressions - a.impressions;

export async function readSearchConsole(
  input: { site: string; from: string; to: string; family: readonly string[] },
  token: string,
  fetcher: Fetcher,
  now = new Date(),
): Promise<SearchConsoleResult> {
  const today = dateIn(SEARCH_CONSOLE_TIME_ZONE, now);
  const to = input.to > today ? today : input.to;
  const url = `${BASE}/webmasters/v3/sites/${encodeURIComponent(input.site)}/searchAnalytics/query`;
  // "all" includes fresh, not-yet-final days, as the Performance view does by default.
  const base = { startDate: input.from, endDate: to, type: "web", dataState: "all" };
  const query = (extra: Record<string, unknown>) => googleJson<QueryResponse>(url, token, fetcher, { ...base, ...extra });

  const dates = await query({ dimensions: ["date"], rowLimit: 25000 });
  const totalsResponse = await query({});
  const queries = await query({ dimensions: ["query"], rowLimit: 25000 });
  const pages = await query({ dimensions: ["page"], rowLimit: 10 });

  const family: SearchConsoleResult["family"] = [];
  for (const term of input.family) {
    // Filters in one group can only be ANDed, so each term is its own query.
    const res = await query({
      dimensions: ["query"],
      dimensionFilterGroups: [{ filters: [{ dimension: "query", operator: "equals", expression: term }] }],
      rowLimit: 1,
    });
    const row = res.rows?.[0];
    family.push({ term, row: row ? toRow(row) : null });
  }

  const t = totalsResponse.rows?.[0];
  const totals: SearchTotals = t
    ? { impressions: t.impressions, clicks: t.clicks, ctr: t.ctr, position: t.position }
    : { impressions: 0, clicks: 0, ctr: 0, position: null };
  const queryRows = (queries.rows ?? []).map(toRow);
  const queryImpressions = queryRows.reduce((sum, r) => sum + r.impressions, 0);
  // Fresh-data date rows can come back with 0 impressions, so keep only days that had some.
  const dateKeys = (dates.rows ?? [])
    .filter((r) => r.impressions > 0)
    .map((r) => r.keys?.[0] ?? "")
    .filter(Boolean)
    .sort();

  return {
    site: input.site,
    from: input.from,
    to,
    requestedTo: input.to,
    cut: to !== input.to,
    freshFrom: dates.metadata?.firstIncompleteDate ?? null,
    lastImpressionDay: dateKeys.at(-1) ?? null,
    totals,
    topQueries: [...queryRows].sort(byClicksThenImpressions).slice(0, 10),
    topPages: (pages.rows ?? []).map(toRow).sort(byClicksThenImpressions),
    family,
    rareSearchesLeftOut: queryImpressions < totals.impressions,
  };
}

export interface IndexRow {
  url: string;
  onGoogle: boolean;
  /** The UI's words: "URL is on Google" or "URL is not on Google". */
  verdict: string;
  coverageState: string;
  /** YYYY-MM-DD in Pacific Time, or "never crawled". */
  lastCrawl: string;
}

interface InspectResponse {
  inspectionResult?: {
    indexStatusResult?: { verdict?: string; coverageState?: string; lastCrawlTime?: string };
  };
}

export async function inspectUrls(
  site: string,
  urls: readonly string[],
  token: string,
  fetcher: Fetcher,
): Promise<IndexRow[]> {
  const rows: IndexRow[] = [];
  for (const url of urls) {
    const res = await googleJson<InspectResponse>(`${BASE}/v1/urlInspection/index:inspect`, token, fetcher, {
      inspectionUrl: url,
      siteUrl: site,
      languageCode: "en-US",
    });
    const status = res.inspectionResult?.indexStatusResult ?? {};
    const onGoogle = status.verdict === "PASS";
    const crawled = status.lastCrawlTime && !status.lastCrawlTime.startsWith("1970-");
    rows.push({
      url,
      onGoogle,
      verdict: onGoogle ? "URL is on Google" : "URL is not on Google",
      coverageState: status.coverageState ?? "unknown",
      lastCrawl: crawled ? dateIn(SEARCH_CONSOLE_TIME_ZONE, new Date(status.lastCrawlTime as string)) : "never crawled",
    });
  }
  return rows;
}
