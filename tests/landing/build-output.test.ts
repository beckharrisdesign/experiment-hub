// @vitest-environment node
/**
 * Best Day Ever landing — build output tests.
 *
 * Runs the build script directly and asserts that:
 *   1. dist/config.js carries site.json's Supabase URL and publishable key
 *      (bde-dither-on-hub D5)
 *   2. the page loads the hub's tag and none of its own (D3)
 *   3. the build writes to the directory it's given (the hub's deploy, D2)
 *   4. script.js uses Supabase Auth (not a hub API fetch)
 *   5. The build fails if index.html contains a localhost: URL
 */
import { describe, it, expect, afterAll } from "vitest";
import { spawnSync } from "child_process";
import path from "path";
import fs from "fs";
import os from "os";

const LANDING_DIR = path.join(
  process.cwd(),
  "experiments/best-day-ever/landing",
);
const DIST_DIR = path.join(LANDING_DIR, "dist");
const DIST_CONFIG = path.join(DIST_DIR, "config.js");

const SITE = JSON.parse(fs.readFileSync(path.join(LANDING_DIR, "site.json"), "utf8"));

function runBuild(_env: Record<string, string> = {}, args: string[] = []) {
  return spawnSync("node", ["scripts/build.js", ...args], { cwd: LANDING_DIR, encoding: "utf8" });
}

afterAll(() => {
  if (fs.existsSync(DIST_DIR)) {
    fs.rmSync(DIST_DIR, { recursive: true, force: true });
  }
});

describe("best-day-ever build output", () => {
  describe("config.js and the tag", () => {
    it("writes site.json's Supabase URL and publishable key into config.js", () => {
      const result = runBuild();
      expect(result.status).toBe(0);
      const config = fs.readFileSync(DIST_CONFIG, "utf8");
      expect(SITE.supabaseUrl).toBe("https://ulqdjuiffpazzixnwwso.supabase.co");
      expect(SITE.supabasePublishableKey).toMatch(/^sb_publishable_/);
      expect(config).toContain(`window.SUPABASE_URL = ${JSON.stringify(SITE.supabaseUrl)}`);
      expect(config).toContain(`window.SUPABASE_PUBLISHABLE_KEY = ${JSON.stringify(SITE.supabasePublishableKey)}`);
    });

    it("puts the hub's tag in the page and no Google tag of its own", () => {
      runBuild();
      const html = fs.readFileSync(path.join(DIST_DIR, "index.html"), "utf8");
      expect(html).toContain('<script src="/_hub/tag.js" data-experiment="best-day-ever"');
      expect(html).not.toContain("googletagmanager");
      expect(html).not.toContain("<!-- analytics -->");
      expect(fs.existsSync(path.join(DIST_DIR, "traffic.js"))).toBe(false);
    });

    it("builds into the directory it's given", () => {
      const out = fs.mkdtempSync(path.join(os.tmpdir(), "bde-"));
      try {
        const result = runBuild({}, [out]);
        expect(result.status).toBe(0);
        expect(fs.readdirSync(out).sort()).toEqual(["config.js", "index.html", "robots.txt", "script.js", "sitemap.xml"]);
      } finally {
        fs.rmSync(out, { recursive: true, force: true });
      }
    });
  });

  describe("form submission wiring", () => {
    it("script.js uses Supabase Auth signUp (not a hub API fetch)", () => {
      const scriptSrc = fs.readFileSync(
        path.join(LANDING_DIR, "script.js"),
        "utf8",
      );
      expect(scriptSrc).toContain("SUPABASE_URL");
      expect(scriptSrc).toContain("SUPABASE_PUBLISHABLE_KEY");
      expect(scriptSrc).toContain("auth.signUp");
      expect(scriptSrc).not.toContain("/api/landing-submission");
    });

    it("dist/script.js is copied verbatim from source", () => {
      runBuild({ SUPABASE_URL: "https://ulqdjuiffpazzixnwwso.supabase.co" });
      const src = fs.readFileSync(path.join(LANDING_DIR, "script.js"), "utf8");
      const built = fs.readFileSync(path.join(DIST_DIR, "script.js"), "utf8");
      expect(built).toBe(src);
    });
  });

  describe("localhost guard", () => {
    it("build succeeds when index.html has no localhost URLs", () => {
      const result = runBuild({
        SUPABASE_URL: "https://ulqdjuiffpazzixnwwso.supabase.co",
      });
      expect(result.status).toBe(0);
      expect(result.stdout).toContain("Build complete");
    });

    it("build fails when index.html contains a localhost: URL", () => {
      const htmlPath = path.join(LANDING_DIR, "index.html");
      const originalHtml = fs.readFileSync(htmlPath, "utf8");
      const poisonedHtml = originalHtml.replace(
        "</body>",
        '<img src="http://localhost:3845/asset.png"></body>',
      );
      fs.writeFileSync(htmlPath, poisonedHtml, "utf8");

      try {
        const result = runBuild({
          SUPABASE_URL: "https://ulqdjuiffpazzixnwwso.supabase.co",
        });
        expect(result.status).not.toBe(0);
        expect(result.stderr).toContain("localhost:");
      } finally {
        fs.writeFileSync(htmlPath, originalHtml, "utf8");
      }
    });
  });
});

describe("the old Vercel project (bde-dither-on-hub 3.14)", () => {
  const vercel = JSON.parse(fs.readFileSync(path.join(LANDING_DIR, "vercel.json"), "utf8"));
  const pkg = JSON.parse(fs.readFileSync(path.join(LANDING_DIR, "package.json"), "utf8"));

  it("sends every path to the hub's /best-day-ever/, permanently", () => {
    expect(vercel.redirects).toEqual([
      { source: "/(.*)", destination: "https://labs.beckharrisdesign.com/best-day-ever/", permanent: true },
    ]);
  });

  it("builds nothing: no build command, and no build script for Vercel to find", () => {
    expect(vercel.buildCommand).toBeUndefined();
    expect(pkg.scripts.build).toBeUndefined();
    expect(vercel.git.deploymentEnabled).toBe(false);
  });
});
