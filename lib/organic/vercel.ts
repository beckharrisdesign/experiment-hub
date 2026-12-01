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

function count(row: Record<string, unknown>): number {
  if (typeof row.count !== "number") {
    throw new VercelReadError(`Vercel answered without counts (fields: ${Object.keys(row).join(", ") || "none"})`);
  }
  return row.count;
}

export async function readVercel(
  input: VercelSource & { from: string; to: string },
  token: string | undefined,
  fetcher: Fetcher,
): Promise<VercelResult> {
  if (!token) return { ok: false, reason: `VERCEL_TOKEN is not set (${VERCEL_TOKEN_REFERENCE})` };
  const scope = { projectId: input.projectId, teamId: input.teamId, since: input.from, until: input.to };

  let rows: Record<string, unknown>[];
  try {
    rows = await aggregate("visits", { ...scope, by: "requestPath", limit: "100" }, token, fetcher);
    rows.forEach(count);
  } catch (err) {
    return { ok: false, reason: err instanceof Error ? err.message : String(err) };
  }

  const prefix = input.excludePathPrefix;
  const pathOf = (r: Record<string, unknown>) => String(r.requestPath ?? "");
  const pageViews = rows.filter((r) => !prefix || !pathOf(r).startsWith(prefix)).reduce((s, r) => s + count(r), 0);
  const downloads: Record<string, number> = {};
  for (const kind of input.downloads ?? []) {
    const row = rows.find((r) => pathOf(r) === `${prefix ?? "/"}${kind}`);
    downloads[kind] = row ? count(row) : 0;
  }

  let customEvents: number | null = null;
  if (input.customEvent) {
    try {
      const events = await aggregate(
        "events",
        { ...scope, by: "eventName", filter: `eventName eq '${input.customEvent}'` },
        token,
        fetcher,
      );
      const row = events.find((r) => r.eventName === input.customEvent);
      customEvents = row ? count(row) : 0;
    } catch {
      customEvents = null; // A cross-check only: page views above are the record.
    }
  }

  return { ok: true, pageViews, downloads, customEvents };
}
