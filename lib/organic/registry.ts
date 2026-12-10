/**
 * The organic readout's view of an experiment (openspec/changes/archive/2026-12-10-organic-readout,
 * design Decision 8). The facts live in Notion since notion-only-registry: the
 * experiment's BHD Labs Database row and its Assets rows with Hub use set.
 * `organicExperiment` turns them into this shape and refuses, naming the row
 * and field, when something the readout needs is missing.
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
  /**
   * The project's last day serving the site (its Assets row is Retired, with
   * this in Retired on). From the next day the hub serves it, and its counts
   * come from GA4 Labs by `experiment_slug` (bde-dither-on-hub D6).
   */
  through?: string;
}

/**
 * A retired Search Console property's numbers, kept in Notion because Google
 * may stop letting the account read a property after the site leaves it
 * (Dither's vercel.app property, 2026-12-10). Totals only: queries, pages and
 * keyword-family rows weren't kept.
 */
export interface StoredSearchReading {
  /** YYYY-MM-DD: the days the reading covers. */
  from: string;
  to: string;
  impressions: number;
  clicks: number;
  position: number | null;
  /** YYYY-MM-DD: the day it was read from Search Console. */
  readOn: string;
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
   *
   * `previous.stored` is that property's last reading, used in place of a live
   * read when a range asks for exactly its days.
   */
  searchConsole: {
    site: string;
    previous?: { site: string; through: string; stored?: StoredSearchReading };
  } | null;
  keyUrls?: readonly string[];
  keywordFamily?: readonly string[];
  ga4?: { propertyId: string };
  vercel?: VercelSource;
  columns?: readonly ColumnKey[];
}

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
