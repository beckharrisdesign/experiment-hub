import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { planSchema } from "@/lib/google-ads/plan";

describe("experiments/landing-zone/ads/burst1.json (task 3.14)", () => {
  const raw = JSON.parse(readFileSync(join(process.cwd(), "experiments/landing-zone/ads/burst1.json"), "utf8"));

  it("is a valid plan: $10 over 3 days in the US, exact match only, untagged landing page", () => {
    const parsed = planSchema.safeParse(raw);
    expect(parsed.success, JSON.stringify(parsed.error?.issues)).toBe(true);
    expect(raw.totalBudgetUsd).toBe(10);
    expect(raw.days).toBe(3);
    expect(raw.locations).toEqual([2840]);
    expect(raw.keywords.every((k: { matchType: string }) => k.matchType === "EXACT")).toBe(true);
    expect(raw.landingUrl).not.toMatch(/utm_/);
  });

  it("is no longer a draft: Katy lifted it on 2026-12-04", () => {
    expect(raw.draft).toBe(false);
  });
});
