/**
 * Search Console for the organic readout (design Decisions 4–5): totals that
 * match the Performance view, top queries and pages, keyword-family rows,
 * and URL Inspection for key URLs. Search Console counts days in Pacific Time.
 */
import { googleJson, type Fetcher } from "./google";
import type { StoredSearchReading } from "./registry";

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
  /** Parts that came from a stored reading instead of Search Console (totals only). */
  stored?: StoredPart[];
}

export interface StoredPart {
  site: string;
  from: string;
  to: string;
  readOn: string;
  impressions: number;
  clicks: number;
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

/**
 * A retired property's stored reading as a result: its totals, and nothing
 * for queries, pages or keyword-family terms, since those weren't kept.
 */
export function storedSearchConsole(
  site: string,
  reading: StoredSearchReading,
  family: readonly string[],
): SearchConsoleResult {
  const { from, to, impressions, clicks, position, readOn } = reading;
  return {
    site,
    from,
    to,
    requestedTo: to,
    cut: false,
    freshFrom: null,
    lastImpressionDay: null,
    totals: { impressions, clicks, ctr: impressions ? clicks / impressions : 0, position },
    topQueries: [],
    topPages: [],
    family: family.map((term) => ({ term, row: null })),
    rareSearchesLeftOut: false,
    stored: [{ site, from, to, readOn, impressions, clicks }],
  };
}

/** The day after a YYYY-MM-DD date. */
export function nextDay(day: string): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

/**
 * Split a range across a site move: `previous` covers days through its
 * `through` date, `site` covers the rest. Returns one window per property the
 * range touches, oldest first.
 */
export function propertyWindows(
  sc: { site: string; previous?: { site: string; through: string } },
  from: string,
  to: string,
): { site: string; from: string; to: string }[] {
  const prev = sc.previous;
  if (!prev || from > prev.through) return [{ site: sc.site, from, to }];
  if (to <= prev.through) return [{ site: prev.site, from, to }];
  return [
    { site: prev.site, from, to: prev.through },
    { site: sc.site, from: nextDay(prev.through), to },
  ];
}

function mergeRows(rows: SearchRow[]): SearchRow[] {
  const byKey = new Map<string, SearchRow>();
  for (const r of rows) {
    const m = byKey.get(r.key);
    if (!m) {
      byKey.set(r.key, { ...r });
      continue;
    }
    const impressions = m.impressions + r.impressions;
    m.position = impressions ? (m.position * m.impressions + r.position * r.impressions) / impressions : m.position;
    m.impressions = impressions;
    m.clicks += r.clicks;
    m.ctr = impressions ? m.clicks / impressions : 0;
  }
  return [...byKey.values()];
}

/**
 * Combine per-property results into one, oldest first: impressions and clicks
 * add up, position is weighted by impressions, rows with the same key merge.
 * Search Console data is per property, so a site that moved is read in pieces.
 */
export function combineSearchConsole(parts: SearchConsoleResult[]): SearchConsoleResult {
  if (parts.length === 1) return parts[0];
  const first = parts[0];
  const last = parts[parts.length - 1];
  const impressions = parts.reduce((n, p) => n + p.totals.impressions, 0);
  const clicks = parts.reduce((n, p) => n + p.totals.clicks, 0);
  const weighted = parts.reduce((n, p) => n + (p.totals.position ?? 0) * p.totals.impressions, 0);
  const lastDays = parts.map((p) => p.lastImpressionDay).filter((d): d is string => d !== null).sort();
  return {
    site: last.site,
    from: first.from,
    to: last.to,
    requestedTo: last.requestedTo,
    cut: last.cut,
    freshFrom: last.freshFrom,
    lastImpressionDay: lastDays.at(-1) ?? null,
    totals: {
      impressions,
      clicks,
      ctr: impressions ? clicks / impressions : 0,
      position: impressions ? weighted / impressions : null,
    },
    topQueries: mergeRows(parts.flatMap((p) => p.topQueries)).sort(byClicksThenImpressions).slice(0, 10),
    topPages: mergeRows(parts.flatMap((p) => p.topPages)).sort(byClicksThenImpressions).slice(0, 10),
    family: first.family.map(({ term }) => {
      const rows = parts.map((p) => p.family.find((f) => f.term === term)?.row).filter((r): r is SearchRow => !!r);
      return { term, row: rows.length ? mergeRows(rows)[0] : null };
    }),
    rareSearchesLeftOut: parts.some((p) => p.rareSearchesLeftOut),
    ...(parts.some((p) => p.stored) ? { stored: parts.flatMap((p) => p.stored ?? []) } : {}),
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
