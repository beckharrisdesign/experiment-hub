// @vitest-environment node
/**
 * Each experiment with its own address answers /sitemap.xml and /robots.txt at
 * the root of that address, for its Search Console property (lib/search-files.ts).
 * The sitemaps list only the pages meant for search: each experiment's front door.
 */
import { afterAll, describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { spawnSync } from "child_process";
import fs from "fs";
import os from "os";
import path from "path";

const ELK = "https://listingkit.beckharrisdesign.com";
const ESP = "https://estatesaleplanner.beckharrisdesign.com";
const BDE = "https://bestdayever.beckharrisdesign.com";

const locs = (xml: string) => [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);

describe("the route handlers", () => {
  it("lists the listing kit's front door and photo-size guide, and nothing per listing or per order", async () => {
    const { GET } = await import("@/app/etsy-listing-kit/sitemap.xml/route");
    const res = GET();
    expect(res.headers.get("content-type")).toContain("application/xml");
    const xml = await res.text();
    expect(xml).toMatch(/^<\?xml version="1.0" encoding="UTF-8"\?>/);
    expect(xml).toContain('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">');
    expect(locs(xml)).toEqual([`${ELK}/`, `${ELK}/etsy-photo-size`]);
  });

  it("points the listing kit's robots.txt at its sitemap", async () => {
    const { GET } = await import("@/app/etsy-listing-kit/robots.txt/route");
    const res = GET();
    expect(res.headers.get("content-type")).toContain("text/plain");
    const txt = await res.text();
    expect(txt).toContain("User-agent: *\nAllow: /");
    expect(txt).toContain(`Sitemap: ${ELK}/sitemap.xml`);
  });

  // The planner is not ready for search yet (tests/lib/not-ready-for-search.test.ts):
  // these are the files it will serve once it is.
  it("will list the planner's front door at its canonical address, not one phone's sales", async () => {
    const { ESP_SEARCH, sitemapResponse } = await import("@/lib/search-files");
    expect(locs(await sitemapResponse({ ...ESP_SEARCH, ready: true }).text())).toEqual([`${ESP}/estate-sale-planner`]);
  });

  it("will point the planner's robots.txt at its sitemap", async () => {
    const { ESP_SEARCH, robotsResponse } = await import("@/lib/search-files");
    expect(await robotsResponse({ ...ESP_SEARCH, ready: true }).text()).toContain(`Sitemap: ${ESP}/sitemap.xml`);
  });
});

describe("middleware on the own hosts", () => {
  async function get(url: string) {
    const { middleware } = await import("@/middleware");
    return middleware(new NextRequest(url));
  }
  const rewrittenTo = (res: Response) => {
    const target = res.headers.get("x-middleware-rewrite");
    return target ? new URL(target).pathname : null;
  };

  it("serves the listing kit's files at its root", async () => {
    for (const file of ["sitemap.xml", "robots.txt"]) {
      const res = await get(`${ELK}/${file}`);
      expect(res.headers.get("location")).toBeNull();
      expect(rewrittenTo(res)).toBe(`/etsy-listing-kit/${file}`);
    }
  });

  it("serves the planner's files at its root instead of redirecting them into the planner", async () => {
    for (const file of ["sitemap.xml", "robots.txt"]) {
      const res = await get(`${ESP}/${file}`);
      expect(res.status).not.toBe(307);
      expect(res.headers.get("location")).toBeNull();
      expect(rewrittenTo(res)).toBe(`/estate-sale-planner/${file}`);
    }
  });

  it("still redirects the planner host's other paths into the planner", async () => {
    const res = await get(`${ESP}/favicon.ico`);
    expect(res.status).toBe(307);
  });

  it("serves Best Day Ever's files from its build", async () => {
    for (const file of ["sitemap.xml", "robots.txt"]) {
      expect(rewrittenTo(await get(`${BDE}/${file}`))).toBe(`/_sites/best-day-ever/${file}`);
    }
  });
});

describe("middleware matcher", () => {
  async function matches(url: string) {
    const { unstable_doesMiddlewareMatch } = await import("next/experimental/testing/server");
    const { config } = await import("@/middleware");
    return unstable_doesMiddlewareMatch({ config, url, headers: { host: new URL(url).host } });
  }

  it("runs for the root files on every own host, so the listing kit's rewrite sees them", async () => {
    for (const origin of [ELK, ESP, BDE]) {
      for (const file of ["sitemap.xml", "robots.txt"]) {
        expect(await matches(`${origin}/${file}`), `${origin}/${file}`).toBe(true);
      }
    }
  });
});

describe("Best Day Ever's build", () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), "bde-search-"));
  afterAll(() => fs.rmSync(out, { recursive: true, force: true }));

  it("ships a sitemap and robots.txt for its own address", () => {
    const landing = path.join(process.cwd(), "experiments/best-day-ever/landing");
    const result = spawnSync("node", ["scripts/build.js", out], { cwd: landing, encoding: "utf8" });
    expect(result.status, result.stderr).toBe(0);
    expect(locs(fs.readFileSync(path.join(out, "sitemap.xml"), "utf8"))).toEqual([`${BDE}/`]);
    expect(fs.readFileSync(path.join(out, "robots.txt"), "utf8")).toContain(`Sitemap: ${BDE}/sitemap.xml`);
  });
});
