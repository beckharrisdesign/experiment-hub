/**
 * GET /api/analytics/surfaces (instrument-from-day-one 3.9, design D8): the
 * route map the tracker tags page views from, read from the Notion registry.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Registry } from "@/lib/registry/model";

const loadRegistry = vi.hoisted(() => vi.fn());
vi.mock("@/lib/registry/load", () => ({ loadRegistry }));

function experiment(slug: string, name: string, routes: string[], extra: Partial<Registry["experiments"][string]> = {}) {
  return {
    slug,
    name,
    public: true,
    keyUrls: [],
    keywordFamily: [],
    checkpoints: [],
    assets: routes.map((r) => ({ row: `${name} · Hub route: ${r}`, hubUse: "Hub route" as const, identifier: r, retired: false })),
    ...extra,
  };
}

const REGISTRY: Registry = {
  experiments: {
    "etsy-listing-kit": experiment("etsy-listing-kit", "Etsy Listing Kit", ["/etsy-listing-kit"]),
    "landing-zone": experiment("landing-zone", "Landing Zone", ["/pdf-to-calendar"]),
    "best-day-ever": experiment("best-day-ever", "Best Day Ever", []),
  },
};

async function get() {
  const { GET } = await import("@/app/api/analytics/surfaces/route");
  return GET();
}

describe("GET /api/analytics/surfaces", () => {
  beforeEach(() => {
    vi.resetModules();
    loadRegistry.mockReset();
  });

  it("maps each Hub route row, and every experiment's detail page, to its slug", async () => {
    loadRegistry.mockResolvedValue(REGISTRY);
    const response = await get();
    expect(response.status).toBe(200);
    const { success, surfaces } = await response.json();
    expect(success).toBe(true);
    expect(surfaces).toEqual(
      expect.arrayContaining([
        { prefix: "/etsy-listing-kit", slug: "etsy-listing-kit", name: "Etsy Listing Kit", surface_type: "landing" },
        { prefix: "/pdf-to-calendar", slug: "landing-zone", name: "Landing Zone", surface_type: "landing" },
        { prefix: "/experiments/best-day-ever", slug: "best-day-ever", name: "Best Day Ever", surface_type: "hub" },
        { prefix: "/experiments/etsy-listing-kit", slug: "etsy-listing-kit", name: "Etsy Listing Kit", surface_type: "hub" },
      ]),
    );
    expect(surfaces).toHaveLength(5);
  });

  it("is cached at the edge for five minutes and served stale for a day", async () => {
    loadRegistry.mockResolvedValue(REGISTRY);
    const response = await get();
    expect(response.headers.get("cache-control")).toBe("public, s-maxage=300, stale-while-revalidate=86400");
  });

  it("leaves out a private experiment's detail page, but keeps its live routes", async () => {
    const hidden = experiment("image-dithering", "Dither", ["/dither"], { public: false });
    loadRegistry.mockResolvedValue({ experiments: { "image-dithering": hidden } });
    const { surfaces } = await (await get()).json();
    expect(surfaces.map((s: { prefix: string }) => s.prefix)).toEqual(["/dither"]);
  });

  it("leaves out a retired route", async () => {
    const retired = experiment("landing-zone", "Landing Zone", ["/pdf-to-calendar"]);
    retired.assets[0].retired = true;
    loadRegistry.mockResolvedValue({ experiments: { "landing-zone": retired } });
    const { surfaces } = await (await get()).json();
    expect(surfaces.map((s: { prefix: string }) => s.prefix)).toEqual(["/experiments/landing-zone"]);
  });

  it("serves its last good copy when Notion fails", async () => {
    const { GET } = await import("@/app/api/analytics/surfaces/route");
    loadRegistry.mockResolvedValueOnce(REGISTRY);
    await GET();
    loadRegistry.mockRejectedValueOnce(new Error("Notion didn't answer"));
    const response = await GET();
    expect(response.status).toBe(200);
    expect((await response.json()).surfaces).toHaveLength(5);
  });

  it("answers 503 with an error, uncached, when Notion fails and there is no copy", async () => {
    loadRegistry.mockRejectedValue(new Error("Notion didn't answer"));
    const response = await get();
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "The surface map is unavailable" });
    expect(response.headers.get("cache-control")).toBe("no-store");
  });
});
