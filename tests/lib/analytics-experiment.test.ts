/**
 * The experiment contract (instrument-from-day-one 3.11, design D9): one typed
 * event list per experiment, and one tracker that tags every event with its slug.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createExperimentTracker } from "@/lib/analytics/experiment";
import * as elk from "@/lib/etsy-listing-kit/analytics";
import * as dropzone from "@/lib/landing-zone/analytics";
import * as esp from "@/lib/estate-sale-planner/analytics";

describe("createExperimentTracker", () => {
  let gtag: ReturnType<typeof vi.fn<(...args: unknown[]) => void>>;
  beforeEach(() => {
    gtag = vi.fn<(...args: unknown[]) => void>();
    window.gtag = gtag;
  });
  afterEach(() => {
    delete window.gtag;
  });

  const EVENTS = ["started", "finished"] as const;

  it("tags every event with the experiment's slug", () => {
    const track = createExperimentTracker("demo", EVENTS);
    track("started", { step: 1 });
    expect(gtag).toHaveBeenCalledWith("event", "started", { step: 1, experiment_slug: "demo" });
  });

  it("never lets a property overwrite the slug", () => {
    const track = createExperimentTracker("demo", EVENTS);
    track("started", { experiment_slug: "other" });
    expect((gtag.mock.calls[0][2] as Record<string, unknown>).experiment_slug).toBe("demo");
  });

  it("sends only allow-listed properties when given a list", () => {
    const track = createExperimentTracker("demo", EVENTS, { allow: ["step"] });
    track("finished", { step: 2, email: "a@b.com" } as never);
    expect(gtag.mock.calls[0][2]).toEqual({ step: 2, experiment_slug: "demo" });
  });

  it("adds the experiment's base properties to every event", () => {
    const track = createExperimentTracker("demo", EVENTS, { base: () => ({ utm_source: "google" }) });
    track("started");
    expect(gtag.mock.calls[0][2]).toEqual({ utm_source: "google", experiment_slug: "demo" });
  });

  it("drops an event that isn't on the experiment's list", () => {
    const track = createExperimentTracker("demo", EVENTS);
    track("made_up" as never);
    expect(gtag).not.toHaveBeenCalled();
  });
});

describe("the migrated experiments export the contract", () => {
  it.each([
    ["etsy-listing-kit", elk],
    ["landing-zone", dropzone],
    ["estate-sale-planner", esp],
  ] as const)("%s exports SLUG and a non-empty EVENTS list", (slug, mod) => {
    expect(mod.SLUG).toBe(slug);
    expect(mod.EVENTS.length).toBeGreaterThan(0);
    expect(new Set(mod.EVENTS).size).toBe(mod.EVENTS.length);
  });

  it("names each experiment's success event in its list", () => {
    // The Notion Success event rows (2.14) must name events the code sends.
    expect(elk.EVENTS).toContain("purchase"); // sent server-side by trackPurchaseServer
    expect(dropzone.EVENTS).toContain("waitlist_join");
  });
});
