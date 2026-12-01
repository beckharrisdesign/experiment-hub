# Design — google-ads-campaign-service

## Context

The service is a layer over `lib/google-ads` (the `google-ads-automation` change). It reads an experiment's ad plan, checks it against the hub convention, and drives the module to build a paused campaign. It also starts runs and reports across the whole account.

There is one account: 671-160-6591, reached through the Beck Harris Design manager account (963-853-9296). No UI ships. The "flow" is three commands run from Katy's terminal, because the Google Ads keys are vault-only and resolve only there (`.env.example`, vault section).

Two reviews shaped the proposal. This document settles what they left open: how a total budget and a deferred start date fit together, where plans and the registry live, how a campaign name maps back to an experiment, and what happens when a multi-step create fails partway.

## Goals / Non-Goals

**Goals:**

- One plan shape for every experiment, checked before anything reaches Google.
- Spend capped by a total budget and started only by Katy, one campaign at a time.
- One readout covering everything in the account, with numbers that match the Ads UI.
- Every step provable on the test account before it touches 671-160-6591.

**Non-Goals:**

- Other ad channels. The plan format leaves room, but nothing is built for them.
- Editing a live campaign's keywords, ads or budget through plans. The service creates and starts; changes after that are new runs or manual.
- Any hub page or scheduled job. All three commands are run by hand.

## User flow / IA

No rendered surface. Three commands, each run by Katy in her own terminal, under `op run --env-file=.env.local -- pnpm tsx scripts/ads/<command>.ts …`. The agent prepares the plan, gives her the one command, and reads the result back with `read_terminal`.

1. **`create <slug> <run>`** reads `experiments/<slug>/ads/<run>.json`, validates it (no network), checks the landing page and the account's auto-apply (read-only), then creates the campaign paused and sets its goal. It prints the campaign ID, or the rules the plan broke.
2. **`start <slug> <run>`** finds the campaign by its conventional name. It checks the campaign is still paused and that its goal is set, then sets the start date to today and the end date to today plus the plan's days. It enables the campaign and prints the dates and the total budget.
3. **`readout <from> <to> [--save]`** lists every campaign in the account for the dates. With `--save` it also writes `docs/ads/readouts/<from>_<to>.md`.

Plan lifecycle: draft plan file (committed) → `create` (paused campaign, ID recorded back into the plan file) → `start` (enabled, dates set) → the campaign runs out at its end date or total budget → a `readout --save` goes into the ads doc.

## Visual design / Figma

| Item                | Value                                                                                                     |
| ------------------- | --------------------------------------------------------------------------------------------------------- |
| Primary file URL    | N/A — no UI. Commands, plan files, a registry and a doc; nothing renders. Behaviour is specified here and in the spec scenarios. |
| As-is frame(s)      | N/A — no UI                                                                                                |
| Proposed frame(s)   | N/A — no UI                                                                                                |
| Libraries / version | N/A — no UI                                                                                                |
| Code Connect        | N/A — no code surface                                                                                      |
| Breakpoints         | N/A — no UI                                                                                                |
| Status              | N/A — no UI                                                                                                |

## Decisions

- **Plans are JSON in the experiment's folder, validated with zod.** Each plan lives at `experiments/<slug>/ads/<run>.json`:
  - Fields: run, landing URL, total budget (USD), days, locations, language, keywords with match type, negatives, headlines, descriptions, and an optional CPC ceiling.
  - After `create`, the plan also records the campaign ID.
  - Why: zod is already a dependency, JSON needs no new parser, and a plan sitting next to the experiment's other docs is where Katy will look for it. Shape rules (RSA character limits, exact and phrase only, at most 90 days) are zod refinements, so the refusal text comes from one place.
- **The registry is a typed module: `lib/google-ads/registry.ts`.** It holds:
  - `experiments`: slug → conversion action ID and name. Seeded with:
    - `etsy-listing-kit`: `Etsy Listing Kit purchase`, 7917701953
    - `simple-seed-organizer`: `Sign-up`, 7659388987
  - `legacy`: the exact names of campaigns made before the convention, which are `etsy-listing-kit-test1`, `SSO-validation-phase1`, and the seven removed ones.

  Code rather than JSON, so a typo in a slug is a type error and the tests can import it. `estate-sale-planner` is deliberately absent: its plan is refused until it has a conversion action.
