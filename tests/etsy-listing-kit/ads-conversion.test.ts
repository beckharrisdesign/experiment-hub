/**
 * Tests for the kit's Google Ads conversions:
 *   lib/etsy-listing-kit/analytics.ts — trackAdsConversion() (paid image view)
 *   and trackCheckoutConversion() (pay button)
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  attributionFromLocation,
  trackAdsConversion,
  trackCheckoutConversion,
  ADS_CONVERSION_PURCHASE,
  ADS_CONVERSION_CHECKOUT_STARTED,
} from "@/lib/etsy-listing-kit/analytics";
import { GOOGLE_ADS_ID } from "@/lib/analytics/ga";

describe("trackAdsConversion", () => {
  // Minimal localStorage stand-in (jsdom's here lacks removeItem).
  let store: Record<string, string>;

  beforeEach(() => {
    // A stranger on the production deploy: the only traffic that reaches Ads.
    vi.stubEnv("NEXT_PUBLIC_VERCEL_ENV", "production");
    window.gtag = vi.fn();
    store = {};
    Object.defineProperty(window, "localStorage", {
      configurable: true,
      value: {
        getItem: (k: string) => store[k] ?? null,
        setItem: (k: string, v: string) => {
          store[k] = v;
        },
      },
    });
  });

  afterEach(() => {
    delete window.gtag;
    vi.unstubAllEnvs();
    document.cookie = "bhd_traffic=; max-age=0; path=/";
  });

  it("sends a conversion with the Ads label, value, and transaction id", () => {
    trackAdsConversion("order-abc-123");

    expect(window.gtag).toHaveBeenCalledWith("event", "conversion", {
      send_to: ADS_CONVERSION_PURCHASE,
      value: 3,
      currency: "USD",
      transaction_id: "order-abc-123",
    });
  });

  it("send_to matches the snippet Google Ads shows for the kit's action", () => {
    // Copied from the "Etsy Listing Kit purchase" event snippet in Ads account
    // 671-160-6591, read live 2026-11-25. Re-read it there before changing this.
    expect(ADS_CONVERSION_PURCHASE).toBe(
      "AW-10904266222/824ACMGWur8dEO7Lx88o",
    );
    expect(GOOGLE_ADS_ID).toBe("AW-10904266222");
  });

  it("does not share Seed Organizer's Sign-up action", () => {
    expect(ADS_CONVERSION_PURCHASE).not.toContain("dX8MCLuApMQcEO7Lx88o");
  });

  it("no-ops when gtag is not loaded", () => {
    delete window.gtag;
    expect(() => trackAdsConversion("order-abc-123")).not.toThrow();
  });

  it("sends nothing for Katy's marked browser (design D7)", () => {
    document.cookie = "bhd_traffic=internal; path=/";
    trackAdsConversion("order-abc-123");

    expect(window.gtag).not.toHaveBeenCalled();
  });

  it("sends nothing from a preview deploy", () => {
    vi.stubEnv("NEXT_PUBLIC_VERCEL_ENV", "preview");
    trackAdsConversion("order-abc-123");

    expect(window.gtag).not.toHaveBeenCalled();
  });
});

describe("trackCheckoutConversion (webpage action 7931492591)", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_VERCEL_ENV", "production");
    window.gtag = vi.fn();
  });

  afterEach(() => {
    delete window.gtag;
    vi.unstubAllEnvs();
    document.cookie = "bhd_traffic=; max-age=0; path=/";
  });

  it("send_to matches the snippet Google Ads shows for the checkout action", () => {
    // Copied from the "Etsy Listing Kit checkout started (web)" event snippet in
    // Ads account 671-160-6591, read live 2026-12-05. Re-read it there before
    // changing this.
    expect(ADS_CONVERSION_CHECKOUT_STARTED).toBe("AW-10904266222/REHgCO_xg8YdEO7Lx88o");
    expect(ADS_CONVERSION_CHECKOUT_STARTED).not.toBe(ADS_CONVERSION_PURCHASE);
  });

  it("sends a visitor's checkout to Ads", () => {
    trackCheckoutConversion();

    expect(window.gtag).toHaveBeenCalledWith("event", "conversion", {
      send_to: ADS_CONVERSION_CHECKOUT_STARTED,
    });
  });

  it("sends nothing for Katy's marked browser (design D7)", () => {
    document.cookie = "bhd_traffic=internal; path=/";
    trackCheckoutConversion();

    expect(window.gtag).not.toHaveBeenCalled();
  });

  it("sends nothing from a preview deploy", () => {
    vi.stubEnv("NEXT_PUBLIC_VERCEL_ENV", "preview");
    trackCheckoutConversion();

    expect(window.gtag).not.toHaveBeenCalled();
  });

  it("no-ops when gtag is not loaded", () => {
    delete window.gtag;
    expect(() => trackCheckoutConversion()).not.toThrow();
  });

  it.each(["app/etsy-listing-kit/page.tsx", "app/etsy-listing-kit/evaluation.tsx"])(
    "%s fires it on checkout and no longer sends FormSubmit",
    (file) => {
      const src = readFileSync(join(process.cwd(), file), "utf8");
      expect(src).toContain("trackCheckoutConversion()");
      expect(src).not.toContain("trackFormSubmit");
    },
  );
});

/**
 * Regression: from 2026-08-07 to 2026-11-25 the ELK segment configured
 * AW-277034089, an id that does not belong to the Ads account the campaign runs
 * in, so no ELK conversion could reach that account. One Ads id is configured,
 * once, in the root layout.
 *
 * These assertions read source text rather than render, because the defect is
 * *where* the config statement lives — which rendering a component in isolation
 * cannot express. Kept in this file rather than its own suite: an extra test
 * file shifts vitest's worker scheduling and surfaces unrelated latent races.
 */
