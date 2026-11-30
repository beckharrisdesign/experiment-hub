/**
 * Start a paused run: date it from today and enable it. This is the only
 * command that turns spend on, and Katy runs it:
 *
 *   op run --env-file=.env.local -- pnpm tsx scripts/ads/start.ts <campaign-name>
 */
import { startRun } from "../../lib/google-ads/service";
import { report } from "./report";
import { describeAdsError } from "../../lib/google-ads/errors";

async function main(): Promise<void> {
  const [campaign] = process.argv.slice(2);
  if (!campaign) {
    console.error("Usage: scripts/ads/start.ts <campaign-name>  (e.g. etsy-listing-kit-burst2)");
    process.exit(2);
  }
  report(await startRun(campaign));
}

main().catch((err: unknown) => {
  for (const line of describeAdsError(err)) console.error(line);
  process.exit(1);
});
