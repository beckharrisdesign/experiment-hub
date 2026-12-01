/**
 * Every campaign in the Google Ads account for a date range. Read-only:
 *
 *   op run --env-file=.env.local -- pnpm tsx scripts/ads/readout.ts <from> <to> [--save]
 *
 * Dates are YYYY-MM-DD in the account's time zone. --save also writes
 * docs/ads/readouts/<from>_<to>.md for the ads doc.
 */
import { buildReadout, formatReadout, saveReadout, todayIn } from "../../lib/google-ads/service";
import { getAccountTimeZone } from "../../lib/google-ads/campaigns";
import { resolveCustomerId } from "../../lib/google-ads/client";
import { describeAdsError } from "../../lib/google-ads/errors";

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const save = args.includes("--save");
  const [from, to] = args.filter((a) => a !== "--save");
  if (!from || !to) {
    console.error("Usage: scripts/ads/readout.ts <from YYYY-MM-DD> <to YYYY-MM-DD> [--save]");
    process.exit(2);
  }
  const rows = await buildReadout(from, to);
  const markdown = formatReadout(rows, from, to, todayIn(await getAccountTimeZone()), resolveCustomerId());
  console.log(markdown);
  if (save) console.log(`Saved ${await saveReadout(markdown, from, to)}`);
}

main().catch((err: unknown) => {
  for (const line of describeAdsError(err)) console.error(line);
  process.exit(1);
});
