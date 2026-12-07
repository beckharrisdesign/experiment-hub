/**
 * The real adapters behind provisionMirror (property-per-experiment 3.6):
 * the Admin API requests they make and the Notion row they write.
 */
import { describe, expect, it, vi } from "vitest";
import { ADMIN_API, adminApi, notionWriter, type NotionPages } from "@/lib/instrumentation/provision-adapters";
import { GoogleApiError } from "@/lib/organic/google";

type Call = { url: string; method: string; headers: Record<string, string>; body: unknown };

function fakeFetch(...responses: Array<{ status?: number; body: unknown }>) {
  const calls: Call[] = [];
  const fetcher = vi.fn(async (url: string, init?: RequestInit) => {
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: init?.headers as Record<string, string>,
      body: init?.body ? JSON.parse(init.body as string) : undefined,
    });
    const next = responses.shift() ?? { body: {} };
    return new Response(JSON.stringify(next.body), { status: next.status ?? 200 });
  });
  return { fetcher, calls };
}

describe("adminApi", () => {
  it("sends the token and reads a property", async () => {
    const { fetcher, calls } = fakeFetch({ body: { name: "properties/506820302", displayName: "Labs" } });
    const property = await adminApi("tok", fetcher).getProperty("506820302");
    expect(property.displayName).toBe("Labs");
    expect(calls[0]).toMatchObject({ url: `${ADMIN_API}/v1beta/properties/506820302`, method: "GET" });
    expect(calls[0].headers.Authorization).toBe("Bearer tok");
  });

  it("lists every page of an account's properties", async () => {
    const { fetcher, calls } = fakeFetch(
      { body: { properties: [{ name: "properties/1", displayName: "A" }], nextPageToken: "p2" } },
      { body: { properties: [{ name: "properties/2", displayName: "B" }] } },
    );
    const list = await adminApi("tok", fetcher).listProperties("accounts/9");
    expect(list.map((p) => p.displayName)).toEqual(["A", "B"]);
    expect(calls.map((c) => c.url)).toEqual([
      `${ADMIN_API}/v1beta/properties?filter=parent%3Aaccounts%2F9&pageSize=200`,
      `${ADMIN_API}/v1beta/properties?filter=parent%3Aaccounts%2F9&pageSize=200&pageToken=p2`,
    ]);
  });

  it("creates the property, retention, stream, enhanced-measurement switch and a dimension", async () => {
    const { fetcher, calls } = fakeFetch(
      { body: { name: "properties/77", displayName: "Estate Sale Planner" } },
      { body: {} },
      { body: { name: "properties/77/dataStreams/555", webStreamData: { measurementId: "G-ESP" } } },
      { body: {} },
      { body: {} },
    );
    const api = adminApi("tok", fetcher);
    const body = { parent: "accounts/9", displayName: "Estate Sale Planner", timeZone: "America/New_York", currencyCode: "USD" };
    await api.createProperty(body);
    await api.setRetention("77", "FOURTEEN_MONTHS");
    const stream = await api.createWebStream("77", { displayName: "Estate Sale Planner", defaultUri: "https://labs.beckharrisdesign.com" });
    await api.disableEnhancedMeasurement("77", stream.streamId);
    await api.createEventDimension("77", "experiment_slug");

    expect(stream).toEqual({ streamId: "555", measurementId: "G-ESP" });
    expect(calls.map((c) => [c.method, c.url.replace(ADMIN_API, "")])).toEqual([
      ["POST", "/v1beta/properties"],
      ["PATCH", "/v1beta/properties/77/dataRetentionSettings?updateMask=eventDataRetention"],
      ["POST", "/v1beta/properties/77/dataStreams"],
      ["PATCH", "/v1alpha/properties/77/dataStreams/555/enhancedMeasurementSettings?updateMask=streamEnabled"],
      ["POST", "/v1beta/properties/77/customDimensions"],
    ]);
    expect(calls.map((c) => c.body)).toEqual([
      body,
      { eventDataRetention: "FOURTEEN_MONTHS" },
      { type: "WEB_DATA_STREAM", displayName: "Estate Sale Planner", webStreamData: { defaultUri: "https://labs.beckharrisdesign.com" } },
      { streamEnabled: false },
      { parameterName: "experiment_slug", displayName: "experiment_slug", scope: "EVENT" },
    ]);
  });

  it("refuses a stream that comes back with no measurement ID", async () => {
    const { fetcher } = fakeFetch({ body: { name: "properties/77/dataStreams/555" } });
    await expect(
      adminApi("tok", fetcher).createWebStream("77", { displayName: "x", defaultUri: "https://example.com" }),
    ).rejects.toThrow(/no measurement ID/);
  });

  it("turns Google's error into a GoogleApiError", async () => {
    const { fetcher } = fakeFetch({
      status: 403,
      body: { error: { status: "PERMISSION_DENIED", message: "Request had insufficient authentication scopes." } },
    });
    const failure = adminApi("tok", fetcher).getProperty("1");
    await expect(failure).rejects.toBeInstanceOf(GoogleApiError);
    await expect(failure).rejects.toMatchObject({ status: 403, reason: "PERMISSION_DENIED" });
  });
});

describe("notionWriter", () => {
  const ROW = {
    slug: "estate-sale-planner",
    experimentName: "Estate Sale Planner",
    propertyId: "77",
    measurementId: "G-ESP",
    url: "https://analytics.google.com/analytics/web/#/p77/reports/intelligenthome",
  };
  const IDS = { experiments: "ds-experiments", assets: "ds-assets" };

  function fakeNotion(results: Array<{ id: string }>) {
    const query = vi.fn(async () => ({ results }));
    const create = vi.fn(async () => ({}));
    const client: NotionPages = { dataSources: { query }, pages: { create } };
    return { client: async () => client, query, create };
  }

  it("finds the experiment by repo and writes its mirror row, related to it", async () => {
    const notion = fakeNotion([{ id: "page-esp" }]);
    const name = await notionWriter(notion.client, IDS).writeMirrorRow(ROW);

    expect(name).toBe("Estate Sale Planner · GA4 mirror property");
    expect(notion.query).toHaveBeenCalledWith({
      data_source_id: "ds-experiments",
      filter: { property: "repo", rich_text: { equals: "estate-sale-planner" } },
    });
    expect(notion.create).toHaveBeenCalledWith({
      parent: { type: "data_source_id", data_source_id: "ds-assets" },
      properties: {
        Name: { title: [{ text: { content: "Estate Sale Planner · GA4 mirror property" } }] },
        "Hub use": { select: { name: "GA4 mirror property" } },
        "Resource identifier": { rich_text: [{ text: { content: "77" } }] },
        Text: { rich_text: [{ text: { content: "G-ESP" } }] },
        URL: { url: ROW.url },
        Product: { relation: [{ id: "page-esp" }] },
      },
    });
  });

  it.each([
    ["no row", []],
    ["two rows", [{ id: "a" }, { id: "b" }]],
  ])("writes nothing when the experiment matches %s", async (_label, results) => {
    const notion = fakeNotion(results);
    await expect(notionWriter(notion.client, IDS).writeMirrorRow(ROW)).rejects.toThrow(
      `found ${results.length}`,
    );
    expect(notion.create).not.toHaveBeenCalled();
  });
});
