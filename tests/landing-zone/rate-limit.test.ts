import { describe, it, expect } from "vitest";
import { createRateLimiter } from "@/lib/landing-zone/rate-limit";

// 1.4 A visitor over the rate limit is told to wait.
describe("createRateLimiter", () => {
  const HOUR = 60 * 60 * 1000;

  it("allows five uploads an hour and refuses the sixth with a retry time", () => {
    const limiter = createRateLimiter(5, HOUR);
    const t0 = 1_000_000;
    for (let i = 0; i < 5; i++) expect(limiter.check("1.2.3.4", t0 + i * 1000).ok).toBe(true);
    const sixth = limiter.check("1.2.3.4", t0 + 10_000);
    expect(sixth.ok).toBe(false);
    expect(sixth.retryAt).toBe(t0 + HOUR);
  });

  it("counts each IP on its own", () => {
    const limiter = createRateLimiter(1, HOUR);
    expect(limiter.check("a", 0).ok).toBe(true);
    expect(limiter.check("b", 0).ok).toBe(true);
    expect(limiter.check("a", 1).ok).toBe(false);
  });

  it("lets the visitor back in once the window has passed", () => {
    const limiter = createRateLimiter(5, HOUR);
    for (let i = 0; i < 5; i++) limiter.check("x", i);
    expect(limiter.check("x", 10).ok).toBe(false);
    expect(limiter.check("x", HOUR + 1).ok).toBe(true);
  });

  it("doesn't count a refused attempt against the window", () => {
    const limiter = createRateLimiter(1, HOUR);
    limiter.check("y", 0);
    limiter.check("y", HOUR - 1); // refused
    expect(limiter.check("y", HOUR + 1).ok).toBe(true);
  });

  it("keeps its memory bounded: past the cap, expired keys go first, then the oldest", () => {
    const limiter = createRateLimiter(1, HOUR, 2);
    expect(limiter.check("old", 0).ok).toBe(true);
    expect(limiter.check("a", HOUR + 1).ok).toBe(true);
    expect(limiter.check("b", HOUR + 2).ok).toBe(true);
    // Over the cap: "old" has expired and is dropped first.
    expect(limiter.check("c", HOUR + 3).ok).toBe(true);
    // Still over: the oldest live key, "a", is dropped; "b" is still counted.
    expect(limiter.check("b", HOUR + 4).ok).toBe(false);
    expect(limiter.check("a", HOUR + 5).ok).toBe(true);
  });
});
