/**
 * The organic readout's view of an experiment (openspec/changes/organic-readout,
 * design Decision 8). The facts live in Notion since notion-only-registry: the
 * experiment's BHD Labs Database row and its Assets rows with Hub use set.
 * `organicExperiment` turns them into this shape and refuses, naming the row
 * and field, when something the readout needs is missing.
 *
 * `ORGANIC_EXPERIMENTS` below is the code copy the parity test checks Notion
 * against; task 3.7 removes it.
 */

import {
  ASSETS_DB,
  CHECKPOINTS_DB,
  EXPERIMENTS_DB,
  toOrganic,
  type Registry,
} from "../registry/model";

/**
 * A checkpoint-table column. The formatter maps each key to a value; the
 * order in `columns` is the order of the experiment's README table, after
 * Checkpoint and Date.
 */
export type ColumnKey =
  | "sc.impressions"
  | "sc.clicks"
  | "sc.position"
  | "index.verdict"
  | "ga4.sessions"
  | "vercel.pageviews"
  | `vercel.download:${string}`;

export interface Checkpoint {
  name: string;
  /** YYYY-MM-DD. The checkpoint's range runs from day 0 to this date. */
  date: string;
}

export interface VercelSource {
  teamId: string;
  projectId: string;
  projectName: string;
  /** The project's Analytics page, printed when the API doesn't answer. */
  dashboard: string;
  /** Paths under this prefix are downloads, not page views (Dither: `/downloaded/`). */
  excludePathPrefix?: string;
  /** Download kinds, each counted as page views of `<excludePathPrefix><kind>`. */
  downloads?: readonly string[];
  /** A custom event counted as a cross-check beside the download page views. */
  customEvent?: string;
}

export interface OrganicExperiment {
  /** YYYY-MM-DD, the day the experiment went live; checkpoint ranges start here. */
  day0?: string;
  checkpoints?: readonly Checkpoint[];
  /**
   * The Search Console property exactly as the API expects it: a URL-prefix
   * property ends in `/`, a domain property is `sc-domain:example.com`.
   * `scripts/organic/sites.ts` prints them in that form. Null when the
   * experiment has none.
   *
   * `previous` is the property the site used before it moved: days up to and
   * including `through` are read from it, later days from `site`, and the two
   * are combined, so a range that spans the move keeps its history.
   */
  searchConsole: { site: string; previous?: { site: string; through: string } } | null;
  keyUrls?: readonly string[];
  keywordFamily?: readonly string[];
  ga4?: { propertyId: string };
  vercel?: VercelSource;
  columns?: readonly ColumnKey[];
}

