// @vitest-environment jsdom
/**
 * instrument-from-day-one D11: the Seed Organizer labels Katy's visits instead
 * of dropping them, and only a visitor's sign-up reaches Google Ads.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  AS_SESSION_KEY,
  classifyTraffic,
  internalUserIds,
  isProductionDeploy,
  markInternalIfListed,
} from "./traffic";
import { trackAdsSignUp, trackEvent } from "./analytics";
import { resetTagForTests, startTag } from "@/components/AnalyticsTag";

function clearCookie() {
  document.cookie = "bhd_traffic=; Path=/; Max-Age=0";
}

describe("classifyTraffic", () => {
  const prod = { isProduction: true, search: "", cookie: "", sessionValue: null };

  it("calls anything off production dev, whatever the cookie says", () => {
    expect(classifyTraffic({ ...prod, isProduction: false, cookie: "bhd_traffic=internal" })).toBe("dev");
  });

  it("calls a marked browser internal, and an unmarked one a visitor", () => {
    expect(classifyTraffic({ ...prod, cookie: "a=1; bhd_traffic=internal" })).toBe("internal");
    expect(classifyTraffic(prod)).toBe("visitor");
  });

  it("lets ?as= override the cookie both ways", () => {
    expect(classifyTraffic({ ...prod, search: "?as=visitor", cookie: "bhd_traffic=internal" })).toBe("visitor");
    expect(classifyTraffic({ ...prod, search: "?as=me" })).toBe("internal");
    expect(classifyTraffic({ ...prod, sessionValue: "me" })).toBe("internal");
  });
});

describe("isProductionDeploy", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("trusts Vercel's env, and falls back to the custom domain", () => {
    vi.stubEnv("NEXT_PUBLIC_VERCEL_ENV", "production");
    expect(isProductionDeploy("simple-seed-organizer.vercel.app")).toBe(true);
    vi.stubEnv("NEXT_PUBLIC_VERCEL_ENV", "preview");
    expect(isProductionDeploy("simple-seed-organizer-git-x.vercel.app")).toBe(false);
    // A preview served on the custom domain is still a preview.
    expect(isProductionDeploy("simpleseedorganizer.app")).toBe(false);
    vi.stubEnv("NEXT_PUBLIC_VERCEL_ENV", "");
    expect(isProductionDeploy("simpleseedorganizer.app")).toBe(true);
    expect(isProductionDeploy("localhost")).toBe(false);
  });
});

describe("the sign-up conversion", () => {
  let gtag: ReturnType<typeof vi.fn<(...args: unknown[]) => void>>;
  beforeEach(() => {
    gtag = vi.fn<(...args: unknown[]) => void>();
    window.gtag = gtag;
    clearCookie();
    window.sessionStorage.clear();
  });
  afterEach(() => {
    delete window.gtag;
    vi.unstubAllEnvs();
    clearCookie();
  });

  const conversions = () => gtag.mock.calls.filter((call) => call[1] === "conversion");

  it("reaches Ads from a visitor on production", () => {
    vi.stubEnv("NEXT_PUBLIC_VERCEL_ENV", "production");
    trackAdsSignUp();
    expect(conversions()).toHaveLength(1);
  });

  it("is held back for Katy's browser, but her other events still go out", () => {
    vi.stubEnv("NEXT_PUBLIC_VERCEL_ENV", "production");
    document.cookie = "bhd_traffic=internal; Path=/";
    trackAdsSignUp();
    trackEvent("sign_up", { method: "email" });
    expect(conversions()).toHaveLength(0);
    expect(gtag).toHaveBeenCalledWith("event", "sign_up", { experiment_slug: "simple-seed-organizer", method: "email", debug_mode: true });
  });

  it("is held back off production", () => {
    vi.stubEnv("NEXT_PUBLIC_VERCEL_ENV", "preview");
    trackAdsSignUp();
    expect(conversions()).toHaveLength(0);
  });

  it("ignores a leftover opt-out flag: the label decides, not the flag", () => {
    vi.stubEnv("NEXT_PUBLIC_VERCEL_ENV", "production");
    window.localStorage.setItem("analytics_optout", "true");
    trackEvent("seed_added", { method: "manual" });
    window.localStorage.removeItem("analytics_optout");
    expect(gtag).toHaveBeenCalledWith("event", "seed_added", { experiment_slug: "simple-seed-organizer", method: "manual" });
  });
});

describe("marking Katy's accounts", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    clearCookie();
    delete window.gtag;
  });

  it("reads the id list, ignoring blanks", () => {
    expect([...internalUserIds(" a , ,b")]).toEqual(["a", "b"]);
    expect(internalUserIds(undefined).size).toBe(0);
  });

  it("sets the cookie and relabels the tab for a listed id", () => {
    vi.stubEnv("NEXT_PUBLIC_VERCEL_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_INTERNAL_USER_IDS", "katy-1,katy-2");
    const gtag = vi.fn<(...args: unknown[]) => void>();
    window.gtag = gtag;
    expect(markInternalIfListed("katy-2")).toBe(true);
    expect(document.cookie).toContain("bhd_traffic=internal");
    expect(gtag).toHaveBeenCalledWith("set", { traffic_type: "internal" });
  });

  it("leaves anyone else's browser alone", () => {
    vi.stubEnv("NEXT_PUBLIC_INTERNAL_USER_IDS", "katy-1");
    expect(markInternalIfListed("someone")).toBe(false);
    expect(markInternalIfListed(null)).toBe(false);
    expect(document.cookie).not.toContain("bhd_traffic");
  });
});

describe("the tag", () => {
  beforeEach(() => {
    resetTagForTests();
    delete window.gtag;
    window.dataLayer = [];
    clearCookie();
    window.sessionStorage.removeItem(AS_SESSION_KEY);
  });
  afterEach(() => vi.unstubAllEnvs());

  const commands = () => (window.dataLayer as IArguments[]).map((args) => Array.from(args));

  it("labels the visit before configuring Ads and Analytics on production", () => {
    vi.stubEnv("NEXT_PUBLIC_VERCEL_ENV", "production");
    startTag("G-SSO");
    expect(commands().map((c) => [c[0], c[1]])).toEqual([
      ["js", expect.any(Date)],
      ["set", { traffic_type: "visitor" }],
      ["config", "AW-10904266222"],
      ["config", "G-SSO"],
    ]);
    expect(commands().find((c) => c[1] === "G-SSO")?.[2]).toEqual({ experiment_slug: "simple-seed-organizer" });
  });

  it("puts debug_mode on the Analytics config, not on set, for an internal visit", () => {
    vi.stubEnv("NEXT_PUBLIC_VERCEL_ENV", "production");
    document.cookie = "bhd_traffic=internal; Path=/";
    startTag("G-SSO");
    expect(commands()).toContainEqual(["set", { traffic_type: "internal" }]);
    expect(commands()).toContainEqual(["config", "G-SSO", { experiment_slug: "simple-seed-organizer", debug_mode: true }]);
  });

  it("labels a preview dev and leaves Ads out", () => {
    vi.stubEnv("NEXT_PUBLIC_VERCEL_ENV", "preview");
    startTag("G-SSO");
    expect(commands()).toContainEqual(["set", { traffic_type: "dev" }]);
    expect(commands()).toContainEqual(["config", "G-SSO", { experiment_slug: "simple-seed-organizer", debug_mode: true }]);
    expect(commands().some((c) => c[0] === "config" && c[1] === "AW-10904266222")).toBe(false);
  });
});
