// @vitest-environment node
/** news.peaceloveandcompost.com, served by the hub (plc-newsletter-resend 4.12). */
import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { hiddenFromSearch, ownHostAddress } from "@/lib/own-hosts";

const NEWS = "https://news.peaceloveandcompost.com";
const LABS = "https://labs.beckharrisdesign.com";

afterEach(() => vi.unstubAllEnvs());

async function get(url: string, method = "GET") {
  const { middleware } = await import("@/middleware");
  return middleware(new NextRequest(url, { method, headers: { host: new URL(url).host } }));
}
const rewrite = (res: Response) => res.headers.get("x-middleware-rewrite");

describe("the newsletter's own address", () => {
  it("serves the signup pages at clean addresses", async () => {
    for (const path of ["/join", "/check-your-inbox", "/confirm", "/c/abc", "/robots.txt"]) {
      expect(rewrite(await get(`${NEWS}${path}`)), path).toBe(`${NEWS}/plc-newsletter${path}`);
    }
    expect(rewrite(await get(`${NEWS}/`))).toBe(`${NEWS}/plc-newsletter`);
  });

  it("leaves its own full paths and the bot check's files alone", async () => {
    for (const path of [
      "/plc-newsletter/api/send",
      "/149e9513-01fa-4fb0-aad4-566afd725d1b/2d206a39-8ed7-437e-a3be-862e0f06eea3/a-4-a/c",
    ]) {
      expect(rewrite(await get(`${NEWS}${path}`)), path).toBeNull();
    }
  });

  it("serves none of the hub's other pages", async () => {
    for (const path of ["/admin/login", "/experiments/x", "/estate-sale-planner"]) {
      expect(rewrite(await get(`${NEWS}${path}`)), path).toBe(`${NEWS}/plc-newsletter${path}`);
    }
  });

  it("stays out of search results at both addresses", async () => {
    expect(hiddenFromSearch("/confirm", "news.peaceloveandcompost.com")).toBe(true);
    expect(hiddenFromSearch("/plc-newsletter/confirm", "labs.beckharrisdesign.com")).toBe(true);
    expect((await get(`${NEWS}/confirm`)).headers.get("x-robots-tag")).toBe("noindex, nofollow");
  });

  it("is where the labs copy goes on production, form posts included", () => {
    expect(ownHostAddress(new URL(`${LABS}/plc-newsletter/confirm`), "labs.beckharrisdesign.com", true)).toBe(`${NEWS}/confirm`);
    expect(ownHostAddress(new URL(`${LABS}/plc-newsletter/api/send`), "labs.beckharrisdesign.com", true)).toBeNull();
  });
});
