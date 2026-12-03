/**
 * Find which part of a plan's campaign Google Ads refuses, without creating
 * anything (openspec/changes/archive/2026-12-02-google-ads-campaign-service, task 4.1). Each
 * variant is sent with validate_only, so Google checks the full request and
 * writes nothing:
 *
 *   op run --env-file=.env.local -- pnpm tsx scripts/ads/diagnose-create.ts <experiment-slug> <run>
 */
import { createCampaign, getAccountTimeZone, type CreateCampaignInput } from "../../lib/google-ads/campaigns";
import { describeAdsError } from "../../lib/google-ads/errors";
import { loadPlan } from "../../lib/google-ads/plan";
import { addDays, todayIn, toCampaignInput } from "../../lib/google-ads/service";
import { loadRegistry } from "../../lib/registry/load";

async function main(): Promise<void> {
  const [slug, run] = process.argv.slice(2);
  if (!slug || !run) {
    console.error("Usage: scripts/ads/diagnose-create.ts <experiment-slug> <run>");
    process.exit(2);
  }
  // Loaded once, before any Google call; stops here if Notion doesn't answer.
  const checked = await loadPlan(slug, run, await loadRegistry());
  if (!checked.ok) {
    console.error(checked.problems.join("\n"));
    process.exit(1);
  }
  const start = addDays(todayIn(await getAccountTimeZone()), 1);
  const planned = toCampaignInput(checked.plan, slug, run, start);
  const { aiMax: _aiMax, ...withoutAiMax } = planned;
  const { locationIds: _l, languageId: _g, ...withoutTargeting } = planned;
  const { totalBudgetUsd, ...rest } = planned;
  const daily: CreateCampaignInput = {
    ...rest,
    dailyBudgetUsd: Math.max(1, Math.round((totalBudgetUsd! / checked.plan.days) * 100) / 100),
  };
  const { startDate: _s, endDate: _e, ...dailyNoDates } = daily;

  const variants: Array<[string, CreateCampaignInput]> = [
    ["as planned (total budget, dates, Presence, language, AI Max off)", planned],
    ["without the AI Max setting", withoutAiMax],
    ["without locations and language", withoutTargeting],
    ["daily budget instead of total, same dates", daily],
    ["daily budget, no dates", dailyNoDates],
    // Google Help: a total budget runs "between 3 and 90 days". These settle
    // whether the refusal above is the run being too short, and how Google
    // counts days (end date inclusive or not).
    ...([
      [2, 15],
      [3, 15],
      [6, 30],
      [13, 50],
      [29, 100],
    ] as const).map(([span, total]): [string, CreateCampaignInput] => [
      `total budget $${total}, ${start} to ${addDays(start, span)} (${span + 1} calendar days)`,
      { ...planned, totalBudgetUsd: total, endDate: addDays(start, span) },
    ]),
  ];
  console.log(`Validate-only checks for ${planned.name}. Nothing is created.\n`);
  for (const [label, input] of variants) {
    try {
      await createCampaign(input, { validateOnly: true });
      console.log(`PASS  ${label}`);
    } catch (err) {
      console.log(`FAIL  ${label}`);
      for (const line of describeAdsError(err)) console.log(`      ${line}`);
    }
  }
}

main().catch((err: unknown) => {
  for (const line of describeAdsError(err)) console.error(line);
  process.exit(1);
});
