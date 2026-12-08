/**
 * Labs copies of experiments with their own address (lib/own-hosts.ts): on the
 * production deploy a labs page redirects to the official address for good;
 * API routes, the own hosts, preview deploys and local dev are left alone.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { ownHostAddress } from "@/lib/own-hosts";

const LABS = "https://labs.beckharrisdesign.com";
const at = (url: string, production = true) => ownHostAddress(new URL(url), new URL(url).host, production);

describe("ownHostAddress", () => {
  it("sends Best Day Ever's labs pages and files to its host, without the prefix", () => {
    expect(at(`${LABS}/best-day-ever`)).toBe("https://bestdayever.beckharrisdesign.com/");
    expect(at(`${LABS}/best-day-ever/`)).toBe("https://bestdayever.beckharrisdesign.com/");
    expect(at(`${LABS}/best-day-ever/script.js`)).toBe("https://bestdayever.beckharrisdesign.com/script.js");
  });

  it("sends the listing kit's labs pages to its host and keeps the query", () => {
    expect(at(`${LABS}/etsy-listing-kit?utm_source=google&gclid=x`)).toBe(
      "https://listingkit.beckharrisdesign.com/?utm_source=google&gclid=x",
    );
    expect(at(`${LABS}/etsy-listing-kit/result?order=abc`)).toBe("https://listingkit.beckharrisdesign.com/result?order=abc");
    expect(at(`${LABS}/etsy-listing-kit/check?listing=123`)).toBe("https://listingkit.beckharrisdesign.com/check?listing=123");
  });

  it("sends the planner's labs pages to its host with the prefix, where its cookie and manifest live", () => {
    expect(at(`${LABS}/estate-sale-planner`)).toBe("https://estatesaleplanner.beckharrisdesign.com/estate-sale-planner");
    expect(at(`${LABS}/estate-sale-planner/sales`)).toBe(
      "https://estatesaleplanner.beckharrisdesign.com/estate-sale-planner/sales",
    );
  });

  it("leaves API routes where they are, so webhooks and checkout keep working", () => {
    expect(at(`${LABS}/etsy-listing-kit/api/webhook`)).toBeNull();
    expect(at(`${LABS}/etsy-listing-kit/api/checkout`)).toBeNull();
    expect(at(`${LABS}/estate-sale-planner/api/sales`)).toBeNull();
    expect(at(`${LABS}/estate-sale-planner/api`)).toBeNull();
  });

  it("leaves the own hosts alone, including the planner's prefixing of other paths", () => {
    expect(at("https://bestdayever.beckharrisdesign.com/")).toBeNull();
    expect(at("https://listingkit.beckharrisdesign.com/etsy-listing-kit/result?order=abc")).toBeNull();
    expect(at("https://etsy-listing-kit.vercel.app/etsy-listing-kit")).toBeNull();
    expect(at("https://estatesaleplanner.beckharrisdesign.com/best-day-ever")).toBeNull();
  });

  it("leaves other paths alone, including ones that only start with a prefix", () => {
    expect(at(`${LABS}/`)).toBeNull();
    expect(at(`${LABS}/pdf-to-calendar`)).toBeNull();
    expect(at(`${LABS}/etsy-listing-kit-old`)).toBeNull();
  });

  it("does nothing off the production deploy", () => {
    expect(at(`${LABS}/best-day-ever/`, false)).toBeNull();
    expect(at("https://experiment-abc-katy.vercel.app/etsy-listing-kit", false)).toBeNull();
  });

  it("sends the other production host too", () => {
    expect(at("https://experiment-hub-eight.vercel.app/etsy-listing-kit")).toBe("https://listingkit.beckharrisdesign.com/");
  });
});

describe("middleware on the production deploy", () => {
  afterEach(() => vi.unstubAllEnvs());

  async function get(url: string) {
    vi.stubEnv("NEXT_PUBLIC_VERCEL_ENV", "production");
    const { middleware } = await import("@/middleware");
    return middleware(new NextRequest(url));
  }

  it("redirects a labs page to its own address for good, before anything else", async () => {
    for (const [from, to] of [
      [`${LABS}/best-day-ever/`, "https://bestdayever.beckharrisdesign.com/"],
      [`${LABS}/etsy-listing-kit`, "https://listingkit.beckharrisdesign.com/"],
      [`${LABS}/estate-sale-planner`, "https://estatesaleplanner.beckharrisdesign.com/estate-sale-planner"],
    ]) {
      const res = await get(from);
      expect(res.status).toBe(308);
      expect(res.headers.get("location")).toBe(to);
    }
  });

  it("still sets the planner's phone id on its own host", async () => {
    const res = await get("https://estatesaleplanner.beckharrisdesign.com/estate-sale-planner");
    expect(res.headers.get("location")).toBeNull();
    expect(res.headers.get("set-cookie")).toContain("esp-device=");
  });

  it("still serves the listing kit's API at the labs path", async () => {
    const res = await get(`${LABS}/etsy-listing-kit/api/webhook`);
    expect(res.headers.get("location")).toBeNull();
  });
});
