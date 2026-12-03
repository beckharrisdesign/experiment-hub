/**
 * The hub's Google Ads campaign service
 * (openspec/changes/archive/2026-12-02-google-ads-campaign-service): create a paused, capped
 * campaign from an experiment's ad plan, start a run, and read out every
 * campaign in the account.
 *
 * Money-safety contract:
 * - create only ever makes PAUSED campaigns;
 * - start is the only path from paused to enabled, and Katy runs it;
 * - nothing here changes account-level settings.
 *
 * Google calls are passed in as `AdsOps` so the logic is testable without an
 * account; the scripts in scripts/ads/ use the real module.
 */
import { mkdir, writeFile } from "node:fs/promises";
import { access } from "node:fs/promises";
import { dirname, join } from "node:path";
import * as module from "./campaigns";
import { getPerformance, type PerformanceRow } from "./reporting";
import { checkPlan, loadPlan, planPath, recordCampaignId, utmSuffix, type AdPlan } from "./plan";
import { attributeCampaign, campaignName, experimentAds } from "./registry";
import { loadRegistry, type Registry } from "../registry/load";
import { describeAdsError } from "./errors";

export interface AdsOps {
  listCampaignDetails: () => Promise<module.CampaignDetail[]>;
  createCampaign: (input: module.CreateCampaignInput) => Promise<module.CreatedCampaign>;
  setCampaignGoal: (campaignId: string, conversionActionId: string, goalName: string) => Promise<unknown>;
  getCampaignGoal: (campaignId: string) => Promise<module.CampaignGoalState>;
  setCampaignDates: (campaignId: string, startDate: string, endDate: string) => Promise<void>;
  enableCampaign: (campaignId: string) => Promise<unknown>;
  getAccountTimeZone: () => Promise<string>;
  getEnabledKeywordAutoApply: () => Promise<string[]>;
  getPerformance: (q: { startDate: string; endDate: string }) => Promise<PerformanceRow[]>;
}

export const realOps: AdsOps = {
  listCampaignDetails: module.listCampaignDetails,
  createCampaign: module.createCampaign,
  setCampaignGoal: module.setCampaignGoal,
  getCampaignGoal: module.getCampaignGoal,
  setCampaignDates: module.setCampaignDates,
  enableCampaign: module.enableCampaign,
  getAccountTimeZone: module.getAccountTimeZone,
  getEnabledKeywordAutoApply: module.getEnabledKeywordAutoApply,
  getPerformance,
};

export interface ServiceDeps {
  ops?: AdsOps;
  /** Repo root that holds experiments/; defaults to the working directory. */
  root?: string;
  /** Landing page fetch; defaults to global fetch. */
  fetcher?: (url: string) => Promise<{ status: number }>;
  /** "Now", for tests. */
  now?: () => Date;
  /**
   * The experiment registry; loaded from Notion once per command when not
   * given, before any Google call. Tests pass the snapshot.
   */
  registry?: Registry;
}

export type Outcome =
  | { ok: true; lines: string[] }
  | { ok: false; problems: string[]; lines?: string[] };

