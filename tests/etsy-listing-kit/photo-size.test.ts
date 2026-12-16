// @vitest-environment node
/**
 * elk-photo-size-page: the figures as data (3.1), the button's link on each
 * host (3.4), the page leaving search when it closes (3.7, outcome 1.10) and
 * burst 4's plan as a checked draft (3.9, outcome 1.9).
 */
import fs from "node:fs";
import path from "node:path";
import { describe, it, expect } from "vitest";
import {
  ANSWER_ROWS,
  ETSY_ANNOUNCEMENT,
  ETSY_HELP,
  HEADLINE,
  SOURCES,
  SOURCES_READ_ON,
  formatReadOn,
  kitHref,
  photoSizeMetadata,
  sellerType,
} from "@/lib/etsy-listing-kit/photo-size";
import { elkSearchPages } from "@/lib/search-files";
import { checkPlan, planSchema } from "@/lib/google-ads/plan";
import { registrySnapshot } from "../fixtures/registry";

// ---------------------------------------------------------------------------
// Figures as data (3.1, 1.2)
// ---------------------------------------------------------------------------

describe("the answer rows", () => {
  it("are the four figures, in the order the page shows them", () => {
    expect(ANSWER_ROWS.map((r) => r.label)).toEqual([
      "Size",
      "First photo",
      "Files",
      "Thumbnails",
    ]);
    expect(ANSWER_ROWS[0].text).toMatch(/2000px .*shortest side/);
    expect(ANSWER_ROWS[1].text).toMatch(/635px/);
    expect(ANSWER_ROWS[1].text).toMatch(/landscape or square/i);
    expect(ANSWER_ROWS[2].text).toMatch(/JPG.*PNG.*GIF/);
    expect(ANSWER_ROWS[2].text).toMatch(/1 MB/);
    expect(ANSWER_ROWS[3].text).toMatch(/crop/i);
  });

  it("each link to one of the two Etsy pages", () => {
    const urls = [ETSY_HELP.url, ETSY_ANNOUNCEMENT.url];
    for (const row of ANSWER_ROWS) expect(urls).toContain(row.source);
    expect(
      urls.every((u) => u.startsWith("https://") && /etsy\.com\//.test(u)),
    ).toBe(true);
  });

  it("pin each figure to the page that states it", () => {
    const source = Object.fromEntries(
      ANSWER_ROWS.map((r) => [r.label, r.source]),
    );
    // "2000px on the shortest side" is the announcement's wording; the help
    // article says 2000 wide and high.
    expect(source.Size).toBe(ETSY_ANNOUNCEMENT.url);
    expect(source["First photo"]).toBe(ETSY_HELP.url);
    expect(source.Files).toBe(ETSY_HELP.url);
    expect(source.Thumbnails).toBe(ETSY_HELP.url);
  });

  it("lists both sources side by side, the help article first", () => {
    expect(SOURCES).toEqual([ETSY_HELP, ETSY_ANNOUNCEMENT]);
  });

  it("carries a real reading date and shows it plainly", () => {
    expect(SOURCES_READ_ON).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(formatReadOn("2026-12-15")).toBe("15 Dec 2026");
  });

  it("has the ad headline as the page headline", () => {
    expect(HEADLINE).toBe(
      "Etsy listing photos: at least 2000px on the shortest side",
    );
  });
});

// ---------------------------------------------------------------------------
// The button opens the kit with the type picked (3.4, 1.6)
// ---------------------------------------------------------------------------

describe("kitHref", () => {
  it("opens the kit root on the kit’s own host", () => {
    expect(kitHref("wall-art", "listingkit.beckharrisdesign.com")).toBe(
      "/?type=wall-art",
    );
    expect(kitHref("embroidery", "etsy-listing-kit.vercel.app")).toBe(
      "/?type=embroidery",
    );
  });

  it("opens the kit under its labs path anywhere else", () => {
    expect(kitHref("wall-art", "localhost")).toBe(
      "/etsy-listing-kit?type=wall-art",
    );
    expect(kitHref("embroidery", "experiment-hub-git-x.vercel.app")).toBe(
      "/etsy-listing-kit?type=embroidery",
    );
  });

  it("maps each seller type to the kit type it presets", () => {
    expect(sellerType("prints").productType).toBe("wall-art");
    expect(sellerType("embroidery").productType).toBe("embroidery");
    expect(sellerType("photographed").productType).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// A closed page leaves search (3.7, 1.10)
// ---------------------------------------------------------------------------

describe("PHOTO_SIZE_PAGE_OPEN", () => {
  const PAGE = "https://listingkit.beckharrisdesign.com/etsy-photo-size";

  it("lists the page in the kit’s sitemap while open, and drops it when closed", () => {
    expect(elkSearchPages(true)).toEqual([
      "https://listingkit.beckharrisdesign.com/",
      PAGE,
    ]);
    expect(elkSearchPages(false)).toEqual([
      "https://listingkit.beckharrisdesign.com/",
    ]);
  });

  it("is indexable while open, with its own canonical address", () => {
    const open = photoSizeMetadata(true);
    expect(open.robots).toBeUndefined();
    expect(open.alternates?.canonical).toBe(PAGE);
    expect(String(open.title)).toBe(
      "Etsy listing photo size: 2000px on the shortest side",
    );
    expect(open.description).toBeTruthy();
  });

  it("serves noindex when closed", () => {
    expect(photoSizeMetadata(false).robots).toEqual({
      index: false,
      follow: true,
    });
  });
});

// ---------------------------------------------------------------------------
// Burst 4's plan is a checked draft (3.9, 1.9)
// ---------------------------------------------------------------------------

describe("burst4-photo-size.json", () => {
  const file = path.join(
    process.cwd(),
    "experiments/etsy-listing-kit/ads/burst4-photo-size.json",
  );
  const raw = JSON.parse(fs.readFileSync(file, "utf8"));

  it("has no problem in the plan check except that it is a draft", () => {
    const check = checkPlan(
      raw,
      "etsy-listing-kit",
      "burst4-photo-size",
      registrySnapshot(),
    );
    expect(check).toEqual({
      ok: false,
      problems: [
        "This plan is marked draft. Set draft to false when it's ready to become a campaign.",
      ],
    });
  });

  it("holds the proposal’s settings", () => {
    const plan = planSchema.parse(raw);
    expect(plan.draft).toBe(true);
    expect(plan.landingUrl).toBe(
      "https://listingkit.beckharrisdesign.com/etsy-photo-size",
    );
    expect(plan.keywords.every((k) => k.matchType === "EXACT")).toBe(true);
    expect(plan.keywords.map((k) => k.text).sort()).toEqual([
      "best size for etsy listing photos",
      "etsy image size",
      "etsy listing image size",
      "etsy listing photo size",
      "etsy photo dimensions",
      "etsy photo size",
      "etsy thumbnail size",
    ]);
    for (const n of ["banner", "logo", "profile", "cover"])
      expect(plan.negativeKeywords).toContain(n);
    expect(plan.maxCpcUsd).toBeLessThanOrEqual(1);
    expect(plan.totalBudgetUsd).toBe(10);
    expect(plan.days).toBe(14);
  });

  it("blocks none of its own keywords with a negative", () => {
    const plan = planSchema.parse(raw);
    const words = new Set(plan.keywords.flatMap((k) => k.text.split(" ")));
    for (const n of plan.negativeKeywords ?? []) {
      expect(
        n.split(" ").every((w) => words.has(w)),
        `negative "${n}" blocks a keyword`,
      ).toBe(false);
    }
  });

  it("leads with the page’s headline", () => {
    const plan = planSchema.parse(raw);
    expect(plan.headlines.join(" | ")).toMatch(/2000px/);
    expect(
      plan.descriptions.some((d) => /print and embroidery sellers/i.test(d)),
    ).toBe(true);
  });
});
