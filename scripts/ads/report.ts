import type { Outcome } from "../../lib/google-ads/service";

/** Print a command's outcome and exit non-zero when it was refused or failed. */
export function report(outcome: Outcome): void {
  for (const line of outcome.lines ?? []) console.log(line);
  if (!outcome.ok) {
    console.error("\nStopped:");
    for (const problem of outcome.problems) console.error(`- ${problem}`);
    process.exit(1);
  }
}
