# Tasks — google-ads-campaign-service

Every live step below runs in Katy's terminal under `op run --env-file=.env.local -- pnpm tsx scripts/ads/<command>.ts …`. Agents prepare the command and read the result back. Nothing in this list turns spend on. Only Katy's `start` does, per campaign, and none is planned here.

## 1. User outcomes (from spec scenarios)

- [x] 1.1 Plan creates a paused campaign with the hub convention — Katy runs `create` on a plan and finds a paused campaign named `<slug>-<run>` with the UTM suffix, a total budget, Presence-only locations, its language, exact and phrase keywords, and AI Max off *(live 2026-11-30: walkthrough (24574836624) and burst 2 (24579769133) checked in the Ads UI. Paused, conventional name, UTM suffix, campaign total budget, United States with Presence, exact/phrase only, AI Max off. The language criterion was accepted; the Ads UI shows no language row.)*
- [x] 1.2 Campaign goal is the experiment's own conversion action — the new campaign counts only the experiment's registered conversion action, with no account-default goals *(live: burst 2 shows "Campaign-specific: etsy-listing-kit goal" and nothing else, after the standard-goal and one-goal-per-action fixes)*
- [x] 1.3 Plan missing a cap, locations or registered goal is refused — a plan with no total budget, no locations, fewer than 3 or more than 89 days, a broad keyword or an unregistered experiment is stopped before anything reaches Google, with every broken rule named *(unit tests for each rule; live, Google itself refused a 2-day total budget, now a plan rule (3–89 days))*
- [x] 1.4 Landing page that is already tagged or doesn't load is refused — a landing URL carrying `utm_` tags, or one that doesn't return 200, stops `create` and says which *(unit tests for both refusals; live, the 200 check passed on every create)*
- [x] 1.5 Account with keyword auto-apply on is refused — `create` stops and names the auto-apply types that are on *(unit tests for the refusal; live, the check ran on every create and found auto-apply off)*
- [x] 1.6 Start command dates and enables a paused run — Katy runs `start` and the campaign is enabled from today for the plan's days, with the dates and total budget printed *(Live 2026-12-01: Katy ran `start` on etsy-listing-kit-burst2 (24579769133). It printed 'Runs 2026-12-01 to 2026-12-04 (America/Chicago), spending at most $15.00', and the Ads UI shows Eligible (Learning), Dec 1 – Dec 4, $15.00 per campaign. First live run of `enableCampaign`.)*
- [x] 1.7 Start command refuses a campaign it didn't create — `start` on a legacy campaign changes nothing and says it has no plan *(ran the real `start` and `check-dates` on legacy names; both refuse before any Google call)*
- [x] 1.8 Readout lists every campaign with its experiment or legacy — every campaign in the account appears once, as its experiment, legacy or unattributed, with status, cost, clicks and conversions *(live readouts list all ten campaigns: nine legacy, the walkthrough attributed to the kit)*
- [x] 1.9 Readout shows cost against cap — capped campaigns show cost against total budget, and others show "no cap" *(live: the walkthrough shows its $5.00 cap, legacy campaigns show "no cap")*
- [x] 1.10 Cost and clicks match the Ads UI to the cent — for one date range, every row equals the Ads UI Campaigns view *(live: the all-time readout equals the Ads UI for all nine campaigns (task 4.2))*
- [x] 1.11 Readout writes a dated copy for the ads doc — `--save` writes a dated markdown table ready for the ads doc *(live: `docs/ads/readouts/2026-11-01_2026-11-30.md`)*

## 2. Setup and close-out (no prototype shell — this change adds no app)

- [x] 2.1 ~~Finish the test client account's setup in the Ads UI (454-669-2968 under test manager 568-932-8982) so it stops returning `CUSTOMER_NOT_ENABLED` (Katy, in browser)~~ *Replaced 2026-11-30. BHD Test Manager has no accounts under it at any status or level, 454-669-2968 isn't in the account picker, and no "Test account" banner shows. Katy chose to run the walkthrough on the live account with nothing turned on (4.1).*
- [x] 2.2 Check off `google-ads-automation` tasks 2.1–2.7 with receipts from `docs/GOOGLE_ADS_SETUP.md` (done Aug–Sep 2026; the checkboxes were never updated)

## 3. Implementation

- [x] 3.1 `lib/google-ads/registry.ts` — experiments map (`etsy-listing-kit` → 7917701953, `simple-seed-organizer` → 7659388987), the legacy campaign names, and longest-prefix name → experiment matching; unit tests first (1.8)
- [x] 3.2 Plan schema (zod) with every convention rule as a refinement, plus a `draft` flag that `create` refuses, so draft plans can't become campaigns by accident; unit tests for each refusal first (1.3)
- [x] 3.3 Extend `lib/google-ads/campaigns.ts`:
  - `createCampaign` options: total or daily budget (exactly one), start and end dates, URL suffix, locations with Presence, language, AI Max off, broad match rejected
  - new `setCampaignGoal` and `setCampaignDates`
  - `listCampaigns` adds budget period, total amount, dates and removed campaigns
  - payload tests with the customer mocked; existing `google-ads-client` tests stay green (1.1, 1.2)
  - *Note: broad match is refused by the plan schema, the only path to a convention campaign; `createCampaign` itself keeps accepting it for its existing callers.*
