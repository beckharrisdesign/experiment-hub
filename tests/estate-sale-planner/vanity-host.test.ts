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

  it("leaves the labs address alone", async () => {
    const res = await run("https://labs.beckharrisdesign.com/estate-sale-planner");

    expect(res.headers.get("location")).toBeNull();
  });
});
