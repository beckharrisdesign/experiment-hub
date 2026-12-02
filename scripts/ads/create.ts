/**
 * Create a paused Google Ads campaign from an experiment's ad plan
 * (openspec/changes/archive/2026-12-02-google-ads-campaign-service). Run from Katy's terminal:
 *
 *   op run --env-file=.env.local -- pnpm tsx scripts/ads/create.ts <experiment-slug> <run>
 *
 * Never enables anything. Re-running after a failed goal step finishes it.
 */
import { createFromPlan } from "../../lib/google-ads/service";
import { report } from "./report";
import { describeAdsError } from "../../lib/google-ads/errors";

async function main(): Promise<void> {
  const [slug, run] = process.argv.slice(2);
  if (!slug || !run) {
    console.error("Usage: scripts/ads/create.ts <experiment-slug> <run>");
    process.exit(2);
  }
  report(await createFromPlan(slug, run));
}

main().catch((err: unknown) => {
  for (const line of describeAdsError(err)) console.error(line);
  process.exit(1);
});
