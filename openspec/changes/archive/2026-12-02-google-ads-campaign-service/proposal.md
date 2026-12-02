## Human anchor

> "I think I want to focus on google ads purely out of ease right now. Meta and tiktok and insta can come later. but this is about consolidating ad accounts and building a shared campaign service for the hub"
>
> — Katy, 2026-11-30

## Outcomes

- **Who:** Katy, and any hub experiment that wants a paid search test: today Simple Seed Organizer, Etsy Listing Kit and Estate Sale Planner; tomorrow whatever comes next.
- **Job:** Turn an experiment's ad plan into a capped, paused Google Ads campaign in the one hub account, and read every experiment's spend and results in one place, without building each campaign by hand in the Ads UI.
- **Done when:**
  1. An ad plan is a checked-in file in the experiment's folder: keywords, ads, landing page, locations, language, total budget, number of days. One command turns it into a **paused** Search campaign in 671-160-6591 with:
     - the conventional name and UTM tags
     - a total budget for the run (Google's hard cap, not a daily budget)
     - Presence-only location targeting
     - AI Max off
     - the experiment's registered conversion action as its goal
  2. A second command starts a paused run: it sets the start date to today and the end date to today plus the planned days, then enables the campaign. Katy is the one who runs it.
  3. Both commands refuse, and name the rule, when any of these hold:
     - the plan has no total budget, no locations, or a run shorter than 3 or longer than 89 days
     - any keyword is broad match
     - the experiment has no conversion action in the registry
     - the landing URL already carries `utm_` tags or doesn't load
     - the account has keyword or match-type auto-apply turned on
  4. One readout lists every campaign in the account for a date range: its experiment, status, cost against its cap, clicks and conversions. Cost and clicks equal the Ads UI Campaigns view for the same dates, to the cent. The cap comes from the campaign's total budget; campaigns without one show "no cap".
  5. Etsy Listing Kit burst 2 is created through the service from a plan using the kit's current nine keywords, and left paused. `etsy-listing-kit-test1` and `SSO-validation-phase1` stay as they are and appear in the readout as legacy.
- **Not doing:**
  - Other channels: Meta, TikTok, Instagram, Pinterest and Etsy Ads.
  - Turning spend on automatically: nothing turns a campaign on except the start command, and Katy runs it.
  - Bid tuning or automatic budget changes.
  - Rewriting the kit's keywords to be less niche. That stays a separate item.
  - A hub dashboard page.
  - Best Day Ever, which stays paused.
  - Turning Seed Organizer Phase 2 or the estate-sale burst into campaigns. They get draft plans only.

## Why

Every experiment that has tried paid search hand-built its campaign in the Ads UI, and the gaps showed up later:
- `SSO-validation-phase1` lost three of its four keywords to auto-apply, gained 28 broad ones, and was set to target every country.
- As of 2026-11-30 the Ads UI shows its end date as "Not set", so nothing but a person stops its spend.
- Five ad plans written into experiment docs never got a decision to run or drop them (`docs/AD_CAMPAIGN_GOOGLE.md`, "Open ad plans across the hub").

The `google-ads-automation` anchor already named the cost: "I become the friction when we assume my own manual effort is part of that workflow."

The base is in place:
- **One account:** all nine campaigns ever created live in 671-160-6591, under the Beck Harris Design manager account.
- **Conversion actions:** the kit and Seed Organizer each have their own. Estate Sale Planner has none yet.
- **Tags:** on 2026-11-30 the kit's purchase tag was seen reaching Google, and Seed Organizer's sign-up tag was found in its live code. It has had no signup to send since October 31.
- **Code:** `lib/google-ads` (from `google-ads-automation`) has code for creating a paused campaign, pausing, enabling, changing a budget and reporting, and Basic API access is approved. Only a read-only campaign list has run against the live account; the create, pause, enable and budget calls have never run anywhere real.

What's missing is the layer that gives every experiment's campaign the same shape:
- a naming and tagging convention
- a spending cap that can't be left out
- locations that can't be left out
- the right goal
- one place to see what's running

Google Ads goes first because it's the only channel already wired end to end. Other channels can use the same plan format later.

## What changes

- **One ad account, written down.** 671-160-6591, under the Beck Harris Design manager account (963-853-9296), is the hub's only Google Ads account. The service reaches it through the manager account. Finishing `google-ads-automation`'s test walkthrough and live switch happens inside this change, not as a separate wait.
- **A conversion registry.** A checked-in map from experiment to its Google Ads conversion action. An experiment without one can't create campaigns until its action exists.
- **Ad plan files.** One plan per run, kept in the experiment's own folder. The create command checks the plan against the convention and makes the campaign paused, with:
  - the name `<experiment-slug>-<run>`
  - UTMs added as a campaign URL suffix (`utm_source=google`, `utm_medium=cpc`, `utm_campaign=<experiment-slug>-<run>`)
  - a total campaign budget, which Google caps at 90 days and never charges above
  - Presence-only location targeting and a language
  - exact and phrase match only
  - AI Max off
  - a campaign-level goal set to the experiment's registered conversion action
- **A start command.** It sets the run's dates when it starts rather than when the campaign is created, so a campaign that sits paused for a week doesn't lose that week of its run.
- **A readout across experiments.** One command lists every campaign in the account with its experiment, status, cost against cap, clicks and conversions for a date range, and marks legacy campaigns. A dated copy goes into the ads doc after each run.
- **`lib/google-ads` grows to fit.** Campaign creation gains the options it needs:
  - dates
  - a total budget
  - a URL suffix
  - locations with the Presence setting
  - a goal, set in a second call because Google only allows it as an update
  - an AI Max setting
  - a match-type rule that turns broad match away

  The campaign list also reports budget type and dates. Pause, enable and reporting stay as they are.
- **Account-level notes move out of the kit's doc.** `docs/AD_CAMPAIGN_GOOGLE.md` began as the kit's campaign log and now holds facts about the whole account. The account, convention, registry and open-plans list move to a hub-level ads doc. The kit's history stays where it is.

No Figma round: this change adds no screens. It is a service, plan files and a doc.

## Capabilities

### New Capabilities

- `ad-plan-campaigns`: an experiment's checked-in ad plan becomes a paused, total-budget-capped, convention-named Search campaign with Presence-only locations and its experiment's goal; a start command dates and enables it; plans and accounts that break the convention are refused with the rule they broke.
- `ad-campaign-readout`: every campaign in the account, attributed to its experiment by name or marked legacy, with status, cost against cap, clicks and conversions for a date range that match the Ads UI.

### Modified Capabilities

None. `google-ads-client` from `google-ads-automation` isn't archived yet. This change extends the module's options without changing what its existing verbs promise.

## Impact

- **Code:**
  - `lib/google-ads/campaigns.ts` gains creation options and a goal call, and the campaign list reports more fields.
  - A new plan, registry and readout layer sits on top, with two commands: create and start.
  - The kit's existing nine keywords are reused for burst 2.
- **Experiments:**
  - Etsy Listing Kit gets a burst 2 plan, created through the service and left paused.
  - Seed Organizer Phase 2 and the estate-sale burst get draft plans that aren't turned into campaigns.
  - Estate Sale Planner needs a conversion action before its plan could ever run.
- **Credentials:** the vault's `login customer id` moves from the test manager account to Beck Harris Design (963-853-9296) at the live switch. No new keys.
- **Docs:**
  - A new hub-level ads doc covers the account, convention, registry and open plans.
  - `docs/GOOGLE_ADS_SETUP.md` records the live switch.
  - `docs/AD_CAMPAIGN_GOOGLE.md` keeps the kit's history.
- **Money:** none in this change. Everything it creates is paused. Each run's spend starts only when Katy runs the start command for that campaign, and is capped by its total budget.
- **Risks to settle in design:**
  - Total budgets for Search are new (January 2026) and haven't been exercised through this library. If they're refused, the fallback is a daily budget plus an end date. That cap is approximate, because Google can spend up to 2× the daily budget on a given day, and it would be labeled that way.
  - Whether auto-apply set in the Ads UI shows up through the API is unverified.
- **Related change:** `google-ads-automation`'s remaining tasks are done inside this change: 4.1, the test walkthrough, and 4.3, the live switch. Its unchecked setup tasks (2.1–2.7) were finished in August and September. They get checked off with receipts, and then that change can be archived.

## Optional links

- Account and campaign history: `docs/AD_CAMPAIGN_GOOGLE.md`
- Module and setup: `openspec/changes/archive/2026-11-30-google-ads-automation/`, `docs/GOOGLE_ADS_SETUP.md`
- Existing ad plans:
  - `experiments/simple-seed-organizer/docs/ad-campaign-content.md`
  - `openspec/changes/estate-sale-planner/propose.md`
  - `docs/ETSY_ECOSYSTEM_REVIEW_2026-09.md` (item 5)
- Google Ads API references:
  - [campaign-level goals](https://developers.google.com/google-ads/api/docs/conversions/goals/campaign-goals)
  - [total budgets](https://developers.google.com/google-ads/api/docs/campaigns/budgets/overview)
