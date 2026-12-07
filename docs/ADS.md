# Google Ads for the hub

One account, one convention, three commands. Every hub experiment that runs Google Ads goes through
this. Other channels (Meta, TikTok, Instagram, Pinterest) come later and aren't covered here.

Organic search and site analytics have their own readout: [ORGANIC_READOUT.md](ORGANIC_READOUT.md).

Specs: [ad-plan-campaigns](../openspec/specs/ad-plan-campaigns/spec.md) and [ad-campaign-readout](../openspec/specs/ad-campaign-readout/spec.md). The change that built it is archived: [`2026-12-02-google-ads-campaign-service`](../openspec/changes/archive/2026-12-02-google-ads-campaign-service/).
Setup and credentials: [GOOGLE_ADS_SETUP.md](GOOGLE_ADS_SETUP.md). The kit's own campaign history:
[AD_CAMPAIGN_GOOGLE.md](AD_CAMPAIGN_GOOGLE.md).

## The account

- **671-160-6591** is the hub's only Google Ads account. Every campaign ever created is in it.
- It sits under the **Beck Harris Design** manager account (963-853-9296), which the API logs in
  through.
- The commands run against 671-160-6591 through the vault (`customer id`, `login customer id`),
  switched 2026-11-30. `op run` prints the account ID as `<concealed by 1Password>` because it's a
  vault value; saved readouts carry the real ID.
- There is no working test account: BHD Test Manager (568-932-8982) has no accounts under it. The
  walkthrough ran on the live account with nothing turned on.

## The convention

Every campaign the service creates:

