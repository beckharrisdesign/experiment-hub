/**
 * GA4 reads for the instrumentation collector (task 3.15, design D5 and D10).
 * Plain JSON with a token, like `lib/organic/ga4.ts`; the fetcher is passed
 * in so tests never touch the network.
 *
 * Each property is read by host, event, `experiment_slug` and `traffic_type`.
 * A property that hasn't registered those dimensions answers 400; it is read
 * again without them, and the read says so, so its counts land in
 * "unlabelled" rather than crashing the run or passing for visitors.
 */
import { GoogleApiError, googleJson, type Fetcher } from "../organic/google";
import type { EventRow, PropertyRead } from "./model";

export const LABELLED_DIMENSIONS = [
  "hostName",
  "eventName",
  "customEvent:experiment_slug",
  "customEvent:traffic_type",
] as const;
export const UNLABELLED_DIMENSIONS = ["hostName", "eventName"] as const;
export const METRICS = ["eventCount", "keyEvents"] as const;

const DATA_API = "https://analyticsdata.googleapis.com/v1beta";
const ADMIN_API = "https://analyticsadmin.googleapis.com/v1beta";
const PAGE = 100_000;

interface RunReportResponse {
  rows?: { dimensionValues?: { value?: string }[]; metricValues?: { value?: string }[] }[];
  rowCount?: number;
}

export function reportBody(window: { from: string; to: string }, dimensions: readonly string[], offset = 0) {
  return {
    dateRanges: [{ startDate: window.from, endDate: window.to }],
    dimensions: dimensions.map((name) => ({ name })),
    metrics: METRICS.map((name) => ({ name })),
    limit: PAGE,
    offset,
  };
}

/** Data API rows as `EventRow`s, in `dimensions` order. */
export function parseReport(response: RunReportResponse, labelled: boolean): EventRow[] {
  return (response.rows ?? []).map((r) => {
    const d = (r.dimensionValues ?? []).map((v) => v.value ?? "");
    const m = (r.metricValues ?? []).map((v) => Number(v.value ?? 0));
    return {
      host: d[0] ?? "",
      event: d[1] ?? "",
      ...(labelled ? { slug: d[2], traffic: d[3] } : {}),
      count: m[0] ?? 0,
      keyEvents: m[1] ?? 0,
    };
  });
}

async function runReport(
  propertyId: string,
  window: { from: string; to: string },
  dimensions: readonly string[],
  token: string,
  fetcher: Fetcher,
): Promise<RunReportResponse> {
  const url = `${DATA_API}/properties/${propertyId}:runReport`;
  const first = await googleJson<RunReportResponse>(url, token, fetcher, reportBody(window, dimensions));
  const rows = [...(first.rows ?? [])];
  while (first.rowCount && rows.length < first.rowCount) {
    const next = await googleJson<RunReportResponse>(url, token, fetcher, reportBody(window, dimensions, rows.length));
    if (!next.rows?.length) break;
    rows.push(...next.rows);
  }
  return { rows, rowCount: first.rowCount };
}

/** The property's key events from the Admin API, or the reason it couldn't say. */
export async function readKeyEvents(
  propertyId: string,
  token: string,
  fetcher: Fetcher,
): Promise<{ names: string[] } | { error: string }> {
  try {
    const names: string[] = [];
    let pageToken: string | undefined;
    do {
      const q = new URLSearchParams({ pageSize: "200", ...(pageToken ? { pageToken } : {}) });
      const res = await googleJson<{ keyEvents?: { eventName?: string }[]; nextPageToken?: string }>(
        `${ADMIN_API}/properties/${propertyId}/keyEvents?${q}`,
        token,
        fetcher,
      );
      names.push(...(res.keyEvents ?? []).map((k) => k.eventName ?? "").filter(Boolean));
      pageToken = res.nextPageToken || undefined;
    } while (pageToken);
    return { names };
  } catch (err) {
    return { error: describe(err) };
  }
}

/** The property's and its account's display names, when the Admin API answers. */
async function readNames(
  propertyId: string,
  token: string,
  fetcher: Fetcher,
): Promise<{ name?: string; account?: string }> {
  try {
    const p = await googleJson<{ displayName?: string; parent?: string }>(`${ADMIN_API}/properties/${propertyId}`, token, fetcher);
    let account = p.parent?.replace("accounts/", "");
    if (p.parent) {
      try {
        const a = await googleJson<{ displayName?: string }>(`${ADMIN_API}/${p.parent}`, token, fetcher);
        if (a.displayName) account = `${a.displayName} (${account})`;
      } catch {
        // The account's id alone is still useful.
      }
    }
    return { name: p.displayName, account };
  } catch {
    return {};
  }
}

export async function readProperty(
  propertyId: string,
  window: { from: string; to: string },
  token: string,
  fetcher: Fetcher,
): Promise<PropertyRead> {
  const [names, keyEvents] = await Promise.all([
    readNames(propertyId, token, fetcher),
    readKeyEvents(propertyId, token, fetcher),
  ]);
  try {
    const report = await runReport(propertyId, window, LABELLED_DIMENSIONS, token, fetcher);
    return { propertyId, ...names, labelled: true, rows: parseReport(report, true), keyEvents };
  } catch (err) {
    if (!(err instanceof GoogleApiError) || err.status !== 400) {
      return { propertyId, ...names, labelled: false, rows: [], keyEvents, error: describe(err) };
    }
    const fallbackReason = `experiment_slug or traffic_type isn't a dimension on this property (${err.message})`;
    try {
      const report = await runReport(propertyId, window, UNLABELLED_DIMENSIONS, token, fetcher);
      return { propertyId, ...names, labelled: false, fallbackReason, rows: parseReport(report, false), keyEvents };
    } catch (again) {
      return { propertyId, ...names, labelled: false, fallbackReason, rows: [], keyEvents, error: describe(again) };
    }
  }
}

function describe(err: unknown): string {
  if (err instanceof GoogleApiError) return `${err.status} ${err.reason}: ${err.message}`.slice(0, 300);
  return (err instanceof Error ? err.message : String(err)).slice(0, 300);
}
