import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { joinWaitlist, emailProblem, OFFER_PRICE_USD } from "@/lib/landing-zone/waitlist";

describe("landing-zone waitlist", () => {
  let gtag: ReturnType<typeof vi.fn<(...args: unknown[]) => void>>;
  beforeEach(() => {
    // A stranger on the production deploy, whose join reaches Ads.
    vi.stubEnv("NEXT_PUBLIC_VERCEL_ENV", "production");
    gtag = vi.fn<(...args: unknown[]) => void>();
    window.gtag = gtag;
    window.history.replaceState(null, "", "/pdf-to-calendar?utm_campaign=landing-zone-burst1&utm_source=google");
  });
  afterEach(() => {
    delete window.gtag;
    vi.unstubAllEnvs();
    document.cookie = "bhd_traffic=; max-age=0; path=/";
  });

  it("shows its price (1.9)", () => {
    expect(OFFER_PRICE_USD).toBe(50);
  });

  it("catches an empty or invalid email at the field and posts nothing (1.11)", async () => {
    expect(emailProblem("")).toMatch(/Enter your email/);
    expect(emailProblem("parent@school")).toMatch(/valid email/);
    expect(emailProblem(" parent@example.com ")).toBeNull();
    const fetchImpl = vi.fn();
    const r = await joinWaitlist("nope", fetchImpl);
    expect(r).toEqual({ ok: false, fieldError: expect.stringMatching(/valid email/) });
    expect(fetchImpl).not.toHaveBeenCalled();
    expect(gtag).not.toHaveBeenCalled();
  });

  it("posts to the shared signup API with the experiment, source, price and campaign, and fires one conversion on a 200 (1.10)", async () => {
    const fetchImpl = vi.fn(async () => new Response(JSON.stringify({ success: true, id: "x" }), { status: 200 }));
    const r = await joinWaitlist("Parent@Example.com", fetchImpl);
    expect(r).toEqual({ ok: true });
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("/api/landing-submission");
    const body = JSON.parse(String(init.body));
    expect(body).toMatchObject({
      experiment: "landing-zone",
      source: "pdf-to-calendar",
      email: "Parent@Example.com",
      price_usd: 50,
      offer: expect.any(String),
      utm_campaign: "landing-zone-burst1",
      utm_source: "google",
    });
    const joins = gtag.mock.calls.filter((c) => c[1] === "waitlist_join");
    expect(joins).toHaveLength(1);
    expect(JSON.stringify(joins[0][2])).not.toContain("Example.com");
    const conversions = gtag.mock.calls.filter((c) => c[1] === "conversion");
    expect(conversions).toEqual([["event", "conversion", { send_to: "AW-10904266222/KdkLCOesr8UdEO7Lx88o" }]]);
  });

  it("records Katy's own join in Analytics but sends Ads nothing (design D7)", async () => {
    document.cookie = "bhd_traffic=internal; path=/";
    const fetchImpl = vi.fn(async () => new Response(JSON.stringify({ success: true, id: "x" }), { status: 200 }));
    await joinWaitlist("katy@example.com", fetchImpl);
    expect(gtag.mock.calls.filter((c) => c[1] === "waitlist_join")).toHaveLength(1);
    expect(gtag.mock.calls.filter((c) => c[1] === "conversion")).toHaveLength(0);
  });

  it("shows the field error on a 400 and fires nothing (1.11)", async () => {
    const fetchImpl = vi.fn(async () => new Response(JSON.stringify({ error: "Missing required field: email" }), { status: 400 }));
    const r = await joinWaitlist("parent@example.com", fetchImpl);
    expect(r.ok).toBe(false);
    expect(gtag).not.toHaveBeenCalled();
  });

  it("says try again on a server error and fires nothing", async () => {
    const fetchImpl = vi.fn(async () => new Response("{}", { status: 500 }));
    const r = await joinWaitlist("parent@example.com", fetchImpl);
    expect(r).toEqual({ ok: false, formError: expect.stringMatching(/try again/i) });
    expect(gtag).not.toHaveBeenCalled();
  });
});
