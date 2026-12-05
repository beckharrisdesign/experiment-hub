/**
 * Tests for the Google Ads conversion fired on the paid image view:
 *   lib/etsy-listing-kit/analytics.ts — trackAdsConversion()
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  attributionFromLocation,
  trackAdsConversion,
  trackFormSubmit,
  ADS_CONVERSION_PURCHASE,
  GA4_FORM_SUBMIT_EVENT,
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

describe("trackFormSubmit (GA4 event imported as Ads conversion 7917759574)", () => {
  let store: Record<string, string>;

  beforeEach(() => {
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
  });

  it("uses the exact event name the Ads import expects", () => {
    // GA4 event names are case-sensitive; "form_submit" or "formsubmit" will
    // silently never match the imported conversion.
    expect(GA4_FORM_SUBMIT_EVENT).toBe("FormSubmit");
  });

  it("sends FormSubmit tagged with the experiment id and slug", () => {
    trackFormSubmit();

    expect(window.gtag).toHaveBeenCalledWith("event", "FormSubmit", {
      experiment_id: "etsy-listing-kit",
      experiment_slug: "etsy-listing-kit",
    });
  });

  it("no-ops when gtag is not loaded", () => {
    delete window.gtag;
    expect(() => trackFormSubmit()).not.toThrow();
  });

  it("is recorded for every browser, labelled rather than blocked", () => {
    // The opt-out flag is gone (3.5); a leftover one changes nothing.
    window.localStorage.setItem("analytics_optout", "true");
    trackFormSubmit();

    expect(window.gtag).toHaveBeenCalledTimes(1);
  });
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
    // before any config call (instrument-from-day-one D2).
    expect(read("components/AnalyticsTracker.tsx")).toContain(
      'window.gtag("config", GOOGLE_ADS_ID)',
    );
    expect(read("app/layout.tsx")).not.toContain("gtag('config'");
  });

  it("ELK segment layout configures no Ads account of its own", () => {
    expect(read("app/etsy-listing-kit/layout.tsx")).not.toContain("gtag(");
  });

  it.each([
    "app/layout.tsx",
    "components/AnalyticsTracker.tsx",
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
