/**
 * Server events choose their Analytics property by deploy, like the browser tag
 * (instrument-from-day-one 3.17, design D4): a preview's purchase never reaches
 * the production property.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { serverMeasurement } from "@/lib/analytics/server";
import { trackPurchaseServer, trackServerEvent } from "@/lib/etsy-listing-kit/analytics";

describe("serverMeasurement", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("uses the production property and secret on the production deploy", () => {
    vi.stubEnv("VERCEL_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_GA_MEASUREMENT_ID", "G-PROD");
    vi.stubEnv("GA_API_SECRET", "prod-secret");
    expect(serverMeasurement()).toEqual({ measurementId: "G-PROD", apiSecret: "prod-secret" });
  });

  it("uses the dev property and its own secret everywhere else", () => {
    vi.stubEnv("VERCEL_ENV", "preview");
    vi.stubEnv("NEXT_PUBLIC_GA_MEASUREMENT_ID", "G-PROD");
    vi.stubEnv("GA_API_SECRET", "prod-secret");
    vi.stubEnv("NEXT_PUBLIC_GA_DEV_MEASUREMENT_ID", "G-DEV");
    vi.stubEnv("GA_DEV_API_SECRET", "dev-secret");
    expect(serverMeasurement()).toEqual({ measurementId: "G-DEV", apiSecret: "dev-secret" });
  });

  it("sends nothing off production without a dev secret, rather than borrow production's", () => {
    vi.stubEnv("VERCEL_ENV", "preview");
    vi.stubEnv("NEXT_PUBLIC_GA_MEASUREMENT_ID", "G-PROD");
    vi.stubEnv("GA_API_SECRET", "prod-secret");
    vi.stubEnv("NEXT_PUBLIC_GA_DEV_MEASUREMENT_ID", "G-DEV");
    vi.stubEnv("GA_DEV_API_SECRET", "");
    expect(serverMeasurement()).toBeNull();
  });
});

describe("ELK's server events", () => {
  let fetchMock: ReturnType<typeof vi.fn>;
  beforeEach(() => {
    fetchMock = vi.fn(async () => new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("NEXT_PUBLIC_GA_MEASUREMENT_ID", "G-PROD");
    vi.stubEnv("GA_API_SECRET", "prod-secret");
    vi.stubEnv("NEXT_PUBLIC_GA_DEV_MEASUREMENT_ID", "G-DEV");
    vi.stubEnv("GA_DEV_API_SECRET", "");
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("posts a production purchase to the production property, tagged with the slug", async () => {
    vi.stubEnv("VERCEL_ENV", "production");
    await trackPurchaseServer({ id: "order-1", amount_total: 300, currency: "usd" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toContain("measurement_id=G-PROD");
    expect(JSON.parse(String(init.body)).events[0].params).toMatchObject({ experiment_slug: "etsy-listing-kit" });
  });

  it("keeps the slug and id even when a caller passes its own", async () => {
    vi.stubEnv("VERCEL_ENV", "production");
    await trackServerEvent("client-1", "generation_completed", { experiment_slug: "other", experiment_id: "other" });
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(JSON.parse(String(init.body)).events[0].params).toMatchObject({
      experiment_slug: "etsy-listing-kit",
      experiment_id: "etsy-listing-kit",
    });
  });

  // instrument-from-day-one 3.18: the order's class rides on its server events,
  // so the visitor-only readout counts real purchases and leaves Katy's out.
  function sentParams() {
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    return JSON.parse(String(init.body)).events[0].params as Record<string, unknown>;
  }

  it.each(["visitor", "internal"])("labels a %s order's purchase and generation_completed with its class", async (traffic_type) => {
    vi.stubEnv("VERCEL_ENV", "production");
    await trackPurchaseServer({ id: "order-1", amount_total: 300, currency: "usd", traffic_type });
    expect(sentParams()).toMatchObject({ traffic_type, experiment_slug: "etsy-listing-kit" });
    fetchMock.mockClear();
    await trackServerEvent("order-1", "generation_completed", { duration_ms: 1 }, traffic_type);
    expect(sentParams()).toMatchObject({ traffic_type, duration_ms: 1, experiment_slug: "etsy-listing-kit" });
  });

  it.each([
    ["an order from before labelling", null],
    ["an order with a class the allow-list doesn't know", "bot"],
  ])("sends no traffic_type for %s, so readouts count it unlabelled", async (_label, traffic_type) => {
    vi.stubEnv("VERCEL_ENV", "production");
    await trackPurchaseServer({ id: "order-1", traffic_type });
    expect(sentParams()).not.toHaveProperty("traffic_type");
    fetchMock.mockClear();
    await trackServerEvent("order-1", "generation_completed", { duration_ms: 1 }, traffic_type);
    expect(sentParams()).not.toHaveProperty("traffic_type");
  });

  it("uses the order's class over one a caller puts in params", async () => {
    vi.stubEnv("VERCEL_ENV", "production");
    await trackServerEvent("order-1", "generation_completed", { traffic_type: "visitor" }, "internal");
    expect(sentParams()).toMatchObject({ traffic_type: "internal" });
  });

  it("drops a caller's traffic_type when the order has no class, rather than let it label the order", async () => {
    vi.stubEnv("VERCEL_ENV", "production");
    await trackServerEvent("order-1", "generation_completed", { traffic_type: "visitor" }, null);
    expect(sentParams()).not.toHaveProperty("traffic_type");
  });

  it("posts nothing from a preview", async () => {
    vi.stubEnv("VERCEL_ENV", "preview");
    await trackPurchaseServer({ id: "order-1" });
    await trackServerEvent("client-1", "generation_completed", { duration_ms: 1 });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