- **A campaign name maps to its experiment by the longest registered slug that prefixes it.** Slugs contain hyphens, so `<slug>-<run>` can't be split on a character. Rules, in order:
  - the readout matches the name against registry slugs, longest first
  - a name on the legacy list is "legacy"
  - anything else is "unattributed", which flags a campaign someone made by hand
- **The total budget is a `CUSTOM_PERIOD` campaign budget, and the dates are moved when the run starts.** Google requires an end date at creation for a total budget, and the run should be dated when it starts, not when it's created. So:
  - `create` sets a placeholder start date of tomorrow, with the end date `days` later.
  - `start` updates both dates to today and today plus `days`, and then enables the campaign.
  - Whether Google lets a paused total-budget campaign's dates move like this is the first thing the test-account walkthrough checks.
  - **Fallback**, if it doesn't: the budget becomes a daily budget of total ÷ days with the same end date, and the plan, the readout and the ads doc all label the cap "approximate (Google may spend up to 2× daily)".
  - Daily is never silently substituted. The fallback is a code switch made after the walkthrough, recorded in this file.
  - **Walkthrough result, 2026-11-30 (validate-only on 671-160-6591, nothing created):**
    - Total budgets are accepted for Search through `google-ads-api` 24.1.0, so the fallback isn't needed.
    - A run that ends at 23:59:59 on start + 2 days (3 calendar days, one second short of 72 hours) is refused at `end_date_time`, with an error code newer than the library.
    - Start + 3 days and longer (4, 7, 14 and 30 calendar days) all pass.
    - So plans require 3 to 89 `days`: 89 keeps the longest run inside Google's 90-day limit, and 90 itself is untested.
    - `check-dates`, run live the same day, moved a paused total-budget campaign's dates (Dec 1–4 to Nov 30–Dec 3), and it stayed paused with its total budget. So `start` dating a run at the moment it begins works as designed.
- **Create is a sequence with checkpoints, not one atomic call.**
  - The budget, campaign, ad group, ad, keywords, locations, language, Presence setting, URL suffix and AI Max setting go in one atomic mutate, as `createCampaign` does today, extended.
  - The goal is a second step: create a `CustomConversionGoal` for the experiment's action (or reuse one already named for it), then update the campaign's `ConversionGoalCampaignConfig`. Google only allows that config as an update.
  - If step two fails, the campaign stays paused without a goal. `create` prints the ID and the failure, and running it again finishes the goal step instead of making a duplicate.
  - `start` refuses a campaign whose goal isn't set.
  - **Found live 2026-11-30:** a custom goal is added *alongside* the account's standard goals (Purchases, Begin checkout, Sign-ups, Contacts, Page views), not in place of them. The goal step therefore also marks each of the campaign's standard goals not biddable, and "goal set" means the custom goal is on and no standard goal still counts.
  - **Also found live 2026-11-30:** Google allows one custom goal per list of conversion actions (`DUPLICATE_CONVERSION_ACTION_LIST`). So each experiment has one custom goal, named `<slug> goal`, which every run reuses. The goal step finds a goal by its conversion action, whatever it's called, and renames it to the convention.
- **Checks run before any write, cheapest first.** In order:
  1. Plan schema (offline).
  2. Registry lookup.
  3. Landing URL: no `utm_` parameters, and a GET returns 200.
  4. Account auto-apply: `recommendation_subscription` read for keyword, broad-match and match-type types.
  5. Name collision: no existing campaign has the name.

  All failures are collected and reported together, so one run shows every broken rule.
