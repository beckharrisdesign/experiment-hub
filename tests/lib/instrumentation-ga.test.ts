/**
 * instrument-from-day-one, task 3.15: reading a GA4 property for the
 * collector. A property that hasn't registered experiment_slug and
 * traffic_type answers 400; it is read again unfiltered and the read says so.
 * A fake fetcher stands in for Google.
 */
import { describe, expect, it } from "vitest";
import { LABELLED_DIMENSIONS, readProperty, UNLABELLED_DIMENSIONS } from "@/lib/instrumentation/ga";
import { attributeEvents } from "@/lib/instrumentation/model";
import type { Fetcher } from "@/lib/organic/google";

const WINDOW = { from: "2026-10-06", to: "2026-12-05" };

type Route = (url: string, body: any) => { status: number; json: unknown } | undefined;

function fakeFetch(...routes: Route[]) {
  const calls: { url: string; body: any }[] = [];
  const fetcher = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    const body = init?.body ? JSON.parse(String(init.body)) : undefined;
    calls.push({ url, body });
    for (const route of routes) {
      const hit = route(url, body);
      if (hit) return new Response(JSON.stringify(hit.json), { status: hit.status, headers: { "Content-Type": "application/json" } });
    }
    return new Response(JSON.stringify({ error: { code: 404, message: "no route", status: "NOT_FOUND" } }), { status: 404 });
  }) as Fetcher;
  return { fetcher, calls };
}

const dims = (body: any): string[] => (body?.dimensions ?? []).map((d: { name: string }) => d.name);
const reportRow = (values: string[], count: number, keyEvents = 0) => ({
  dimensionValues: values.map((value) => ({ value })),
  metricValues: [{ value: String(count) }, { value: String(keyEvents) }],
});

const admin: Route = (url) => {
  if (url.endsWith("/properties/506820302")) return { status: 200, json: { displayName: "Labs", parent: "accounts/418711947" } };
  if (url.endsWith("/accounts/418711947")) return { status: 200, json: { displayName: "BHD Labs" } };
  if (url.includes("/keyEvents")) return { status: 200, json: { keyEvents: [{ eventName: "purchase" }] } };
  return undefined;
};

describe("readProperty", () => {
  it("reads host, event, slug and traffic type, with the property's key events", async () => {
    const { fetcher, calls } = fakeFetch(admin, (url, body) =>
      url.endsWith(":runReport")
        ? {
            status: 200,
            json: {
              rowCount: 2,
              rows: [
                reportRow(["labs.beckharrisdesign.com", "purchase", "etsy-listing-kit", "visitor"], 3, 3),
                reportRow(["labs.beckharrisdesign.com", "page_view", "(not set)", "internal"], 9),
              ],
            },
          }
        : undefined,
    );
    const read = await readProperty("506820302", WINDOW, "token", fetcher);

    expect(read).toMatchObject({ propertyId: "506820302", name: "Labs", account: "BHD Labs (418711947)", labelled: true });
    expect(read.keyEvents).toEqual({ names: ["purchase"] });
    expect(read.rows).toEqual([
      { host: "labs.beckharrisdesign.com", event: "purchase", slug: "etsy-listing-kit", traffic: "visitor", count: 3, keyEvents: 3 },
      { host: "labs.beckharrisdesign.com", event: "page_view", slug: "(not set)", traffic: "internal", count: 9, keyEvents: 0 },
    ]);
    const report = calls.find((c) => c.url.endsWith(":runReport"))!;
    expect(dims(report.body)).toEqual([...LABELLED_DIMENSIONS]);
    expect(report.body.dateRanges).toEqual([{ startDate: "2026-10-06", endDate: "2026-12-05" }]);
  });

  it("falls back to the unfiltered report when the property hasn't registered the dimensions, and records it", async () => {
    const { fetcher, calls } = fakeFetch(admin, (url, body) => {
      if (!url.endsWith(":runReport")) return undefined;
      if (dims(body).includes("customEvent:traffic_type")) {
        return {
          status: 400,
          json: { error: { code: 400, status: "INVALID_ARGUMENT", message: "Field customEvent:traffic_type is not a valid dimension." } },
        };
      }
      return { status: 200, json: { rowCount: 1, rows: [reportRow(["simpleseedorganizer.app", "sign_up"], 5)] } };
    });
    const read = await readProperty("383008267", WINDOW, "token", fetcher);

    expect(read.labelled).toBe(false);
    expect(read.error).toBeUndefined();
    expect(read.fallbackReason).toMatch(/isn't a dimension on this property \(Field customEvent:traffic_type is not a valid dimension\.\)/);
    expect(read.rows).toEqual([{ host: "simpleseedorganizer.app", event: "sign_up", count: 5, keyEvents: 0 }]);
    expect(calls.filter((c) => c.url.endsWith(":runReport")).map((c) => dims(c.body))).toEqual([
      [...LABELLED_DIMENSIONS],
      [...UNLABELLED_DIMENSIONS],
    ]);

    // Its counts land in unlabelled, never in visitor.
    const registry = {
      experiments: {
        seeds: {
          slug: "seeds",
          name: "Seeds",
          public: true,
          keyUrls: [],
          keywordFamily: [],
          checkpoints: [],
          assets: [{ row: "r", hubUse: "GA4 property" as const, identifier: "383008267", retired: false }],
        },
      },
    };
    expect(attributeEvents([read], registry, []).bySlug.get("seeds")!.traffic).toEqual({
      visitor: 0,
      internal: 0,
      dev: 0,
      unlabelled: 5,
    });
  });

  it("keeps going when the Admin API refuses key events, and records why", async () => {
    const { fetcher } = fakeFetch(
      (url) =>
        url.includes("analyticsadmin")
          ? {
              status: 403,
              json: {
                error: {
                  code: 403,
                  status: "PERMISSION_DENIED",
                  message: "Google Analytics Admin API has not been used in project 228581324607",
                  details: [{ reason: "SERVICE_DISABLED", metadata: { service: "analyticsadmin.googleapis.com" } }],
                },
              },
            }
          : undefined,
      (url) => (url.endsWith(":runReport") ? { status: 200, json: { rows: [] } } : undefined),
    );
    const read = await readProperty("506820302", WINDOW, "token", fetcher);
    expect(read.keyEvents).toEqual({
      error: "403 SERVICE_DISABLED: Google Analytics Admin API has not been used in project 228581324607",
    });
    expect(read.labelled).toBe(true);
    expect(read.name).toBeUndefined();
  });

  it("records a property it can't read at all instead of crashing", async () => {
    const { fetcher } = fakeFetch(admin, (url) =>
      url.endsWith(":runReport") ? { status: 500, json: { error: { code: 500, status: "INTERNAL", message: "backend" } } } : undefined,
    );
    const read = await readProperty("506820302", WINDOW, "token", fetcher);
    expect(read).toMatchObject({ labelled: false, rows: [], error: "500 INTERNAL: backend" });
  });

  it("pages through a report longer than one page", async () => {
    const { fetcher, calls } = fakeFetch(admin, (url, body) => {
      if (!url.endsWith(":runReport")) return undefined;
      const row = reportRow(["h", `e${body.offset}`, "(not set)", "visitor"], 1);
      return { status: 200, json: { rowCount: 2, rows: [row] } };
    });
    const read = await readProperty("506820302", WINDOW, "token", fetcher);
    expect(read.rows.map((r) => r.event)).toEqual(["e0", "e1"]);
    expect(calls.filter((c) => c.url.endsWith(":runReport")).map((c) => c.body.offset)).toEqual([0, 1]);
  });
});
