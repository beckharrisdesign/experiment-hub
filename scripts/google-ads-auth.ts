/**
 * One-time OAuth consent flow for the Google Ads module
 * (openspec/specs/google-ads-client, docs/GOOGLE_ADS_SETUP.md §OAuth).
 *
 * Run under op run so the client id/secret resolve from the vault:
 *
 *   op run --env-file=.env.local -- pnpm tsx scripts/google-ads-auth.ts
 *
 * The loopback flow lives in lib/google-oauth-loopback.ts, shared with
 * scripts/google-readout-auth.ts.
 */
import { requireEnv, runLoopbackConsent } from "../lib/google-oauth-loopback";

const hint = "Run under op run (see docs/GOOGLE_ADS_SETUP.md) so it resolves from the vault.";

runLoopbackConsent({
  clientId: requireEnv("GOOGLE_ADS_CLIENT_ID", hint),
  clientSecret: requireEnv("GOOGLE_ADS_CLIENT_SECRET", hint),
  scopes: ["https://www.googleapis.com/auth/adwords"],
  vaultItem: "Google Ads API",
  vaultField: "refresh token",
  envVar: "GOOGLE_ADS_REFRESH_TOKEN",
});
