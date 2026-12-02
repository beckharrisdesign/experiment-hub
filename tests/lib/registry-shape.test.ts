/**
 * notion-only-registry, task 3.7 (design D4, step 3). Until 3.7 this was the
 * parity test: the saved Notion snapshot had to equal the code lists field
 * for field before they were deleted. With the code lists gone, it checks the
 * shape of what each adapter makes from the snapshot, not its values, so
 * refreshing the snapshot after a Notion edit doesn't break it.
 */
import { describe, expect, it } from "vitest";
import { toAds, toLinkExtras, toOrganic } from "@/lib/registry/model";
import { registrySnapshot } from "../fixtures/registry";

const snapshot = registrySnapshot();
const slugs = Object.keys(snapshot.experiments);
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const DIGITS = /^\d+$/;
const isUrl = (s: string) => /^https?:\/\/[^/\s]+/.test(s);

describe("registry shape: what each adapter makes from the Notion snapshot", () => {
  it("keys every experiment by its own slug", () => {
    for (const [slug, exp] of Object.entries(snapshot.experiments)) expect(exp.slug).toBe(slug);
  });

  it("holds the experiments the other tests read", () => {
    expect(Object.keys(toOrganic(snapshot)).sort()).toEqual(
      expect.arrayContaining(["image-dithering", "mvds", "peace-love-and-compost", "simple-seed-organizer"]),
    );
    expect(Object.keys(toAds(snapshot))).toEqual(
      expect.arrayContaining(["etsy-listing-kit", "simple-seed-organizer"]),
    );
  });

  it("organic readout: every experiment has a source, and each source is well formed", () => {
    for (const [slug, o] of Object.entries(toOrganic(snapshot))) {
      expect(slugs).toContain(slug);
      expect(o.searchConsole ?? o.ga4 ?? o.vercel, slug).toBeTruthy();
      if (o.searchConsole) {
        expect(o.searchConsole.site, slug).toMatch(/^sc-domain:|\/$/);
        if (o.searchConsole.previous) expect(o.searchConsole.previous.through).toMatch(DATE);
      }
      if (o.ga4) expect(o.ga4.propertyId, slug).toMatch(DIGITS);
      if (o.vercel) {
        expect(o.vercel.projectId, slug).toMatch(/^prj_/);
        expect(o.vercel.dashboard, slug).toMatch(/^https:\/\/vercel\.com\/[^/]+\/[^/]+/);
      }
      for (const url of o.keyUrls ?? []) expect(isUrl(url), url).toBe(true);
      if (o.checkpoints?.length) {
        expect(o.day0, slug).toMatch(DATE);
        for (const c of o.checkpoints) {
          expect(c.date, `${slug} ${c.name}`).toMatch(DATE);
          expect(c.date >= o.day0!, `${slug} ${c.name}`).toBe(true);
        }
        expect(o.columns?.length, slug).toBeGreaterThan(0);
      }
    }
  });

  it("Ads: every conversion action has a numeric ID and a name", () => {
    for (const [slug, a] of Object.entries(toAds(snapshot))) {
      expect(slugs).toContain(slug);
      expect(a.conversionActionId, slug).toMatch(DIGITS);
      expect(a.conversionActionName.trim(), slug).not.toBe("");
    }
  });

  it("Links card: admin, hosting, repo and campaigns are well formed", () => {
    for (const [slug, e] of Object.entries(toLinkExtras(snapshot))) {
      expect(slugs).toContain(slug);
      if (e.wordpress) expect(e.wordpress, slug).toMatch(/^https:\/\/[^/]+\/$/);
      if (e.vercelProject) expect(e.vercelProject, slug).toMatch(/^[a-z0-9-]+$/);
      if (e.repo) expect(e.repo, slug).toMatch(/^[\w.-]+$/);
      for (const c of e.campaigns ?? []) {
        expect(c.id, slug).toMatch(DIGITS);
        expect(c.name.trim(), slug).not.toBe("");
      }
    }
  });
});
