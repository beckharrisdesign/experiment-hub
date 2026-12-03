/**
 * Ad plan files (openspec/changes/archive/2026-12-02-google-ads-campaign-service, spec
 * ad-plan-campaigns): one JSON file per run at
 * `experiments/<slug>/ads/<run>.json`, checked against the hub convention
 * before anything reaches Google Ads.
 *
 * Every convention rule lives in this file, so a refusal's wording comes
 * from one place and is the same in tests, the create command and the start
 * command.
 */
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { z } from "zod";
import type { Registry } from "../registry/model";
import { adsRefusal, campaignName, RUN_ID } from "./registry";

/**
 * Run length, in days. A run ends at 23:59:59 on start date + days, so it
 * lasts `days` full days plus the end date itself. Measured live
 * 2026-11-30: Google refused a total-budget run of 3 calendar days
 * (one second short of 72 hours) and accepted 4. Google Help says a total
 * budget covers "between 3 and 90 days", so 89 keeps the longest run inside
 * that (90 itself is untested).
 */
export const MIN_DAYS = 3;
export const MAX_DAYS = 89;

const keyword = z.object({
  text: z.string().trim().min(1, "A keyword's text is empty."),
  matchType: z.enum(["EXACT", "PHRASE"], {
    error: (issue) =>
      issue.input === "BROAD"
        ? "Broad match isn't allowed: use EXACT or PHRASE (auto-apply's broad keywords took 38 of SSO-validation-phase1's 40 clicks)."
        : "Each keyword needs matchType EXACT or PHRASE.",
  }),
});

export const planSchema = z.object({
  /** A draft plan is kept for the record but can't become a campaign. */
  draft: z.boolean().optional(),
  landingUrl: z.url("landingUrl must be a full URL."),
  totalBudgetUsd: z
    .number({ error: "The plan has no total budget: set totalBudgetUsd, the most the run can spend." })
    .positive("totalBudgetUsd must be more than zero."),
  days: z
    .number({ error: "The plan has no length: set days, how long the run lasts once started." })
    .int("days must be a whole number.")
    .min(MIN_DAYS, `A run must last at least ${MIN_DAYS} days: Google refuses a shorter total budget.`)
    .max(MAX_DAYS, `A run can last at most ${MAX_DAYS} days, so it stays inside Google's 90-day limit for a total budget.`),
  locations: z
    .array(z.number().int().positive(), { error: "The plan has no locations: list Google geo target IDs (US 2840, Canada 2124)." })
    .min(1, "The plan has no locations: list Google geo target IDs (US 2840, Canada 2124)."),
  languageId: z.number({ error: "The plan has no language: set languageId (English 1000)." }).int().positive(),
  keywords: z.array(keyword).min(1, "The plan has no keywords."),
  negativeKeywords: z.array(z.string().trim().min(1)).optional(),
  headlines: z
    .array(z.string().trim().min(1).max(30, "Headlines can be at most 30 characters."))
    .min(3, "Responsive Search Ads need at least 3 headlines.")
    .max(15, "Responsive Search Ads take at most 15 headlines."),
  descriptions: z
    .array(z.string().trim().min(1).max(90, "Descriptions can be at most 90 characters."))
    .min(2, "Responsive Search Ads need at least 2 descriptions.")
    .max(4, "Responsive Search Ads take at most 4 descriptions."),
  /** Optional Maximize-clicks CPC ceiling; see CreateCampaignInput.maxCpcUsd. */
  maxCpcUsd: z.number().positive().optional(),
  /** Written back by the create command once the campaign exists. */
  campaignId: z.string().regex(/^\d+$/).optional(),
});

export type AdPlan = z.infer<typeof planSchema>;

export type PlanCheck =
  | { ok: true; plan: AdPlan }
  | { ok: false; problems: string[] };

export function planPath(slug: string, run: string, root = process.cwd()): string {
  return join(root, "experiments", slug, "ads", `${run}.json`);
}

/**
 * Check a parsed plan against every convention rule that needs no network.
 * All problems are collected, so one run shows everything that's wrong.
 */
export function checkPlan(raw: unknown, slug: string, run: string, registry: Registry): PlanCheck {
  const problems: string[] = [];
  if (!RUN_ID.test(run)) {
    problems.push(`Run "${run}" isn't a valid run ID: use lowercase letters and digits, like burst2.`);
  }
  const refusal = adsRefusal(slug, registry);
  if (refusal) problems.push(refusal);
  const parsed = planSchema.safeParse(raw);
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      if (!problems.includes(issue.message)) problems.push(issue.message);
    }
  } else {
    if (parsed.data.draft) {
      problems.push("This plan is marked draft. Set draft to false when it's ready to become a campaign.");
    }
    const tagged = utmParams(parsed.data.landingUrl);
    if (tagged.length > 0) {
      problems.push(
        `landingUrl already carries ${tagged.join(", ")}. Remove them: the service adds utm_source, utm_medium and utm_campaign itself.`,
      );
    }
  }
  return problems.length ? { ok: false, problems } : { ok: true, plan: parsed.data! };
}

export async function loadPlan(
  slug: string,
  run: string,
  registry: Registry,
  root = process.cwd(),
): Promise<PlanCheck> {
  // An experiment Notion doesn't know, or one with no conversion action, is
  // the problem to name first: a plan file wouldn't help it.
  const refusal = adsRefusal(slug, registry);
  const path = planPath(slug, run, root);
  let text: string;
  try {
    text = await readFile(path, "utf8");
  } catch {
    return { ok: false, problems: [...(refusal ? [refusal] : []), `No plan file at ${path}.`] };
  }
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch (err) {
    return { ok: false, problems: [`${path} isn't valid JSON: ${(err as Error).message}`] };
  }
  return checkPlan(raw, slug, run, registry);
}

/** Record the created campaign's ID in the plan file, keeping its formatting style. */
export async function recordCampaignId(
  slug: string,
  run: string,
  campaignId: string,
  root = process.cwd(),
): Promise<void> {
  const path = planPath(slug, run, root);
  const raw = JSON.parse(await readFile(path, "utf8")) as Record<string, unknown>;
  raw.campaignId = campaignId;
  await writeFile(path, `${JSON.stringify(raw, null, 2)}\n`);
}

/** The UTM suffix the convention puts on every campaign. */
export function utmSuffix(slug: string, run: string): string {
  return `utm_source=google&utm_medium=cpc&utm_campaign=${campaignName(slug, run)}`;
}

function utmParams(url: string): string[] {
  try {
    return [...new URL(url).searchParams.keys()].filter((k) => k.toLowerCase().startsWith("utm_"));
  } catch {
    return [];
  }
}