export const ORGANIC_EXPERIMENTS = {
  "image-dithering": {
    day0: "2026-11-12",
    checkpoints: [
      { name: "Day 7", date: "2026-11-19" },
      { name: "Day 28", date: "2026-12-10" },
      { name: "Week 6 (decision)", date: "2026-12-24" },
    ],
    // Custom domain since 2026-12-01 (#687): Search Console refused manual indexing requests on
    // *.vercel.app. Search data through Nov 30 lives in the old property (`previous`), which the
    // readout reads and combines for any range that reaches back before the move.
    searchConsole: {
      site: "https://dither.beckharrisdesign.com/",
      previous: { site: "https://dither-halftone-generator.vercel.app/", through: "2026-11-30" },
    },
    // The sitemap's URLs, including the per-material pages (#685).
    keyUrls: [
      "https://dither.beckharrisdesign.com/",
      "https://dither.beckharrisdesign.com/wood/",
      "https://dither.beckharrisdesign.com/slate/",
      "https://dither.beckharrisdesign.com/acrylic/",
      "https://dither.beckharrisdesign.com/glass/",
      "https://dither.beckharrisdesign.com/leather/",
    ],
    keywordFamily: [
      "image dithering",
      "dither effect",
      "dithering effect",
      "halftone generator",
      "halftone effect",
      "dither image online",
    ],
    vercel: {
      teamId: "team_UhPjDkhxW0b4JX399pdc4iYs",
      projectId: "prj_zzPmzW4cVZnaGS67a4QzhQzqfOjU",
      projectName: "dither-halftone-generator",
      dashboard: "https://vercel.com/katy-beckharrisdes-projects/dither-halftone-generator/analytics",
      excludePathPrefix: "/downloaded/",
      downloads: ["laser-dither", "laser-halftone", "screen-dither", "screen-halftone"],
      customEvent: "png_downloaded",
    },
    columns: [
      "sc.impressions",
      "sc.clicks",
      "sc.position",
      "index.verdict",
      "vercel.pageviews",
      "vercel.download:laser-dither",
      "vercel.download:laser-halftone",
      "vercel.download:screen-dither",
      "vercel.download:screen-halftone",
    ],
  },
  "simple-seed-organizer": {
    ga4: { propertyId: "383008267" },
    // From scripts/organic/sites.ts, 2026-12-01 (siteOwner).
    searchConsole: { site: "sc-domain:simpleseedorganizer.app" },
    // The sitemap's URLs, as written there (2026-12-01).
    keyUrls: [
      "https://simpleseedorganizer.app",
      "https://simpleseedorganizer.app/pricing",
      "https://simpleseedorganizer.app/terms",
      "https://simpleseedorganizer.app/privacy",
    ],
  },
  // WordPress on IONOS, not a hub experiment directory. The page loads
  // Google tag GT-NC6V9QF; GA4 property from the Peace Love and Compost account.
  "peace-love-and-compost": {
    searchConsole: { site: "https://peaceloveandcompost.com/" },
    ga4: { propertyId: "388472804" },
    // Home plus the post sitemap (2026-12-01).
    keyUrls: [
      "https://peaceloveandcompost.com/",
      "https://peaceloveandcompost.com/5-reasons-to-start-gardening-today/",
      "https://peaceloveandcompost.com/august-in-the-central-texas-garden/",
      "https://peaceloveandcompost.com/adhd-garden-hacks/",
      "https://peaceloveandcompost.com/introduction-to-hugelkultur/",
      "https://peaceloveandcompost.com/raised-beds-on-a-slope/",
      "https://peaceloveandcompost.com/custom-diy-drip-irrigation/",
      "https://peaceloveandcompost.com/the-20-best-gardening-gifts-for-christmas-in-2023/",
      "https://peaceloveandcompost.com/what-im-doing-in-my-central-texas-garden-in-july/",
    ],
  },
  // Linked repo beckharrisdesign/mvds, deployed as Vercel project "mvds".
  // Property added 2026-12-01; it verifies once mvds#143 (meta tag) is live.
  "mvds": {
    searchConsole: { site: "https://mvds-roan.vercel.app/" },
    keyUrls: ["https://mvds-roan.vercel.app/", "https://mvds-roan.vercel.app/storybook/"],
    vercel: {
      teamId: "team_UhPjDkhxW0b4JX399pdc4iYs",
      projectId: "prj_eo3CjqK3eJTd41bcfWicvQNs7ZPC",
      projectName: "mvds",
      dashboard: "https://vercel.com/katy-beckharrisdes-projects/mvds/analytics",
    },
  },
} as const satisfies Record<string, OrganicExperiment>;

export class UnregisteredExperimentError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UnregisteredExperimentError";
  }
}

/**
 * One experiment's organic sources, from the registry loaded from Notion.
 * Refuses, naming the Notion row and field, before anything calls Google or
 * Vercel (notion-only-registry, spec: "A missing row or value is refused").
 */
export function organicExperiment(slug: string, registry: Registry): OrganicExperiment {
  const facts = registry.experiments[slug];
  if (!facts) {
    throw new UnregisteredExperimentError(
      `No experiment has repo = "${slug}" in the ${EXPERIMENTS_DB}. Check the slug, or add the experiment's row there.`,
    );
  }
  const exp = toOrganic({ experiments: { [slug]: facts } })[slug];
  if (!exp) {
    throw new UnregisteredExperimentError(
      `${EXPERIMENTS_DB} row "${facts.name}" (repo = "${slug}") has no ${ASSETS_DB} row with Hub use = Search Console property, GA4 property or Vercel project, so the readout has nothing to read. Add one, linked to the experiment in Product.`,
    );
  }
  return exp;
}

/** A checkpoint's cumulative range: day 0 through the checkpoint's date. */
export function checkpointRange(
  exp: OrganicExperiment,
  name: string,
  slug = "this experiment",
): { from: string; to: string; checkpoint: Checkpoint } {
  const checkpoints = exp.checkpoints ?? [];
  const checkpoint = checkpoints.find((c) => c.name === name);
  if (!checkpoint || !exp.day0) {
    const known = checkpoints.map((c) => c.name).join(", ") || "none";
    throw new Error(
      `No checkpoint "${name}" for ${slug} in ${CHECKPOINTS_DB}. Known checkpoints: ${known}. Add it there, linked to the experiment, with Day 0 set on its ${EXPERIMENTS_DB} row.`,
    );
  }
  return { from: exp.day0, to: checkpoint.date, checkpoint: { name: checkpoint.name, date: checkpoint.date } };
}
