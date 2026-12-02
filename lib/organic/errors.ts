/**
 * One line per failure, naming the fix (design Decision 10). Each source
 * fails on its own, so the line starts with which source it was.
 */
import { GoogleApiError, MissingEnvError } from "./google";

const API_NAMES: Record<string, string> = {
  "searchconsole.googleapis.com": "Google Search Console API",
  "analyticsdata.googleapis.com": "Google Analytics Data API",
};

const AUTH_COMMAND = "op run --no-masking --env-file=.env.local -- pnpm tsx scripts/google-readout-auth.ts";

export function describeSourceError(
  err: unknown,
  context: { source: string; property?: string },
): string {
  const { source, property } = context;
  if (err instanceof MissingEnvError) return `${source}: ${err.message}`;
  if (err instanceof GoogleApiError) {
    if (err.reason === "invalid_grant" || err.status === 401) {
      return `${source}: the readout's Google token was revoked or has expired. Run \`${AUTH_COMMAND}\` again.`;
    }
    if (err.reason === "SERVICE_DISABLED" || err.reason === "accessNotConfigured") {
      const api = (err.service && API_NAMES[err.service]) ?? err.service ?? "the API";
      return `${source}: turn on the ${api} in Cloud project bhd-experiment-hub.`;
    }
    if (err.status === 403) {
      return `${source}: the Google account behind the readout can't read ${property ?? "this property"}. Share it with that account, or fix its Resource identifier in the BHD Labs Assets row.`;
    }
    return `${source}: Google answered ${err.status} ${err.reason}: ${err.message}`;
  }
  return `${source}: ${err instanceof Error ? err.message : String(err)}`;
}
