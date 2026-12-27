// @vitest-environment node
/** The confirm link and the waiting cookie (plc-newsletter-resend 4.2; design decisions 1 to 3). */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { openLink, openPending, sealLink, sealPending } from "@/lib/plc-newsletter/token";

const DAY = 24 * 60 * 60 * 1000;
const NOW = Date.UTC(2027, 0, 4, 18);

beforeEach(() => {
  vi.stubEnv("PLC_NEWSLETTER_SECRET", "a-test-secret-that-is-long-enough-to-use");
});
afterEach(() => vi.unstubAllEnvs());

describe("the confirm link", () => {
  it("opens with the address inside for 7 days", () => {
    const token = sealLink("reader@example.com", NOW);
    expect(openLink(token, NOW)).toEqual({ state: "good", email: "reader@example.com" });
    expect(openLink(token, NOW + 7 * DAY - 1000)).toEqual({ state: "good", email: "reader@example.com" });
  });

  it("still knows who it was for after 7 days, so a new one takes one tap", () => {
    const token = sealLink("reader@example.com", NOW);
    expect(openLink(token, NOW + 7 * DAY + 1000)).toEqual({ state: "expired", email: "reader@example.com" });
  });

  it("gives nothing away when broken, cut short, empty or made with another secret", () => {
    const token = sealLink("reader@example.com", NOW);
    const flipped = token.slice(0, -2) + (token.endsWith("AA") ? "BB" : "AA");
    for (const bad of [flipped, token.slice(0, 20), "", "x", undefined, "a".repeat(5000)]) {
      expect(openLink(bad, NOW)).toEqual({ state: "broken" });
    }
    vi.stubEnv("PLC_NEWSLETTER_SECRET", "a-different-secret-that-is-long-enough");
    expect(openLink(token, NOW)).toEqual({ state: "broken" });
  });

  it("can't be read without the secret, and is safe in an address", () => {
    const token = sealLink("reader@example.com", NOW);
    expect(token).toMatch(/^[A-Za-z0-9_-]+$/);
    for (const encoding of ["base64url", "latin1", "hex"] as const) {
      const text = Buffer.from(token, encoding).toString("utf8");
      expect(text).not.toContain("reader");
      expect(text).not.toContain("example.com");
    }
    expect(sealLink("reader@example.com", NOW)).not.toBe(token);
  });

  it("refuses a link dated in the future", () => {
    expect(openLink(sealLink("reader@example.com", NOW + DAY), NOW)).toEqual({ state: "broken" });
  });
});

describe("the waiting cookie", () => {
  it("holds the address for 30 minutes and remembers whether the email went", () => {
    const value = sealPending({ email: "reader@example.com", sent: false }, NOW);
    expect(openPending(value, NOW)).toEqual({ email: "reader@example.com", sent: false });
    expect(openPending(value, NOW + 31 * 60 * 1000)).toBeNull();
    expect(openPending(sealPending({ email: "a@b.co", sent: true }, NOW), NOW)).toEqual({ email: "a@b.co", sent: true });
  });

  it("can't be passed off as a confirm link, or nobody would need the email", () => {
    expect(openLink(sealPending({ email: "reader@example.com", sent: true }, NOW), NOW)).toEqual({ state: "broken" });
    expect(openPending(sealLink("reader@example.com", NOW), NOW)).toBeNull();
  });
});

describe("without a usable secret", () => {
  it("makes no link at all", () => {
    for (const secret of ["", "short"]) {
      vi.stubEnv("PLC_NEWSLETTER_SECRET", secret);
      expect(() => sealLink("reader@example.com", NOW)).toThrow(/PLC_NEWSLETTER_SECRET/);
      expect(openLink("anything", NOW)).toEqual({ state: "broken" });
    }
  });
});