describe("Google Ads tag scoping", () => {
  const read = (p: string) => readFileSync(join(process.cwd(), p), "utf8");

  it("the root tracker configures the Ads account, once", () => {
    // Moved out of the root layout's inline script so the visit is labelled
    // before any config call (instrument-from-day-one D2). The start-up lives
    // in lib/analytics/start.ts since bde-dither-on-hub (3.1), shared by the
    // tracker and the static sites' tag.
    expect(read("components/AnalyticsTracker.tsx")).toContain("startTag(");
    const start = read("lib/analytics/start.ts");
    expect(start.split('window.gtag("config", GOOGLE_ADS_ID)')).toHaveLength(2);
    expect(read("app/layout.tsx")).not.toContain("gtag('config'");
  });

  it("ELK segment layout configures no Ads account of its own", () => {
    expect(read("app/etsy-listing-kit/layout.tsx")).not.toContain("gtag(");
  });

  it.each([
    "app/layout.tsx",
    "components/AnalyticsTracker.tsx",
    "lib/analytics/start.ts",
    "app/etsy-listing-kit/layout.tsx",
    "lib/analytics/ga.ts",
    "lib/etsy-listing-kit/analytics.ts",
  ])("%s does not send to the unrelated Ads id", (file) => {
    expect(read(file)).not.toContain("AW-277034089");
  });
});

/**
 * Ad tags must survive the visit, not just the landing URL. The tags are read
 * at checkout, so before 2026-11-30 a buyer who cancelled at Stripe came back to
 * `/etsy-listing-kit?canceled=1` and a second attempt was recorded untagged; a
 * reload or the wordmark link dropped them the same way.
 */
describe("attributionFromLocation keeps ad tags for the visit", () => {
  let store: Record<string, string>;
  const visit = (url: string) => window.history.replaceState(null, "", url);

  beforeEach(() => {
    store = {};
    Object.defineProperty(window, "sessionStorage", {
      configurable: true,
      value: {
        getItem: (k: string) => store[k] ?? null,
        setItem: (k: string, v: string) => {
          store[k] = v;
        },
      },
    });
  });

  afterEach(() => visit("/"));

  it("reads the tags and click id from the landing URL", () => {
    visit("/?utm_source=google&utm_medium=cpc&utm_campaign=elk-launch&gclid=abc");

    expect(attributionFromLocation()).toEqual({
      utm_source: "google",
      utm_medium: "cpc",
      utm_campaign: "elk-launch",
      click_id: "abc",
      landing_path: "/",
    });
  });

  it("keeps them after a return from Stripe without them", () => {
    visit("/?utm_source=google&utm_medium=cpc&utm_campaign=elk-launch&gclid=abc");
    attributionFromLocation();
    visit("/etsy-listing-kit?canceled=1");

    expect(attributionFromLocation()).toEqual({
      utm_source: "google",
      utm_medium: "cpc",
      utm_campaign: "elk-launch",
      click_id: "abc",
      landing_path: "/",
    });
  });

  it("lets a newer ad click replace the stored tags", () => {
    visit("/?utm_source=google&gclid=old");
    attributionFromLocation();
    visit("/?utm_source=facebook&fbclid=new");

    expect(attributionFromLocation()).toEqual({
      utm_source: "facebook",
      click_id: "new",
      landing_path: "/",
    });
  });

  it("reports only the path for a visit that never had tags", () => {
    visit("/etsy-listing-kit");

    expect(attributionFromLocation()).toEqual({ landing_path: "/etsy-listing-kit" });
  });

  it("still reads the URL when storage is blocked", () => {
    Object.defineProperty(window, "sessionStorage", {
      configurable: true,
      get() {
        throw new Error("blocked");
      },
    });
    visit("/?utm_source=google&gclid=abc");

    expect(attributionFromLocation()).toEqual({
      utm_source: "google",
      click_id: "abc",
      landing_path: "/",
    });
  });

  it("is what the upload checkout sends, not a second reader", () => {
    const page = readFileSync(join(process.cwd(), "app/etsy-listing-kit/page.tsx"), "utf8");
    const checkout = page.slice(page.indexOf("const checkout = useCallback"), page.indexOf("const generate = useCallback"));

    expect(checkout).toContain("attributionFromLocation()");
    expect(checkout).not.toContain("window.location.search");
  });
});
