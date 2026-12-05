## Human anchor

> I want to not have to manually set a blocking tag for my own browser, not have to use incognito sessions, and be able to use my own usage when needed to test connectivity. I also want a structured approach to all of these things so that I am instrumented from day 1 even if its just the slug.

— Katy, 2026-12-05, after reading the [instrumentation page](https://claude.ai/artifact/9yJRbm3Xz1JQop7BiwUhJE)

## Outcomes

- **Who:** Katy, as the person who builds every experiment, tests it with her own clicks, and is the only reader of its numbers.
- **Job:** Read an experiment's numbers knowing they are strangers, and still watch her own test visit arrive when she needs to prove the wiring works.
- **Done when:**
  1. After she signs in to the hub's admin once in a browser, that browser is marked as hers. No localStorage flag and no incognito window.
  2. Her visits are still recorded, labelled as internal. Readouts and the instrumentation page leave them out by default. A connectivity check shows only hers, live, without waiting a day for reports.
  3. Localhost and preview deploys never write to the production Analytics property.
  4. Her own test purchases and sign-ups never reach Google Ads as conversions.
  5. A new experiment that exists only as a row in Notion still gets page views tagged with its slug, with no code written for it. In Analytics, every event can be filtered by experiment.
  6. Each experiment shows which rung of the ladder it has reached: slug, funnel, success event, paid. The instrumentation page flags gaps between what Notion says and what is wired in code.
- **Not doing:**
  - Cookie banners or consent mode.
  - Server-side tagging.
  - Moving Dither or MVDS off Vercel Analytics.
  - Retrofitting experiments that live in other repos. They adopt the contract the next time they are touched, and the instrumentation page shows them at level 0 until then.

## Why

The instrumentation page read on 5 Dec found the same problem in three places. The numbers can't be trusted, so every readout ends in "probably Katy":

- **Opting out blocks too little.** The localStorage opt-out stops the funnel events but not page views, scrolls or clicks, which come from the root tag. All 8 paid ELK orders were Katy's own, and they counted in Google Ads.
- **Opting out also blocks too much.** With it on, she can't test her own funnel, so testing means an incognito window. Turning the flag off and forgetting to turn it back on means her clicks count as strangers'.
- **Dev traffic lands in production.** 19% of the main property's events in the last 60 days came from localhost or a `*.vercel.app` preview.
- **The experiment can't be told apart.** Every hub event carries `experiment_slug`, but Analytics was never told it is a field. ELK and Dropzone both send `upload_started`, and nothing can separate them.
- **Instrumentation is opt-in per experiment.** The hub's list of experiment routes is hardcoded, with two entries. Estate Sale Planner sends 23 kinds of event but isn't on it. 13 experiments have nothing.

The fix is one rule, applied everywhere: **label, don't block.** Every event says whose it is and which experiment it belongs to. Deciding what to count is the readout's job, not the browser's. The one exception is Google Ads, which can't un-count a conversion. Her conversions are the only thing that is held back.

## What changes

**1. Every event carries a traffic type.** There are three values:

- `visitor`, the default.
- `internal`, for Katy's marked browsers.
- `dev`, for localhost and previews.

The shared tracker adds it, so no experiment has to remember. Analytics keeps internal events and labels them through its built-in internal-traffic filter, left in its testing state so nothing is dropped. Readouts (the organic and ad readouts and the instrumentation page) filter on it.

**2. Katy's browsers mark themselves.** Signing in to `/admin` sets a long-lived first-party cookie on `.beckharrisdesign.com`. The server sets it, so Safari doesn't cut it to a week. That one cookie covers the labs site, the portfolio and every `*.beckharrisdesign.com` experiment.

Simple Seed Organizer marks Katy's own account when she signs in.

Two URL switches cover the edge cases: `?as=visitor` for the session when she needs to walk a funnel as a stranger, Ads conversion included, and `?as=me` on a device where she won't sign in.

**3. Her test visits show up live.** Internal events also carry Analytics' debug flag, so they appear in DebugView within seconds. That is the connectivity check, so she no longer waits a day for reports.

**4. Dev traffic goes to a dev property.** The production measurement ID is used only on production hosts. Previews and localhost send to a separate Labs (dev) property, so instrumentation can still be tested before merge.

**5. Ads conversions skip internal traffic.** The tracker sends the Ads `conversion` event only for `visitor` traffic. GA4 still records the matching event, labelled internal.

**6. The slug comes from Notion, not a list in code.** The hub's experiment routes come from the registry: a new `Hub route` value on the Assets row, alongside the GA4, Search Console and Ads rows that already exist. An experiment gets tagged page views from the day its row and route exist. `experiment_slug` and `traffic_type` are registered as custom fields, so every report can filter by them.

**7. The instrumentation ladder.** Each rung needs the one below it:

| Level | Name | What it means | Where it lives |
| --- | --- | --- | --- |
| 0 | Slug | Page views tagged with the experiment | Notion row + route; free |
| 1 | Funnel | The experiment's own events, in one typed file, sent through the shared tracker | `lib/<slug>/analytics.ts` |
| 2 | Success | One event named as the experiment's conversion and marked as a key event in Analytics | A new `Success event` value in Notion |
| 3 | Paid | A Google Ads conversion action tied to that event, primary for the campaign | The existing `Ads conversion action` row |

The level is worked out from what is wired, never typed in, so it can't go stale. The instrumentation page becomes a readout of the ladder. Campaign launch already refuses an experiment with no Ads conversion row. It will also refuse one with no success event.

**8. Analytics accounts shaped like Tag Manager.** This step is manual. The Admin API is off, and moving a property between accounts is done in Analytics itself. The tasks will list each click:

- **BHD Labs account.** It holds:
  - Labs: the existing property 506820302, moved in, keeping its history.
  - Labs (dev).
  - Simple Seed Organizer, moved in.
- **Beck Harris Design account.** A new property for the portfolio alone, so job-application traffic stops mixing with experiments.
- **Left alone:** Peace Love and Compost and Atlas, which are other people's sites.
- **Deleted:** SwiftSketchAI and Two places at once, both empty. Analytics keeps deleted ones recoverable for 35 days.
- **Ads clean-up:** SwiftSketchAI's `form_start` is switched off. The four 2022 Smart campaign actions were meant to be too, but Google Ads refuses that change through the API, so they stay primary for now (task 2.11). They don't affect the Dropzone burst, which counts only its own goal. The Dropzone waitlist action is checked, and fixed if needed, so it counts as the burst's goal.

**9. The opt-out flag goes.** `analytics_optout` is removed from the hub, ELK and Seed Organizer, and from the Estate Sale Planner README. While it exists, it is a second way to be invisible.

## Capabilities

### New Capabilities

- `traffic-classification`: how a visit is classed (visitor, internal or dev), where the class comes from, and what each class may send (Analytics always, Ads conversions only for visitors, production property only from production hosts).
- `experiment-instrumentation`: the shared tracker contract, the slug floor from the registry, the four-level ladder, and the guard that a campaign needs level 2.

### Modified Capabilities

- `ad-plan-campaigns`: its list of refused plans gains "an experiment with no success event". The scenario is in `experiment-instrumentation` and merges into this spec at archive.
- `site-analytics-readout`: still in the open `organic-readout` change, which isn't archived before 10 Dec. It picks up the visitor-only filter once that change has archived, not before.

## Impact

- **Code:**
  - `lib/analytics/ga.ts`: the tracker, surface resolution from the registry, and removal of the opt-out.
  - `app/layout.tsx`: measurement ID by host, traffic type in config.
  - `app/admin/(protected)/layout.tsx`: sets the cookie.
  - `lib/etsy-listing-kit/analytics.ts`, `lib/landing-zone/*`, `lib/estate-sale-planner/analytics.ts`: move onto the tracker.
  - Seed Organizer's `lib/analytics.ts` and `layout.tsx`.
  - `lib/registry/load.ts`: the two new Hub use values.
  - `lib/google-ads/registry.ts`: the level 2 guard.
- **Notion:**
  - Two new `Hub use` options: `Hub route` and `Success event`.
  - Assets rows for the experiments that already have routes. Each one is confirmed with you before it is inserted.
- **Google Analytics and Ads:** the manual steps in §8, plus registering two custom fields and setting the internal-traffic filter to testing.
- **No UI** except a line on `/admin` saying the browser is marked. That is a small text change, so it needs no Figma round. If you'd rather argue the flow on a board first, it would be a FigJam file titled `instrument-from-day-one`.
- **Risk:** for about a day after launch, readouts mix old unlabelled events with new labelled ones. The first clean comparison window starts on the deploy date, which the readouts will note.

## Optional links

- Instrumentation page (5 Dec read): https://claude.ai/artifact/9yJRbm3Xz1JQop7BiwUhJE
- Related specs: [`google-ads-client`](../../specs/google-ads-client/spec.md), [`ad-campaign-readout`](../../specs/ad-campaign-readout/spec.md), [`landing-zone-waitlist`](../../specs/landing-zone-waitlist/spec.md)
