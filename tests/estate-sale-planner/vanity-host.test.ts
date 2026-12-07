/**
 * Estate Sale Planner's own host (estatesaleplanner.beckharrisdesign.com):
 * middleware.ts redirects every path outside /estate-sale-planner into it, so the
 * device cookie, the manifest scope and the app's links all still apply.
 */
import { describe, it, expect } from "vitest";
import { NextRequest } from "next/server";

const ESP_HOST = "estatesaleplanner.beckharrisdesign.com";

async function run(url: string) {
  const { middleware } = await import("@/middleware");
  return middleware(new NextRequest(url));
}

describe("middleware Estate Sale Planner host", () => {
  it("redirects the root to the planner, temporarily", async () => {
    const res = await run(`https://${ESP_HOST}/`);

    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe(`https://${ESP_HOST}/estate-sale-planner`);
  });

  it("prefixes other paths and keeps the query string", async () => {
    const res = await run(`https://${ESP_HOST}/summary?utm_source=google`);

    expect(res.headers.get("location")).toBe(`https://${ESP_HOST}/estate-sale-planner/summary?utm_source=google`);
  });

  it("keeps hub pages like the admin behind the planner prefix", async () => {
    const res = await run(`https://${ESP_HOST}/admin`);

    expect(res.headers.get("location")).toBe(`https://${ESP_HOST}/estate-sale-planner/admin`);
  });

  it("serves the planner itself without a redirect, and sets the phone's id", async () => {
    const res = await run(`https://${ESP_HOST}/estate-sale-planner`);

    expect(res.headers.get("location")).toBeNull();
    expect(res.headers.get("set-cookie")).toContain("esp-device=");
  });

  it("does not catch paths that only start with the planner's name", async () => {
    const res = await run(`https://${ESP_HOST}/estate-sale-planner-old`);

    expect(res.headers.get("location")).toBe(`https://${ESP_HOST}/estate-sale-planner/estate-sale-planner-old`);
  });

  it("serves the hub's analytics surface map unredirected", async () => {
    const res = await run(`https://${ESP_HOST}/api/analytics/surfaces`);

    expect(res.headers.get("location")).toBeNull();
  });

  it("prefixes the static sites' paths instead of serving them", async () => {
    const res = await run(`https://${ESP_HOST}/dither`);

    expect(res.headers.get("location")).toBe(`https://${ESP_HOST}/estate-sale-planner/dither`);
  });

  it("prefixes files with extensions too", async () => {
    const res = await run(`https://${ESP_HOST}/favicon.ico`);

    expect(res.headers.get("location")).toBe(`https://${ESP_HOST}/estate-sale-planner/favicon.ico`);
  });

  it("leaves the labs address alone", async () => {
    const res = await run("https://labs.beckharrisdesign.com/estate-sale-planner");

    expect(res.headers.get("location")).toBeNull();
  });
});

describe("middleware matcher on the Estate Sale Planner host", () => {
  async function matches(url: string) {
    const { unstable_doesMiddlewareMatch } = await import("next/experimental/testing/server");
    const { config } = await import("@/middleware");
    const { host } = new URL(url);
    return unstable_doesMiddlewareMatch({ config, url, headers: { host } });
  }

  it("runs for files with extensions on the planner's host", async () => {
    expect(await matches(`https://${ESP_HOST}/favicon.ico`)).toBe(true);
    expect(await matches(`https://${ESP_HOST}/some-page.json`)).toBe(true);
  });

  it("skips Next's own files, so the planner's pages still load their scripts", async () => {
    expect(await matches(`https://${ESP_HOST}/_next/static/chunks/main.js`)).toBe(false);
  });

  it("still skips files with extensions on the labs address", async () => {
    expect(await matches("https://labs.beckharrisdesign.com/favicon.ico")).toBe(false);
  });
});