- **Account auto-apply is a refusal, not a fix.** If the API shows keyword auto-apply on, `create` stops and names it. Turning it off is Katy's call, in the UI or by hand. The service never changes account-level settings.
- **`lib/google-ads/campaigns.ts` grows by options, not new verbs.**
  - `CreateCampaignInput` gains:
    - `totalBudgetUsd` or `dailyBudgetUsd` (exactly one)
    - `startDate` and `endDate`
    - `finalUrlSuffix`
    - `locations` (geo target constant IDs) plus Presence
    - `languageId`
    - `aiMaxOff`
  - Broad match is rejected at the type level for plan-created campaigns.
  - New: `setCampaignGoal`, `setCampaignDates`.
  - `listCampaigns` adds budget period, total amount, dates and removed campaigns.
  - The existing callers and the `google-ads-client` scenarios keep working unchanged.
- **The readout uses one GAQL query over `campaign` with `segments.date` in the account's time zone.** It reads `metrics.cost_micros`, `metrics.clicks`, `metrics.conversions` (the "Conversions" column, not "All conv."), `campaign.status`, `campaign_budget.period`, `total_amount_micros` and the campaign dates. Cost is converted from micros once, at the edge. Matching the Ads UI to the cent is checked by hand against one range during the walkthrough, then becomes the live-optional test's assertion.
- **Test account first, then the live switch, inside this change.** `GOOGLE_ADS_CUSTOMER_ID` unset means the test client (454-669-2968, reached through test manager 568-932-8982).
  - The walkthrough runs `create` → `start` → `readout` → pause there.
  - The test client returned `CUSTOMER_NOT_ENABLED` once. Finishing its setup in the UI is the walkthrough's first step.
  - Then the vault's `customer id` becomes 671-160-6591 and `login customer id` becomes 963-853-9296. The live run is read-only first (`readout`), then burst 2's `create`, which leaves it paused.
  - **Changed 2026-11-30: the walkthrough runs on the live account, with nothing turned on.** The test client isn't where the setup doc says:
    - BHD Test Manager has no accounts under it at any status or level.
    - 454-669-2968 isn't in Katy's account picker.
    - No "Test account" banner shows.

    Rather than build a test account first, Katy chose the live account with nothing enabled:
    - `create` makes a throwaway paused campaign.
    - `check-dates` moves its dates without enabling it, which answers the total-budget question.
    - `readout` runs before and after.
    - The campaign is then removed.

    The account IDs are passed inline on the command (they aren't secrets) until the vault values change at 4.3. `start`'s enable step stays covered by unit tests until the first real run.
- **Location and language IDs live in the plan, not the code.** US 2840, Canada 2124, English 1000 are Google's constant IDs. A plan names them, and zod checks they're numbers. No lookup service.
- **Testing:**
  - Unit tests with the Ads customer mocked: plan validation and every refusal, the mutate payloads, name-to-experiment mapping, and readout formatting.
  - Live-optional tests against the test account under `vitest.live.config.ts`, never in CI.
  - The two specs' scenario titles map 1:1 to tasks §1.

## Risks / Trade-offs

- **Total budgets for Search are new (January 2026) and unproven through `google-ads-api` 24.1.0.** If creation, or moving the dates of a paused total-budget campaign, is refused, the fallback above makes the cap approximate. Mitigation: the test-account walkthrough settles it before any live call, and the result is written here.
- **Auto-apply set in the UI may not appear in `recommendation_subscription`.** If the walkthrough shows a mismatch, the check is downgraded to a printed reminder to confirm in the UI. It must not pass silently.
- **The goal step can fail after the campaign exists.** This is accepted: the campaign is paused, `create` is safe to re-run, and `start` won't enable it without a goal.
- **Commands run only from Katy's terminal.** Every live step needs her to paste one command, which is slower than an agent running it. It's also the point: money-moving steps stay hers, and the vault stays closed to agent shells.
- **Name-based attribution can be broken by a manual rename.** The readout shows such a campaign as "unattributed" rather than guessing, so the mistake is visible.
- **Plans and the account can drift.** A campaign edited in the UI after `create` no longer matches its plan file. The service doesn't reconcile. The readout reports what Google holds, and the plan stays the record of intent.
