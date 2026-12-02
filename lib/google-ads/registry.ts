/**
 * Which hub experiment owns which Google Ads conversion action, and which
 * campaigns predate the naming convention
 * (openspec/changes/google-ads-campaign-service, design: "The registry").
 *
 * Since notion-only-registry, conversion actions live in Notion: an Assets
 * row with Hub use = Ads conversion action. Every function here takes the
 * loaded registry as an argument. An experiment without that row can't create
 * campaigns: its plan is refused until it has its own conversion action.
 * `EXPERIMENT_ADS` is the code copy the parity test checks Notion against;
 * task 3.7 removes it. `LEGACY_CAMPAIGNS` and `RUN_ID` are rules about names
 * and stay here.
 */
import { ASSETS_DB, EXPERIMENTS_DB, toAds, type Registry } from "../registry/model";

export interface ExperimentAds {
  /** Google Ads conversion action ID in account 671-160-6591. */
  conversionActionId: string;
  /** The action's name as Google Ads shows it, for messages and goal names. */
  conversionActionName: string;
}

export const EXPERIMENT_ADS = {
  "etsy-listing-kit": {
    conversionActionId: "7917701953",
    conversionActionName: "Etsy Listing Kit purchase",
  },
  "simple-seed-organizer": {
    conversionActionId: "7659388987",
    conversionActionName: "Sign-up",
  },
} as const satisfies Record<string, ExperimentAds>;

export type RegisteredExperiment = keyof typeof EXPERIMENT_ADS;

/**
 * Campaigns created before the convention, by exact name. Checked before the
 * slug prefix match, because `etsy-listing-kit-test1` would otherwise read as
 * run `test1` of the kit.
 */
export const LEGACY_CAMPAIGNS: readonly string[] = [
  "etsy-listing-kit-test1",
  "SSO-validation-phase1",
  "service-0614",
  "Current features",
  "Service Cloud Features",
  "SwiftSketchAI Text Campaign",
  "SwiftSketchAI Tests",
  "Control your content",
  "Keyword Batch 1",
];

/** A run ID: lowercase letters and digits, optionally hyphen-joined (`burst2`, `phase-2`). */
export const RUN_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function experimentAds(slug: string, registry: Registry): ExperimentAds | undefined {
  return toAds(registry)[slug];
}

/**
 * Why an experiment can't have campaigns, naming the Notion row and field to
 * fill; null when it can (notion-only-registry, spec: "A missing value names
 * its field").
 */
export function adsRefusal(slug: string, registry: Registry): string | null {
  const facts = registry.experiments[slug];
  if (!facts) {
    return `No experiment has repo = "${slug}" in the ${EXPERIMENTS_DB}. Check the slug, or add the experiment's row there.`;
  }
  if (!experimentAds(slug, registry)) {
    return `${slug} has no ${ASSETS_DB} row with Hub use = Ads conversion action, so its campaign would have no goal. Create the conversion action in Google Ads, then add its row (the action ID in Resource identifier, its name in Text), linked to the experiment in Product.`;
  }
  return null;
}

/** The conventional campaign name for an experiment's run. */
export function campaignName(slug: string, run: string): string {
  return `${slug}-${run}`;
}

export type Attribution =
  | { kind: "experiment"; slug: string; run: string }
  | { kind: "legacy" }
  | { kind: "unattributed" };

/**
 * Map a campaign name back to its experiment. Slugs contain hyphens, so the
 * name can't be split on a character: the longest registered slug that
 * prefixes it wins. A renamed or hand-made campaign reads as unattributed
 * rather than being guessed at.
 */
export function attributeCampaign(name: string, registry: Registry): Attribution {
  if (LEGACY_CAMPAIGNS.includes(name)) return { kind: "legacy" };
  const slugs = Object.keys(toAds(registry)).sort((a, b) => b.length - a.length);
  for (const slug of slugs) {
    const prefix = `${slug}-`;
    if (name.startsWith(prefix)) {
      const run = name.slice(prefix.length);
      if (RUN_ID.test(run)) return { kind: "experiment", slug, run };
    }
  }
  return { kind: "unattributed" };
}
