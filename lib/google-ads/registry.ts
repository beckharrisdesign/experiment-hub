/**
 * Which hub experiment owns which Google Ads conversion action, and which
 * campaigns predate the naming convention
 * (openspec/changes/google-ads-campaign-service, design: "The registry").
 *
 * Code rather than JSON so a mistyped slug is a type error and tests can
 * import it. An experiment that isn't listed here can't create campaigns:
 * its plan is refused until it has its own conversion action.
 */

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

export function experimentAds(slug: string): ExperimentAds | undefined {
  return (EXPERIMENT_ADS as Record<string, ExperimentAds>)[slug];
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
export function attributeCampaign(name: string): Attribution {
  if (LEGACY_CAMPAIGNS.includes(name)) return { kind: "legacy" };
  const slugs = Object.keys(EXPERIMENT_ADS).sort((a, b) => b.length - a.length);
  for (const slug of slugs) {
    const prefix = `${slug}-`;
    if (name.startsWith(prefix)) {
      const run = name.slice(prefix.length);
      if (RUN_ID.test(run)) return { kind: "experiment", slug, run };
    }
  }
  return { kind: "unattributed" };
}
