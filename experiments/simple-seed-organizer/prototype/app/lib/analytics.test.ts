import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  trackEvent,
  setAnalyticsUser,
  trackSignUp,
  trackAdsSignUp,
  trackSeedAdded,
  trackSearchPerformed,
  trackSeedOpened,
  trackUseFirstFilter,
  trackSaveError,
  trackBlogClick,
} from "./analytics";

// ---------------------------------------------------------------------------
// Safe no-op when gtag is unavailable
// ---------------------------------------------------------------------------

describe("analytics — no gtag", () => {
  beforeEach(() => {
    delete (globalThis as { gtag?: unknown }).gtag;
  });

  it("trackEvent does not throw when gtag is missing", () => {
    expect(() => trackEvent("sign_up", { method: "email" })).not.toThrow();
  });

  it("setAnalyticsUser does not throw when gtag is missing", () => {
    expect(() => setAnalyticsUser("user-1")).not.toThrow();
  });

  it("trackAdsSignUp does not throw when gtag is missing", () => {
    expect(() => trackAdsSignUp()).not.toThrow();
  });

  it("trackBlogClick does not throw when analytics is blocked", () => {
    expect(() => trackBlogClick({ link: "blog_home" })).not.toThrow();
  });
});

// ---------------------------------------------------------------------------
// Forwards to gtag with PRD-aligned event names + params
// ---------------------------------------------------------------------------

describe("analytics — with gtag", () => {
  const gtag = vi.fn();

  beforeEach(() => {
    gtag.mockReset();
    (globalThis as { gtag?: unknown }).gtag = gtag;
    // A visitor on the production deploy, so events carry no debug_mode.
    vi.stubEnv("NEXT_PUBLIC_VERCEL_ENV", "production");
  });

  afterEach(() => {
    delete (globalThis as { gtag?: unknown }).gtag;
    vi.unstubAllEnvs();
  });

  it("trackEvent forwards name and params, with the experiment_slug", () => {
    trackEvent("seed_opened", { a: 1 });
    expect(gtag).toHaveBeenCalledWith("event", "seed_opened", { experiment_slug: "simple-seed-organizer", a: 1 });
  });

  it("trackEvent adds debug_mode to a dev event, since Analytics ignores it on set", () => {
    vi.stubEnv("NEXT_PUBLIC_VERCEL_ENV", "preview");
    trackEvent("seed_opened", { a: 1 });
    expect(gtag).toHaveBeenCalledWith("event", "seed_opened", { experiment_slug: "simple-seed-organizer", a: 1, debug_mode: true });
  });

  it("trackBlogClick sends one event naming the link", () => {
    trackBlogClick({ link: "seed_chart" });
    expect(gtag).toHaveBeenCalledTimes(1);
    expect(gtag).toHaveBeenCalledWith("event", "blog_click", { experiment_slug: "simple-seed-organizer", link: "seed_chart" });
  });

  it("trackBlogClick names the month for a month guide", () => {
    trackBlogClick({ link: "month_guide", month: "December" });
    expect(gtag).toHaveBeenCalledWith("event", "blog_click", { experiment_slug: "simple-seed-organizer", link: "month_guide", month: "December" });
  });

  it("setAnalyticsUser sets user_id", () => {
    setAnalyticsUser("user-1");
    expect(gtag).toHaveBeenCalledWith("set", { user_id: "user-1" });
  });

  it("setAnalyticsUser(null) clears user_id", () => {
    setAnalyticsUser(null);
    expect(gtag).toHaveBeenCalledWith("set", { user_id: undefined });
  });

  it("trackSignUp defaults method to email", () => {
    trackSignUp();
    expect(gtag).toHaveBeenCalledWith("event", "sign_up", { experiment_slug: "simple-seed-organizer", method: "email" });
  });

  it("trackSeedAdded carries method and seed_type", () => {
    trackSeedAdded({ method: "import_auto", seedType: "tomato" });
    expect(gtag).toHaveBeenCalledWith("event", "seed_added", { experiment_slug: "simple-seed-organizer",
      method: "import_auto",
      seed_type: "tomato",
    });
  });

  it("trackSeedAdded falls back to unknown seed_type", () => {
    trackSeedAdded({ method: "manual" });
    expect(gtag).toHaveBeenCalledWith("event", "seed_added", { experiment_slug: "simple-seed-organizer",
      method: "manual",
      seed_type: "unknown",
    });
  });

  it("trackSearchPerformed rounds ms_to_results", () => {
    trackSearchPerformed({
      queryLength: 5,
      resultCount: 3,
      msToResults: 120.7,
    });
    expect(gtag).toHaveBeenCalledWith("event", "search_performed", { experiment_slug: "simple-seed-organizer",
      query_length: 5,
      result_count: 3,
      ms_to_results: 121,
    });
  });

  it("trackSeedOpened omits ms_since_search_start when absent", () => {
    trackSeedOpened({ fromSearch: false });
    expect(gtag).toHaveBeenCalledWith("event", "seed_opened", { experiment_slug: "simple-seed-organizer",
      from_search: false,
    });
  });

  it("trackSeedOpened includes rounded time-to-find when from search", () => {
    trackSeedOpened({ fromSearch: true, msSinceSearchStart: 4321.9 });
    expect(gtag).toHaveBeenCalledWith("event", "seed_opened", { experiment_slug: "simple-seed-organizer",
      from_search: true,
      ms_since_search_start: 4322,
    });
  });

  it("trackUseFirstFilter reports result_count", () => {
    trackUseFirstFilter({ resultCount: 7 });
    expect(gtag).toHaveBeenCalledWith("event", "use_first_filter_used", { experiment_slug: "simple-seed-organizer",
      result_count: 7,
    });
  });

  it("trackSaveError uses save_error for manual context", () => {
    trackSaveError({ context: "manual", message: "boom" });
    expect(gtag).toHaveBeenCalledWith("event", "save_error", { experiment_slug: "simple-seed-organizer",
      context: "manual",
      message: "boom",
    });
  });

  it("trackSaveError uses import_error for import contexts and truncates message", () => {
    const long = "x".repeat(150);
    trackSaveError({ context: "import_auto", message: long });
    expect(gtag).toHaveBeenCalledWith("event", "import_error", { experiment_slug: "simple-seed-organizer",
      context: "import_auto",
      message: "x".repeat(100),
    });
  });

  it("trackAdsSignUp fires conversion with the correct send_to label on production", () => {
    vi.stubEnv("NEXT_PUBLIC_VERCEL_ENV", "production");
    trackAdsSignUp();
    vi.unstubAllEnvs();
    expect(gtag).toHaveBeenCalledWith("event", "conversion", {
      send_to: "AW-10904266222/dX8MCLuApMQcEO7Lx88o",
    });
  });
});
