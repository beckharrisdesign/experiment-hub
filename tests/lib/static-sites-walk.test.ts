/**
 * Every file Dither's build produced resolves through the middleware
 * (bde-dither-on-hub 3.13, design risk: a page or asset the rewrite misses is
 * a 404 the unit tests would not see). Needs `pnpm build:sites` first; Deploy
 * Hub runs it after the sites build, and it skips when they are not built.
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { middleware } from "@/middleware";

const SITES = path.resolve(__dirname, "../../public/_sites");
const DITHER_DIR = path.join(SITES, "image-dithering");
const BDE_DIR = path.join(SITES, "best-day-ever");
const DITHER = "https://dither.beckharrisdesign.com";
const LABS = "https://labs.beckharrisdesign.com";

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    return statSync(full).isDirectory() ? files(full) : [full];
  });
}

/** The address a visitor uses for a built file: a page by its folder, anything else by name. */
function address(dir: string, file: string): string {
  const rel = `/${path.relative(dir, file).split(path.sep).join("/")}`;
  return rel.endsWith("/index.html") ? rel.slice(0, -"index.html".length) : rel;
}

async function served(url: string): Promise<string | null> {
  const res = await middleware(new NextRequest(url));
  const to = res.headers.get("x-middleware-rewrite");
  return to ? new URL(to).pathname : null;
}

describe.skipIf(!existsSync(DITHER_DIR))("Dither's built files, through the middleware", () => {
  it("serves every file at its address on Dither's host", async () => {
    const all = files(DITHER_DIR);
    expect(all.length).toBeGreaterThan(5);
    for (const file of all) {
      const url = `${DITHER}${address(DITHER_DIR, file)}`;
      expect(await served(url), url).toBe(`/_sites/image-dithering${address(DITHER_DIR, file).replace(/\/$/, "/index.html")}`);
    }
  });

  it("serves every page the sitemap lists, at its canonical address", async () => {
    const sitemap = readFileSync(path.join(DITHER_DIR, "sitemap.xml"), "utf8");
    const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    expect(locs.length).toBeGreaterThan(0);
    for (const loc of locs) {
      expect(new URL(loc).origin).toBe(DITHER);
      const target = await served(loc);
      expect(target, loc).not.toBeNull();
      expect(existsSync(path.join(SITES, "..", target!)), loc).toBe(true);
    }
  });
});

describe.skipIf(!existsSync(BDE_DIR))("Best Day Ever's built files, through the middleware", () => {
  it("serves every file under /best-day-ever/", async () => {
    for (const file of files(BDE_DIR)) {
      const rel = address(BDE_DIR, file);
      const target = await served(`${LABS}/best-day-ever${rel}`);
      expect(target, rel).not.toBeNull();
      expect(existsSync(path.join(SITES, "..", target!)), rel).toBe(true);
    }
  });
});
