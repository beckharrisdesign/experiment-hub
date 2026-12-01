/**
 * GA4 for the organic readout (design Decision 6): sessions and key events
 * for a date range. GA4 applies the property's own time zone to the dates.
 */
import { googleJson, type Fetcher } from "./google";

export interface Ga4Result {
  propertyId: string;
  timeZone: string | null;
  sessions: number;
  keyEvents: { name: string; count: number }[];
}

interface RunReportResponse {
  rows?: { dimensionValues?: { value: string }[]; metricValues?: { value: string }[] }[];
  metadata?: { timeZone?: string };
}

export async function readGa4(
  input: { propertyId: string; from: string; to: string },
  token: string,
  fetcher: Fetcher,
): Promise<Ga4Result> {
  const url = `https://analyticsdata.googleapis.com/v1beta/properties/${input.propertyId}:runReport`;
  const dateRanges = [{ startDate: input.from, endDate: input.to }];

  const sessions = await googleJson<RunReportResponse>(url, token, fetcher, {
    dateRanges,
    metrics: [{ name: "sessions" }],
  });
  const events = await googleJson<RunReportResponse>(url, token, fetcher, {
    dateRanges,
    dimensions: [{ name: "eventName" }],
    metrics: [{ name: "keyEvents" }],
  });

  return {
    propertyId: input.propertyId,
    timeZone: sessions.metadata?.timeZone ?? null,
    // No rows means GA4 recorded no sessions in the range: a real zero.
    sessions: Number(sessions.rows?.[0]?.metricValues?.[0]?.value ?? 0),
    keyEvents: (events.rows ?? [])
      .map((r) => ({ name: r.dimensionValues?.[0]?.value ?? "", count: Number(r.metricValues?.[0]?.value ?? 0) }))
      .filter((e) => e.count > 0)
      .sort((a, b) => b.count - a.count),
  };
}
