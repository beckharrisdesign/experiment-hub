/**
 * A site the hub took over, counted from GA4 (bde-dither-on-hub D6). Once the
 * hub serves it, its old Vercel project stops counting; the hub's tag sends
 * every page view and event to Labs with `experiment_slug`, so the readout
 * reads Labs filtered to that slug, visitors only.
 */
import { LABS_PROPERTY_ID } from "../instrumentation/model";
import { GoogleApiError, googleJson, type Fetcher } from "./google";

export interface HubGa4Result {
  propertyId: string;
  slug: string;
  from: string;
  to: string;
  timeZone: string | null;
  pageViews: number;
  sessions: number;
  /** Download events, all kinds. */
  downloadTotal: number;
  /**
   * Per download kind (`<export_for>-<mode>`, as Vercel's `/downloaded/<kind>`
   * paths name them); null when Labs has no custom dimensions for those
   * parameters, so only the total could be read.
   */
  downloads: Record<string, number> | null;
}

interface RunReportResponse {
  rows?: { dimensionValues?: { value?: string }[]; metricValues?: { value?: string }[] }[];
  metadata?: { timeZone?: string };
}

const exact = (fieldName: string, value: string) => ({
  filter: { fieldName, stringFilter: { matchType: "EXACT", value } },
});

export async function readHubGa4(
  input: { slug: string; from: string; to: string; downloadEvent?: string; downloadKinds?: readonly string[] },
  token: string,
  fetcher: Fetcher,
): Promise<HubGa4Result> {
  const url = `https://analyticsdata.googleapis.com/v1beta/properties/${LABS_PROPERTY_ID}:runReport`;
  const dateRanges = [{ startDate: input.from, endDate: input.to }];
  const visitors = [exact("customEvent:experiment_slug", input.slug), exact("customEvent:traffic_type", "visitor")];

  const totals = await googleJson<RunReportResponse>(url, token, fetcher, {
    dateRanges,
    metrics: [{ name: "screenPageViews" }, { name: "sessions" }],
    dimensionFilter: { andGroup: { expressions: visitors } },
  });
  const metric = (i: number) => Number(totals.rows?.[0]?.metricValues?.[i]?.value ?? 0);

  let downloadTotal = 0;
  let downloads: Record<string, number> | null = null;
  if (input.downloadEvent) {
    const filter = { andGroup: { expressions: [...visitors, exact("eventName", input.downloadEvent)] } };
    try {
      const byKind = await googleJson<RunReportResponse>(url, token, fetcher, {
        dateRanges,
        dimensions: [{ name: "customEvent:export_for" }, { name: "customEvent:mode" }],
        metrics: [{ name: "eventCount" }],
        dimensionFilter: filter,
      });
      downloads = Object.fromEntries((input.downloadKinds ?? []).map((k) => [k, 0]));
      for (const r of byKind.rows ?? []) {
        const [exportFor, mode] = (r.dimensionValues ?? []).map((v) => v.value ?? "");
        const n = Number(r.metricValues?.[0]?.value ?? 0);
        const kind = `${exportFor}-${mode}`;
        downloads[kind] = (downloads[kind] ?? 0) + n;
        downloadTotal += n;
      }
    } catch (err) {
      // Labs without `export_for` / `mode` dimensions answers 400: count them all together.
      if (!(err instanceof GoogleApiError && err.status === 400)) throw err;
      const total = await googleJson<RunReportResponse>(url, token, fetcher, {
        dateRanges,
        metrics: [{ name: "eventCount" }],
        dimensionFilter: filter,
      });
      downloadTotal = Number(total.rows?.[0]?.metricValues?.[0]?.value ?? 0);
    }
  }

  return {
    propertyId: LABS_PROPERTY_ID,
    slug: input.slug,
    from: input.from,
    to: input.to,
    timeZone: totals.metadata?.timeZone ?? null,
    // No rows means no visits matched: a real zero.
    pageViews: metric(0),
    sessions: metric(1),
    downloadTotal,
    downloads,
  };
}
