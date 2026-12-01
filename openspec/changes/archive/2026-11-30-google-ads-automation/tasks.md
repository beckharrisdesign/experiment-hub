# Tasks — google-ads-automation

## 1. User outcomes (from spec scenarios)

- [x] 1.1 Authenticated client from vault-resolved env — a session under `op run` gets a working Ads client with no secret read from any file *(live 2026-11-30: readouts and creates ran under `op run` against 671-160-6591, with no secret read from any file)*
- [x] 1.2 Missing credential names itself — an unset key fails fast with its registry name and a runbook pointer, not a Google stack trace *(2026-11-30: `scripts/ads/readout.ts` with `GOOGLE_ADS_DEVELOPER_TOKEN` unset printed the key name and `docs/GOOGLE_ADS_SETUP.md`; also unit-tested)*
- [x] 1.3 One call creates a complete paused campaign — budget, campaign, ad group, ads, and keywords exist in the account, status PAUSED, IDs returned *(live 2026-11-30: `createCampaign` made etsy-listing-kit-walkthrough (24574836624) and etsy-listing-kit-burst2 (24579769133) in one call each, both PAUSED in the Ads UI, with IDs returned)*
- [ ] 1.4 Pause and enable by ID — campaign status round-trips through the module and the returned state reflects it *(Not exercised live: no campaign has been paused or enabled through the module yet. Unit-tested. The first `start` of a google-ads-campaign-service run will exercise `enableCampaign`.)*
- [ ] 1.5 Change a daily budget — a dollar amount in, updated budget confirmed back *(Not exercised live: `setBudget` has never run against the account. Unit-tested.)*
- [x] 1.6 Metrics for a date range — per-campaign impressions, clicks, cost, and conversions for an explicit range *(live 2026-11-30: `getPerformance`, through the readout, equals the Ads UI all-time view for all nine campaigns, to the cent)*
- [x] 1.7 Refresh token minted locally into the vault — Katy runs the helper, clicks consent once, and the output lands as vault items with every key registered *(done 2026-09-01; the token in the vault has authenticated every live call since)*

## 2. One-time Google-side setup (Katy, in browser — start early, the review is the long pole)

- [x] 2.1 Create a free Google Ads Manager (MCC) account and link the existing Ads account under it *(done 2026-08-31: manager account Beck Harris Design 963-853-9296, 671-160-6591 linked (GOOGLE_ADS_SETUP.md, top); checked off by google-ads-campaign-service)*
- [x] 2.2 In the MCC API Center: copy the developer token (works against test accounts immediately) → vault *(done 2026-08-31: token in vault item "Google Ads API" (GOOGLE_ADS_SETUP.md §1.3); checked off by google-ads-campaign-service)*
- [x] 2.3 Submit the Basic access application from the API Center (short form; unblocks live-account use when approved) *(done: applied 2026-08-31, Basic access approved 2026-09-01 (GOOGLE_ADS_SETUP.md §1.4); checked off by google-ads-campaign-service)*
- [x] 2.4 Create a test manager + test client account for development while the review runs *(done 2026-09-01: test manager 568-932-8982, test client 454-669-2968 (GOOGLE_ADS_SETUP.md §1.5); checked off by google-ads-campaign-service)*
- [x] 2.5 In the Cloud console project: enable the Google Ads API and create a new OAuth client (do not reuse the pdf-metadata-viewer client) *(done 2026-09-01 (GOOGLE_ADS_SETUP.md §2); OAuth client moved to shared project bhd-experiment-hub 2026-11-25; checked off by google-ads-campaign-service)*
- [x] 2.6 Publish the OAuth consent screen to "In production" (prevents the 7-day refresh-token expiry) *(done 2026-09-01 (GOOGLE_ADS_SETUP.md §2.5); checked off by google-ads-campaign-service)*
- [x] 2.7 Run the consent helper script (task 3.5) and store its outputs as BHD Labs vault items *(done 2026-09-01: refresh token in the vault (GOOGLE_ADS_SETUP.md §3); a live listCampaigns call has used it since; checked off by google-ads-campaign-service)*

## 3. Implementation

- [x] 3.1 Add pinned `google-ads-api` dependency (pnpm)
- [x] 3.2 `lib/google-ads/client.ts` — env-only client factory with named-missing-key errors (1.1, 1.2)
- [x] 3.3 `lib/google-ads/campaigns.ts` — `createCampaign` (full chain, born PAUSED, dollars→micros), `listCampaigns`, `pauseCampaign`, `enableCampaign`, `setBudget` (1.3–1.5)
- [x] 3.4 `lib/google-ads/reporting.ts` — `getPerformance` over GAQL with typed rows (1.6)
- [x] 3.5 `scripts/google-ads-auth.ts` — local OAuth consent flow that prints the refresh token and its exact vault destination (1.7)
- [x] 3.6 Register all `GOOGLE_ADS_*` keys in `.env.example` with `op://` provenance; extend the `scripts/sync-secrets.sh` manifest
- [x] 3.7 `docs/GOOGLE_ADS_SETUP.md` runbook covering §2 end-to-end, written so credentials can be re-derived from documentation alone
- [x] 3.8 Unit tests with the API layer mocked (vitest); live-optional suite against the test account under the `vitest.live.config.ts` pattern (never CI)

## 4. QA

- [ ] 4.1 Manual walkthrough on the test account: create (verify PAUSED in the Ads UI) → enable → change budget → pull report — the full Outcomes loop *(Replaced: there is no test account (BHD Test Manager has none under it). google-ads-campaign-service ran a live walkthrough with nothing enabled, covering create and report but not enable or a budget change.)*
- [x] 4.2 Automated smoke: `pnpm vitest` unit suite green; live suite documented in the runbook with its run command
- [x] 4.3 Live-account cutover checklist: Basic access approved → set `GOOGLE_ADS_CUSTOMER_ID` in the vault → rerun walkthrough read-only verbs first *(done 2026-11-30 in google-ads-campaign-service: Basic access approved 2026-09-01, the vault `customer id` and `login customer id` set, and read-only readouts run first)*
