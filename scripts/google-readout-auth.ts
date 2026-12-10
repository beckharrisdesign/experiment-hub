/**
 * One-time OAuth consent for the organic readout's read-only Google token
 * (openspec/changes/archive/2026-12-10-organic-readout, design Decisions 2–3; docs/ORGANIC_READOUT.md).
 *
 *   op run --no-masking --env-file=.env.local -- pnpm tsx scripts/google-readout-auth.ts
 *
 * Same desktop client as Google Ads, its own token, so re-consenting here never
 * touches the Ads token. Two scopes are read-only; analytics.edit lets
 * provision-property.ts create experiments' own GA4 properties
 * (property-per-experiment, design D6).
 *
 * --no-masking is required: without it op run replaces the client ID in the
 * printed consent URL, and the minted token, with "<concealed by 1Password>",
 * and Google answers "Error 401: invalid_client" (seen 2026-12-01).
 */
import { requireEnv, runLoopbackConsent } from "../lib/google-oauth-loopback";
import { READOUT_ENV } from "../lib/organic/google";

const hint = (key: keyof typeof READOUT_ENV) =>
  `Add ${key}="${READOUT_ENV[key]}" to .env.local and run under op run.`;

runLoopbackConsent({
  clientId: requireEnv("GOOGLE_READOUT_CLIENT_ID", hint("GOOGLE_READOUT_CLIENT_ID")),
  clientSecret: requireEnv("GOOGLE_READOUT_CLIENT_SECRET", hint("GOOGLE_READOUT_CLIENT_SECRET")),
  scopes: [
    "https://www.googleapis.com/auth/webmasters.readonly",
    "https://www.googleapis.com/auth/analytics.readonly",
    // property-per-experiment (design D6): scripts/instrumentation/provision-property.ts
    // creates each experiment's own property through the Admin API.
    "https://www.googleapis.com/auth/analytics.edit",
  ],
  vaultItem: "Google Readout API",
  vaultField: "refresh token",
  envVar: "GOOGLE_READOUT_REFRESH_TOKEN",
  notes: [
    'Google will say "Google hasn\'t verified this app". That\'s expected for BHD Labs:',
    "choose Advanced, then continue. Two permissions are read-only; the third lets",
    "scripts/instrumentation/provision-property.ts create GA4 properties.\n",
  ],
});
