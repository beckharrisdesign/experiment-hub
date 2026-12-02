/**
 * notion-only-registry, task 3.3: before any code list is emptied, what Notion
 * holds (the saved snapshot) must equal what the code holds, field for field
 * (design D4). After 3.7 removes the code rows, this becomes a shape test.
 */
import { describe, expect, it } from "vitest";
import { EXPERIMENT_ADS } from "@/lib/google-ads/registry";
import { ORGANIC_EXPERIMENTS } from "@/lib/organic/registry";
import { PROPERTY_LINK_EXTRAS } from "@/lib/property-links";
import { toAds, toLinkExtras, toOrganic } from "@/lib/registry/model";
import { registrySnapshot } from "../fixtures/registry";

const snapshot = registrySnapshot();

describe("registry parity: the Notion snapshot matches the code lists", () => {
  it("organic readout: ORGANIC_EXPERIMENTS", () => {
    expect(toOrganic(snapshot)).toEqual(ORGANIC_EXPERIMENTS);
  });

  it("Ads: EXPERIMENT_ADS", () => {
    expect(toAds(snapshot)).toEqual(EXPERIMENT_ADS);
  });

  it("Links card: PROPERTY_LINK_EXTRAS", () => {
    expect(toLinkExtras(snapshot)).toEqual(PROPERTY_LINK_EXTRAS);
  });

  it("keys every experiment by its own slug", () => {
    for (const [slug, exp] of Object.entries(snapshot.experiments)) expect(exp.slug).toBe(slug);
  });
});
