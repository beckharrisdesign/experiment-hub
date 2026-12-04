import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { track, EXPERIMENT_SLUG } from "@/lib/landing-zone/analytics";

/**
 * 1.12 A full visit records all four steps; 1.13 ad visits carry their
 * campaign; and no email, filename or event text reaches GA4 (D7).
 */
describe("landing-zone analytics", () => {
  let gtag: ReturnType<typeof vi.fn>;
  let store: Record<string, string>;
  const visit = (url: string) => window.history.replaceState(null, "", url);

  beforeEach(() => {
    gtag = vi.fn();
    window.gtag = gtag;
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

  afterEach(() => {
    delete window.gtag;
  });

  it("sends each funnel step once with the experiment slug and the visit's campaign", () => {
    visit("/pdf-to-calendar?utm_source=google&utm_medium=cpc&utm_campaign=landing-zone-burst1&gclid=g1");
    track("upload_started", { pages: 3 });
    visit("/pdf-to-calendar"); // tags dropped from the URL mid-visit
    track("events_extracted", { event_count: 12 });
    track("events_exported", { method: "ics", event_count: 10 });
    track("waitlist_join", { price: 50 });

    const names = gtag.mock.calls.map((c) => c[1]);
    expect(names).toEqual(["upload_started", "events_extracted", "events_exported", "waitlist_join"]);
    for (const [, , params] of gtag.mock.calls) {
      expect(params.experiment_slug).toBe(EXPERIMENT_SLUG);
      expect(params.utm_campaign).toBe("landing-zone-burst1");
      expect(params.click_id).toBe("g1");
    }
  });

  it("drops anything that looks like an email, filename or free text", () => {
    visit("/pdf-to-calendar");
    track("upload_rejected", {
      limit: "size",
      // @ts-expect-error — not an allowed property
      email: "a@b.com",
      filename: "school.pdf",
      title: "Picture day",
    });
    const params = gtag.mock.calls[0][2];
    expect(params.limit).toBe("size");
    expect(JSON.stringify(params)).not.toMatch(/a@b\.com|school\.pdf|Picture day/);
  });

  // 1.11 Each upload says what kind it was, and nothing of its content (D8).
  it("carries the upload's kind and image count, never its content", () => {
    visit("/pdf-to-calendar");
    track("upload_started", { kind: "paste_image", image_count: 3 });
    track("upload_rejected", {
      limit: "length",
      kind: "paste_text",
      // @ts-expect-error — not an allowed property
      text: "Picture day is Feb 3",
    });
    const [started, rejected] = gtag.mock.calls.map((c) => c[2]);
    expect(started).toMatchObject({ kind: "paste_image", image_count: 3 });
    expect(rejected).toMatchObject({ kind: "paste_text", limit: "length" });
    expect(JSON.stringify(rejected)).not.toMatch(/Picture day/);
  });
});