- [x] 3.4 Pre-write checks, all collected and reported together (1.4, 1.5):
  - landing URL has no `utm_` parameters and returns 200
  - `recommendation_subscription` shows keyword, broad-match and match-type auto-apply off
  - no campaign already has the name
- [x] 3.5 `scripts/ads/create.ts` — checks, then the atomic create, then the goal step. Re-running after a failed goal step finishes it instead of duplicating. Records the campaign ID back into the plan file (1.1, 1.2)
- [x] 3.6 `scripts/ads/start.ts` — finds the campaign by name, refuses one with no plan, no goal or not paused, moves the dates to today plus days, enables it, and prints dates and cap (1.6, 1.7)
- [x] 3.7 `scripts/ads/readout.ts` — one GAQL query for a date range in the account's time zone, attribution via the registry, cost against cap, and `--save` to `docs/ads/readouts/<from>_<to>.md` (1.8–1.11)
- [x] 3.8 Plans:
  - `experiments/etsy-listing-kit/ads/burst2.json` copies `etsy-listing-kit-test1`'s nine live keywords, with `embroidery mockup` changed from broad to phrase as the convention requires. It keeps the current ads and the campaign's current locations, which are read from the account when the plan is written.
    *Done 2026-11-30, read from the Ads UI:*
    - *the nine live keywords, where 'embroidery mockup' and 'embroidery effect generator' were broad and are now phrase*
    - *United States only*
    - *the live ad text, which drops 'Etsy' (the docs' version still has it)*

    *`draft` is off.*
  - Draft plans (`draft: true`): `experiments/simple-seed-organizer/ads/phase2.json` is a Google Search rerun, since its Meta phase waits for another channel. `experiments/estate-sale-planner/ads/burst1.json` is refused until the planner has a conversion action.
- [x] 3.9 `docs/ADS.md` — the account, the convention, the registry, the three commands, and the "Open ad plans" list moved from `docs/AD_CAMPAIGN_GOOGLE.md`, which keeps the kit's history and points to the new doc

## 4. QA

- [x] 4.1 Manual walkthrough on the live account, with nothing turned on:
  - `readout` first (read-only)
  - `create` on the throwaway plan `experiments/etsy-listing-kit/ads/walkthrough.json`, then confirm it's paused and check every setting in the Ads UI
  - `check-dates` moves the run's dates while it stays paused
  - `readout` again
  - remove the throwaway campaign in the Ads UI

  Record in `design.md` whether a paused total-budget campaign's dates could be moved. If not, switch to the labelled daily-plus-end-date fallback before going on. `start`'s enable step stays unit-tested only until a real run.

  *Done 2026-11-30.*
  - `readout` ran live.
  - `create` was refused at first: a 2-day total budget is under Google's 3-day minimum (now a plan rule).
  - `create` then made campaign 24574836624. The Ads UI showed it paused, with a $5.00 campaign total, Search only, US with Presence, AI Max and broad match off, and the UTM suffix.
  - Its goal first kept the five account-wide goals next to the custom one. Fixed: the standard goals are now marked not biddable, and re-running `create` finished only that step.
  - `check-dates` moved the dates to Nov 30 to Dec 3 while the campaign stayed paused with a total budget.
  - `readout` attributed the campaign to the kit with its $5.00 cap. Saved to `docs/ads/readouts/2026-11-01_2026-11-30.md`.
  - The campaign was then removed in the Ads UI with Katy's OK. Its custom goal "etsy-listing-kit-walkthrough goal" stays in the account.
- [x] 4.2 Readout against the Ads UI for one date range on the live account: cost to the cent and clicks exact, with the comparison noted in `docs/ADS.md` (1.10)
  *Done 2026-11-30: `readout 2018-01-01 2026-11-30` matched the Ads UI's all-time Campaigns view for all nine campaigns, to the cent and click for click. A first try from 2022-06-01 showed $0 for three 2022 campaigns. The UI labels "All time" as starting Jun 1, 2022 but includes older spend, so compare all-time totals with an earlier start date.*
- [x] 4.3 Live switch: the vault `customer id` becomes 671-160-6591 and `login customer id` becomes 963-853-9296 (Katy). Run `readout` live first (read-only, and both legacy campaigns appear as legacy), then `create` burst 2 and confirm it is paused in the Ads UI. Do not start it.
  *Vault switch done 2026-11-30: a readout with no IDs on the command line listed the live account's campaigns. Burst 2 still to create.*
  *Burst 2 created 2026-11-30 (campaign 24579769133), left paused. Its first goal step hit Google's one-custom-goal-per-action rule and was fixed. Checked in the Ads UI: $15.00 campaign total, US with Presence, nine keywords (two converted from broad to phrase), only "etsy-listing-kit goal" counting.*
- [x] 4.4 Automated smoke: `pnpm vitest` unit suite green; the existing live-optional suite under `vitest.live.config.ts` is read-only, documented in `docs/ADS.md`, never in CI
- [x] 4.5 Close out `google-ads-automation`: its tasks 4.1 and 4.3 are satisfied by 4.1 and 4.3 here, so check them off with receipts and archive that change *(Done 2026-11-30. Archived as `openspec/changes/archive/2026-11-30-google-ads-automation`, with 22/25 tasks checked off with receipts. `google-ads-client` was promoted to `openspec/specs/`, its stale test-account and "shared budget" wording corrected first. Left open there: pause, enable and setBudget have never run live.)*
