/**
 * Vercel Web Analytics for the organic readout (design Decision 7). Tried on
 * every run; any failure becomes a dashboard-only result carrying Vercel's
 * status and message, never a zero. Production data only (the API default).
 */
import type { Fetcher } from "./google";
import type { VercelSource } from "./registry";

export const VERCEL_TOKEN_REFERENCE = "op://BHD Labs/Vercel/token";

export type VercelResult =
  | {
      ok: true;
      /** Page views outside the excluded (download) prefix. */
      pageViews: number;
      /** Page views of `<prefix><kind>`, per download kind. */
      downloads: Record<string, number>;
      /** The custom event's count as a cross-check; null when it couldn't be read. */
      customEvents: number | null;
    }
  | { ok: false; reason: string };

interface AggregateResponse {
  data?: Record<string, unknown>[];
  error?: { code?: string; message?: string };
}

class VercelReadError extends Error {}

async function aggregate(
  kind: "visits" | "events",
  params: Record<string, string>,
  token: string,
  fetcher: Fetcher,
): Promise<Record<string, unknown>[]> {
  const url = new URL(`https://api.vercel.com/v1/query/web-analytics/${kind}/aggregate`);
  for (const [k, v] of Object.entries(params)) url.searchParams.append(k, v);
  const res = await fetcher(url.toString(), { headers: { Authorization: `Bearer ${token}` } });
  let body: AggregateResponse = {};
  try {
    body = (await res.json()) as AggregateResponse;
  } catch {
    // Non-JSON body; the status says enough.
  }
  if (!res.ok) throw new VercelReadError(`${res.status} ${body.error?.message ?? res.statusText}`.trim());
  if (!Array.isArray(body.data)) throw new VercelReadError("Vercel answered without a data list");
  return body.data;
}

/**
 * Page-view rows carry `pageviews` and event rows carry `count` (both seen
 * live 2026-12-01, alongside `visitors`). A row without its field is unread,
 * never zero.
 */
function count(row: Record<string, unknown>, field: "pageviews" | "count"): number {
  const value = row[field];
  if (typeof value !== "number") {
    throw new VercelReadError(
      `Vercel answered without ${field} (fields: ${Object.keys(row).join(", ") || "none"})`,
    );
  }
  return value;
}

export async function readVercel(
  input: VercelSource & { from: string; to: string },
  token: string | undefined,
  fetcher: Fetcher,
): Promise<VercelResult> {
  if (!token) return { ok: false, reason: `VERCEL_TOKEN is not set (${VERCEL_TOKEN_REFERENCE})` };
  // A bare date as `until` means the start of that day (seen live 2026-12-01:
  // until=2026-11-30 came back as 2026-11-30T01:00Z), so send whole UTC days.
  const scope = {
    projectId: input.projectId,
    teamId: input.teamId,
    since: `${input.from}T00:00:00.000Z`,
    until: `${input.to}T23:59:59.999Z`,
  };

  // Filters run on Vercel's side, so the 100-group cap and its "Others"
  // bucket never mix downloads into page views. Grouping by environment under
  // a production filter gives one total row. Setting a filter replaces the
  // API's default production-only filter, so it is restated each time.
  const production = "environment eq 'production'";
  const prefix = input.excludePathPrefix;
  const downloadPaths = (input.downloads ?? []).map((kind) => `${prefix ?? "/"}${kind}`);

  let pageViews: number;
  const downloads: Record<string, number> = {};
  try {
    const totals = await aggregate(
      "visits",
      {
        ...scope,
        by: "environment",
        filter: prefix ? `${production} and not startswith(requestPath, '${prefix}')` : production,
      },
      token,
      fetcher,
    );
    pageViews = totals.reduce((s, r) => s + count(r, "pageviews"), 0);

    if (downloadPaths.length > 0) {
      const quoted = downloadPaths.map((p) => `'${p}'`).join(", ");
      const rows = await aggregate(
        "visits",
        { ...scope, by: "requestPath", filter: `${production} and requestPath in (${quoted})`, limit: "100" },
        token,
        fetcher,
      );
      for (const kind of input.downloads ?? []) {
        const row = rows.find((r) => r.requestPath === `${prefix ?? "/"}${kind}`);
        downloads[kind] = row ? count(row, "pageviews") : 0;
      }
    }
  } catch (err) {
    return { ok: false, reason: err instanceof Error ? err.message : String(err) };
  }

  let customEvents: number | null = null;
  if (input.customEvent) {
    try {
      const events = await aggregate(
        "events",
        { ...scope, by: "eventName", filter: `${production} and eventName eq '${input.customEvent}'` },
        token,
        fetcher,
      );
      const row = events.find((r) => r.eventName === input.customEvent);
      customEvents = row ? count(row, "count") : 0;
    } catch {
      customEvents = null; // A cross-check only: page views above are the record.
    }
  }

  return { ok: true, pageViews, downloads, customEvents };
}