/** Today's date (YYYY-MM-DD) in a time zone. */
export function todayIn(timeZone: string, now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

/** Add whole days to a YYYY-MM-DD date. */
export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Landing page must not carry UTM tags (checked in the plan) and must load. */
export async function checkLandingPage(
  url: string,
  fetcher: NonNullable<ServiceDeps["fetcher"]>,
): Promise<string[]> {
  try {
    const res = await fetcher(url);
    return res.status === 200
      ? []
      : [`landingUrl returned HTTP ${res.status}, not 200. Fix the page before paying to send people to it.`];
  } catch (err) {
    return [`landingUrl didn't load: ${(err as Error).message}`];
  }
}

const defaultFetcher: NonNullable<ServiceDeps["fetcher"]> = (url) =>
  fetch(url, { redirect: "follow" });

/**
 * Turn a plan into a paused campaign. Re-running after the goal step failed
 * finishes the goal instead of creating a second campaign.
 */
export async function createFromPlan(
  slug: string,
  run: string,
  deps: ServiceDeps = {},
): Promise<Outcome> {
  const registry = deps.registry ?? (await loadRegistry());
  const ops = deps.ops ?? realOps;
  const root = deps.root ?? process.cwd();
  const checked = await loadPlan(slug, run, registry, root);
  if (!checked.ok) return { ok: false, problems: checked.problems };
  const plan = checked.plan;
  const ads = experimentAds(slug, registry)!;
  const name = campaignName(slug, run);
  // One custom goal per experiment: Google allows only one per conversion action.
  const goalName = `${slug} goal`;

  if (plan.campaignId) {
    const goal = await ops.getCampaignGoal(plan.campaignId);
    if (module.onlyOwnGoalCounts(goal)) {
      return {
        ok: true,
        lines: [`${name} already exists (campaign ${plan.campaignId}) with its goal set. Nothing to do.`],
      };
    }
    await ops.setCampaignGoal(plan.campaignId, ads.conversionActionId, goalName);
    return {
      ok: true,
      lines: [`Finished the goal step for ${name} (campaign ${plan.campaignId}): it counts only "${ads.conversionActionName}".`],
    };
  }

  const problems = [
    ...(await checkLandingPage(plan.landingUrl, deps.fetcher ?? defaultFetcher)),
  ];
  const autoApply = await ops.getEnabledKeywordAutoApply();
  if (autoApply.length) {
    problems.push(
      `The account has keyword auto-apply on (${autoApply.join(", ")}). Turn it off in Google Ads → Recommendations → Auto-apply before creating campaigns; the service doesn't change account settings.`,
    );
  }
  const existing = await ops.listCampaignDetails();
  if (existing.some((c) => c.name === name)) {
    problems.push(`A campaign named ${name} already exists. Use a new run ID.`);
  }
  if (problems.length) return { ok: false, problems };

  // Placeholder dates: a total budget needs them at creation. The start
  // command moves them to the real run when Katy starts it.
  const tz = await ops.getAccountTimeZone();
  const placeholderStart = addDays(todayIn(tz, deps.now?.()), 1);
  let created: module.CreatedCampaign;
  try {
    created = await ops.createCampaign(toCampaignInput(plan, slug, run, placeholderStart));
  } catch (err) {
    return {
      ok: false,
      problems: [
        "Google Ads refused the campaign. The request is all-or-nothing, so nothing was created:",
        ...describeAdsError(err),
      ],
    };
  }
  await recordCampaignId(slug, run, created.campaignId, root);

  const lines = [
    `Created ${name} (campaign ${created.campaignId}), paused.`,
    `Total budget $${plan.totalBudgetUsd.toFixed(2)} over ${plan.days} days once started.`,
  ];
  try {
    await ops.setCampaignGoal(created.campaignId, ads.conversionActionId, goalName);
    lines.push(`Goal: only "${ads.conversionActionName}" counts.`);
    return { ok: true, lines };
  } catch (err) {
    return {
      ok: false,
      lines,
      problems: [
        `The campaign exists and is paused, but setting its goal failed: ${describeAdsError(err).join(" / ")}. Run create again to finish the goal step; start won't enable it until the goal is set.`,
      ],
    };
  }
}

export function toCampaignInput(
  plan: AdPlan,
  slug: string,
  run: string,
  startDate: string,
): module.CreateCampaignInput {
  return {
    name: campaignName(slug, run),
    totalBudgetUsd: plan.totalBudgetUsd,
    startDate,
    endDate: addDays(startDate, plan.days),
    finalUrl: plan.landingUrl,
    finalUrlSuffix: utmSuffix(slug, run),
    locationIds: plan.locations,
    languageId: plan.languageId,
    aiMax: false,
    headlines: plan.headlines,
    descriptions: plan.descriptions,
    keywords: plan.keywords,
    negativeKeywords: plan.negativeKeywords,
    maxCpcUsd: plan.maxCpcUsd,
  };
}

/** Start a paused run: date it from today, then enable it. */
export async function startRun(campaign: string, deps: ServiceDeps = {}): Promise<Outcome> {
  const registry = deps.registry ?? (await loadRegistry());
  const ops = deps.ops ?? realOps;
  const root = deps.root ?? process.cwd();
  const who = attributeCampaign(campaign, registry);
  if (who.kind !== "experiment") {
    return {
      ok: false,
      problems: [`${campaign} has no plan (it's ${who.kind}), so start won't touch it. Change it in Google Ads by hand if you need to.`],
    };
  }
  const path = planPath(who.slug, who.run, root);
  if (!(await exists(path))) {
    return { ok: false, problems: [`${campaign} has no plan at ${path}, so start won't touch it.`] };
  }
  const checked = await loadPlan(who.slug, who.run, registry, root);
  if (!checked.ok) return { ok: false, problems: checked.problems };
  const plan = checked.plan;

  const match = (await ops.listCampaignDetails()).find((c) => c.name === campaign);
  if (!match) return { ok: false, problems: [`No campaign named ${campaign} in the account. Run create first.`] };
  const problems: string[] = [];
  if (match.status !== "PAUSED") problems.push(`${campaign} is ${match.status}, not PAUSED. start only starts paused runs.`);
  const goal = await ops.getCampaignGoal(match.id);
  if (!module.onlyOwnGoalCounts(goal)) {
    problems.push(
      goal.customGoalResourceName && goal.standardGoalsCounting
        ? `${campaign} still counts ${goal.standardGoalsCounting} account-wide goal(s) besides its own. Run create again to finish the goal step.`
        : `${campaign} has no goal of its own yet. Run create again to finish the goal step.`,
    );
  }
  if (problems.length) return { ok: false, problems };

  const tz = await ops.getAccountTimeZone();
  const start = todayIn(tz, deps.now?.());
  const end = addDays(start, plan.days);
  await ops.setCampaignDates(match.id, start, end);
  await ops.enableCampaign(match.id);
  return {
    ok: true,
    lines: [
      `Started ${campaign} (campaign ${match.id}).`,
      `Runs ${start} to ${end} (${tz}), spending at most $${(match.totalBudgetUsd ?? plan.totalBudgetUsd).toFixed(2)}.`,
    ],
  };
}

export interface ReadoutRow {
  campaign: string;
  experiment: string;
  status: string;
  costUsd: number;
  capUsd: number | null;
  clicks: number;
  conversions: number;
}

/** Every campaign in the account for a date range, removed ones included. */
export async function buildReadout(
  from: string,
  to: string,
  deps: ServiceDeps = {},
): Promise<ReadoutRow[]> {
  const registry = deps.registry ?? (await loadRegistry());
  const ops = deps.ops ?? realOps;
  const [campaigns, performance] = await Promise.all([
    ops.listCampaignDetails(),
    ops.getPerformance({ startDate: from, endDate: to }),
  ]);
  const byId = new Map<string, PerformanceRow>();
  for (const row of performance) byId.set(row.campaignId, row);
  return campaigns.map((c) => {
    const who = attributeCampaign(c.name, registry);
    const perf = byId.get(c.id);
    return {
      campaign: c.name,
      experiment: who.kind === "experiment" ? who.slug : who.kind,
      status: c.status,
      costUsd: perf?.costUsd ?? 0,
      capUsd: c.totalBudgetUsd,
      clicks: perf?.clicks ?? 0,
      conversions: perf?.conversions ?? 0,
    };
  });
}

export function formatReadout(
  rows: ReadoutRow[],
  from: string,
  to: string,
  readOn: string,
  accountId: string,
): string {
  const money = (n: number) => `$${n.toFixed(2)}`;
  const account = accountId.replace(/^(\d{3})(\d{3})(\d{4})$/, "$1-$2-$3");
  const lines = [
    `## Google Ads readout, ${from} to ${to}`,
    "",
    `Read ${readOn} from account ${account}. Conversions is Google's "Conversions" column.`,
    "",
    "| Campaign | Experiment | Status | Cost | Cap | Clicks | Conversions |",
    "| --- | --- | --- | --- | --- | --- | --- |",
    ...rows.map(
      (r) =>
        `| ${r.campaign} | ${r.experiment} | ${r.status} | ${money(r.costUsd)} | ${r.capUsd === null ? "no cap" : money(r.capUsd)} | ${r.clicks} | ${r.conversions} |`,
    ),
  ];
  return `${lines.join("\n")}\n`;
}

export async function saveReadout(markdown: string, from: string, to: string, root = process.cwd()): Promise<string> {
  const path = join(root, "docs", "ads", "readouts", `${from}_${to}.md`);
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, markdown);
  return path;
}

async function exists(path: string): Promise<boolean> {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}

export { checkPlan };
