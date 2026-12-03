/**
 * Walkthrough check (openspec/changes/archive/2026-12-02-google-ads-campaign-service, task
 * 4.1): move a PAUSED service campaign's run dates to today through today
 * plus the plan's days, then read them back. Answers whether Google lets a
 * paused total-budget campaign's dates move. Never enables anything:
 *
 *   op run --env-file=.env.local -- pnpm tsx scripts/ads/check-dates.ts <campaign-name>
 */
import { addDays, todayIn } from "../../lib/google-ads/service";
import {
  getAccountTimeZone,
  listCampaignDetails,
  setCampaignDates,
} from "../../lib/google-ads/campaigns";
import { loadPlan } from "../../lib/google-ads/plan";
import { attributeCampaign } from "../../lib/google-ads/registry";
import { loadRegistry } from "../../lib/registry/load";
import { describeAdsError } from "../../lib/google-ads/errors";

async function main(): Promise<void> {
  const [name] = process.argv.slice(2);
  if (!name) {
    console.error("Usage: scripts/ads/check-dates.ts <campaign-name>");
    process.exit(2);
  }
  // Loaded once, before any Google call; stops here if Notion doesn't answer.
  const registry = await loadRegistry();
  const who = attributeCampaign(name, registry);
  if (who.kind !== "experiment") {
    console.error(`${name} has no plan (it's ${who.kind}). check-dates only touches service campaigns.`);
    process.exit(1);
  }
  const plan = await loadPlan(who.slug, who.run, registry);
  if (!plan.ok) {
    console.error(plan.problems.join("\n"));
    process.exit(1);
  }
  const find = async () => (await listCampaignDetails()).find((c) => c.name === name);
  const before = await find();
  if (!before) {
    console.error(`No campaign named ${name}.`);
    process.exit(1);
  }
  if (before.status !== "PAUSED") {
    console.error(`${name} is ${before.status}, not PAUSED. check-dates only touches paused campaigns.`);
    process.exit(1);
  }
  const tz = await getAccountTimeZone();
  const start = todayIn(tz);
  const end = addDays(start, plan.plan.days);
  console.log(`Before: ${before.startDate} to ${before.endDate}, ${before.budgetPeriod}, ${before.status}`);
  try {
    await setCampaignDates(before.id, start, end);
  } catch (err) {
    console.error(`Google refused moving the dates: ${err instanceof Error ? err.message : String(err)}`);
    console.error("That means the daily-budget fallback in design.md applies.");
    process.exit(1);
  }
  const after = await find();
  console.log(`After:  ${after?.startDate} to ${after?.endDate}, ${after?.budgetPeriod}, ${after?.status}`);
  const moved = after?.startDate === start && after?.endDate === end && after?.status === "PAUSED";
  console.log(moved ? "Dates moved and the campaign is still paused." : "Dates did NOT move as expected.");
  process.exit(moved ? 0 : 1);
}

main().catch((err: unknown) => {
  for (const line of describeAdsError(err)) console.error(line);
  process.exit(1);
});
