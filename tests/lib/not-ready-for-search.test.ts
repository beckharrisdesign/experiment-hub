// @vitest-environment node
/**
 * An experiment that is not ready for search (OWN_HOSTS' searchReady in
 * lib/own-hosts.ts) answers every request with `X-Robots-Tag: noindex, nofollow`,
 * on its own host and at its labs path, and offers no sitemap. Its robots.txt
 * stays open: blocking the crawl would stop Google from ever seeing the noindex.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { hiddenFromSearch } from "@/lib/own-hosts";

const LABS = "labs.beckharrisdesign.com";
const ESP = "estatesaleplanner.beckharrisdesign.com";
const ELK = "listingkit.beckharrisdesign.com";
const BDE = "bestdayever.beckharrisdesign.com";

describe("hiddenFromSearch", () => {
  it("hides everything on the planner's host", () => {
    for (const path of ["/", "/estate-sale-planner", "/estate-sale-planner/sales", "/robots.txt", "/favicon.ico"]) {
      expect(hiddenFromSearch(path, ESP), path).toBe(true);
    }
  });

  it("hides the planner's labs path, its files and API included", () => {
    for (const path of ["/estate-sale-planner", "/estate-sale-planner/sales", "/estate-sale-planner/api/sales"]) {
      expect(hiddenFromSearch(path, LABS), path).toBe(true);
    }
    expect(hiddenFromSearch("/estate-sale-planner", "experiment-abc-katy.vercel.app")).toBe(true);
  });

  it("leaves the experiments that are ready, and the rest of the hub, alone", () => {
    expect(hiddenFromSearch("/", ELK)).toBe(false);
    expect(hiddenFromSearch("/", BDE)).toBe(false);
    expect(hiddenFromSearch("/etsy-listing-kit", LABS)).toBe(false);
    expect(hiddenFromSearch("/best-day-ever/", LABS)).toBe(false);
    expect(hiddenFromSearch("/", LABS)).toBe(false);
    expect(hiddenFromSearch("/estate-sale-planner-old", LABS)).toBe(false);
  });
});

describe("middleware", () => {
  afterEach(() => vi.unstubAllEnvs());

  async function get(url: string, production = false) {
    if (production) vi.stubEnv("NEXT_PUBLIC_VERCEL_ENV", "production");
    const { middleware } = await import("@/middleware");
    return middleware(new NextRequest(url));
  }
  const robots = (res: Response) => res.headers.get("x-robots-tag");

  it("sends noindex with the planner's pages, still setting its phone id", async () => {
    const res = await get(`https://${ESP}/estate-sale-planner`);
    expect(robots(res)).toBe("noindex, nofollow");
    expect(res.headers.get("set-cookie")).toContain("esp-device=");
  });

  it("sends noindex with the planner host's redirects and root files too", async () => {
    const root = await get(`https://${ESP}/`);
    expect(root.status).toBe(307);
    expect(robots(root)).toBe("noindex, nofollow");
    expect(robots(await get(`https://${ESP}/robots.txt`))).toBe("noindex, nofollow");
  });

  it("sends noindex at the planner's labs path, on production and off it", async () => {
    expect(robots(await get(`https://${LABS}/estate-sale-planner/sales`))).toBe("noindex, nofollow");
    const prod = await get(`https://${LABS}/estate-sale-planner`, true);
    expect(prod.status).toBe(308);
    expect(robots(prod)).toBe("noindex, nofollow");
  });

  it("sends nothing for experiments that are ready", async () => {
    expect(robots(await get(`https://${ELK}/`))).toBeNull();
    expect(robots(await get(`https://${BDE}/`))).toBeNull();
    expect(robots(await get(`https://${LABS}/etsy-listing-kit`))).toBeNull();
  });
});

describe("the planner's search files", () => {
  it("has no sitemap while it is not ready", async () => {
    const { GET } = await import("@/app/estate-sale-planner/sitemap.xml/route");
    expect(GET().status).toBe(404);
  });

  it("keeps robots.txt open, with no sitemap line", async () => {
    const { GET } = await import("@/app/estate-sale-planner/robots.txt/route");
    const txt = await GET().text();
    expect(txt).toContain("User-agent: *\nAllow: /");
    expect(txt).not.toContain("Sitemap:");
  });
});