- is named `<experiment-slug>-<run>`, e.g. `etsy-listing-kit-burst2`
- tags its landing page with `utm_source=google&utm_medium=cpc&utm_campaign=<experiment-slug>-<run>`
- has a **total budget** for the run (Google's hard cap), over 3 to 89 days
- targets its locations **Presence-only** (people in, or regularly in, them), in one language
- uses exact and phrase match only
- has AI Max off
- counts only its experiment's own conversion action as its goal, through one custom goal per
  experiment named `<slug> goal` that every run shares (Google allows one per conversion action)
- is created **paused**; only `start` turns it on, and Katy runs it

The service refuses, before writing anything, a plan with no total budget, no locations, fewer than 3 or
more than 89 days, a broad keyword, an unregistered experiment, a landing page that's already UTM-tagged or
doesn't load, or a name already in use. It also refuses while the account has keyword auto-apply
on; it never changes account settings itself.

## The registry

Which conversion action belongs to which experiment lives in Notion, not in code. Each experiment has
a row in the **BHD Labs Database** (its `repo` field is the slug). It also has a **BHD Labs Assets**
row with **Hub use** = *Ads conversion action*, related to the experiment through **Product**:

- **Resource identifier**: the conversion action's ID, digits only
- **Text**: its name as Google Ads shows it

An Assets row with **Hub use** = *Ads campaign* (ID in Resource identifier, name in Text) links a
campaign made before plan files on the experiment's Links card.

`create`, `start` and `readout` read Notion once per run, before calling Google. An experiment with no
Ads conversion action row can't create campaigns: add the action in Google Ads first, then add its
Assets row. `scripts/ads/conversion-actions.ts` lists the account's actions with their IDs;
`scripts/ads/create-conversion-action.ts "<name>"` makes a website action (or finds it by name) and prints
its ID and the `send_to` the page fires. If Notion doesn't answer, the commands stop before any Google call.
`scripts/registry/snapshot.ts` saves what the tests read (`tests/fixtures/registry-snapshot.json`).

[`lib/google-ads/registry.ts`](../lib/google-ads/registry.ts) keeps the two rules about names:
`LEGACY_CAMPAIGNS`, the campaigns made before the convention, and `RUN_ID`.

## Plans

One JSON file per run at `experiments/<slug>/ads/<run>.json`. Fields: `landingUrl`,
`totalBudgetUsd`, `days`, `locations` (geo target IDs: US 2840, Canada 2124), `languageId`
(English 1000), `keywords` (`text`, `matchType` EXACT or PHRASE), `negativeKeywords`, `headlines`
(3–15, ≤30 chars), `descriptions` (2–4, ≤90 chars), optional `maxCpcUsd`. `draft: true` keeps a
plan from becoming a campaign. `create` writes `campaignId` back once the campaign exists.

## The commands

All three run from Katy's terminal, because the Google Ads keys resolve only there:

```bash
op run --env-file=.env.local -- pnpm tsx scripts/ads/create.ts <experiment-slug> <run>
```

```bash
op run --env-file=.env.local -- pnpm tsx scripts/ads/start.ts <campaign-name>
```

```bash
op run --env-file=.env.local -- pnpm tsx scripts/ads/readout.ts <from YYYY-MM-DD> <to YYYY-MM-DD> --save
```

- **create** checks the plan, landing page, auto-apply and name; creates the campaign paused with
  placeholder dates starting tomorrow; then sets its goal. If the goal step fails, the campaign
  stays paused and running create again finishes it.
- **start** refuses anything without a plan (legacy campaigns included), anything not paused, and
  anything without its own goal. Otherwise it sets the run to today through today plus `days`, in
  the account's time zone, and enables it. This is the only command that turns spend on.
- **readout** lists every campaign in the account, removed ones included, with its experiment
  (or legacy, or unattributed), status, cost, cap, clicks and Google's "Conversions" column.
  `--save` writes `docs/ads/readouts/<from>_<to>.md`.
- **Checked against the Ads UI, 2026-11-30:** `readout 2018-01-01 2026-11-30` equals the Ads UI
  Campaigns view set to "All time", to the cent and click for click, for all nine campaigns. The UI
  labels "All time" as starting Jun 1, 2022 but its totals include earlier spend (three 2022
  campaigns), so start an all-time readout well before 2022.

## Tests

- Unit: `tests/google-ads-service.test.ts` and `tests/google-ads.test.ts`, with Google mocked.
- Live-optional, test account only, never CI: `pnpm test:live`.

## Runs

| Campaign | Experiment | Started | Ends | Cap | Result |
| --- | --- | --- | --- | --- | --- |
| `etsy-listing-kit-burst2` (24579769133) | etsy-listing-kit | 2026-12-01 | Paused 2026-12-03 (planned end 2026-12-04) | $15.00 total | $5.77, 1 click, 0 conversions (readout Dec 1–3). Paused early: one click cost $5.77 against a $3 product, with no max bid in the plan. Final readout to follow. |

## Open ad plans, reviewed 2026-11-30

Ad plans written in experiment docs that never got a run-or-drop decision. All nine campaigns ever
created live in 671-160-6591 (under the Beck Harris Design MCC); none belong to the experiments
below except where noted.

| Experiment | The plan | Where it stopped |
| --- | --- | --- |
| Simple Seed Organizer | Three phases: Google Search, then Meta ($50–100), then Meta + Pinterest ([ad-campaign-content.md](../experiments/simple-seed-organizer/docs/ad-campaign-content.md)) | Phase 1 (`SSO-validation-phase1`) ran in June: 40 clicks, 2 signups. The plan's own rule reads that as "continue and add Meta Phase 2"; [learnings.md](../experiments/simple-seed-organizer/docs/learnings.md) said fix the landing page first. No record of either since. Paused since 2026-06-24. Draft Google Search plan: `experiments/simple-seed-organizer/ads/phase2.json`. |
| Best Day Ever | Reddit, Meta and TikTok; five variants; $300–600 ([ad-campaign-content.md](../experiments/best-day-ever/docs/ad-campaign-content.md)) | Whether it ran is unresolved (two conflicting accounts). Experiment paused. |
| Etsy Listing Kit | Burst 2: rewrite `etsy-listing-kit-test1` keywords de-niched, then a second burst. [LAUNCH_PLAN.md](LAUNCH_PLAN.md) also offered Meta. | Open as item 5 in [ETSY_ECOSYSTEM_REVIEW_2026-09.md](ETSY_ECOSYSTEM_REVIEW_2026-09.md); keywords not rewritten. Tracking verified 2026-11-30 ([AD_CAMPAIGN_GOOGLE.md](AD_CAMPAIGN_GOOGLE.md)). Draft plan: `experiments/etsy-listing-kit/ads/burst2.json`. |
| Estate Sale Planner | Optional $15 Google Search burst (3 days × $5) on queries like "what to keep when cleaning out parents house" ([propose.md](../openspec/changes/estate-sale-planner/propose.md)) | Never created; left as Katy's call. Draft plan: `experiments/estate-sale-planner/ads/burst1.json`, refused until the planner has a conversion action. |
| Landing Zone | "Targeted ads on coordination pain" plus Reddit, as a demand test ([business-case.md](../experiments/landing-zone/docs/business-case.md)); now a $10 Google Search burst on the free PDF to calendar page ([landing-zone-pdf-to-calendar](../openspec/changes/archive/2026-12-04-landing-zone-pdf-to-calendar/proposal.md)) | Not run yet. Plan: `experiments/landing-zone/ads/burst1.json`. Conversion action "Landing Zone waitlist join" (id 7930107495) made 2026-12-04 with `scripts/ads/create-conversion-action.ts`; the waitlist fires it. Status lives on the Notion row. |

**Running outside this account, not tracked in the hub.** Watermark & Hue (the Etsy shop) had a live
Pinterest ad on beginner botanical and shop-wide Etsy Ads (~$1.50 a month, 12% of visits) at the
2026-10-15 readout in
[tag-positioning-experiment.md](../experiments/etsy-notion-sync/docs/tag-positioning-experiment.md).
That readout's next steps, per-listing Pinterest pins and pins for the holiday listings, have no
recorded outcome.

**Not ad plans:** image-dithering's CPC figures are keyword research for an organic plan; Seed
Finder, Photo Memories and The Illuminator mention organic community and social posting only.
