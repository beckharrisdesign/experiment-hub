# Tasks — instrument-from-day-one

Code tasks are test-first: the failing test lands with the task, then the code that passes it. §2 is Katy's steps in Google and Notion. Nothing in Notion is created without her OK on the exact list, re-queried just before writing. Scripts that need keys run from Katy's terminal (`op run --env-file=.env.local -- pnpm tsx …`).

## 1. User outcomes (from spec scenarios)

**traffic-classification**

- [x] 1.1 **Signing in to admin marks the browser.** Katy signs in at `/admin`. The browser keeps a year-plus cookie on `.beckharrisdesign.com`, and the admin header says this browser is marked as hers.
  - 2026-12-05: signed in at labs.beckharrisdesign.com/admin in Katy's Chrome. The header reads "This browser is marked as yours"; `bhd_traffic=internal` on `beckharrisdesign.com`, expiring 2028-01-09.
- [x] 1.2 **A marked browser's visit arrives labelled and live.** Katy opens an experiment in a marked browser. Its page views and funnel events reach the production property labelled `internal`, and show in DebugView within a minute.
  - 2026-12-05: Dropzone page view, `upload_started` and `events_extracted` reached `G-120M120GDY` labelled `internal` (`tt=internal`, `experiment_slug: landing-zone`). DebugView stayed empty: Analytics ignores `debug_mode` given to `set`. An event carrying `debug_mode` itself showed at once, with `traffic_type` and `experiment_slug` as parameters. Fix: send it with each event (PR 740). Tick after that deploys and a visit shows in DebugView.
  - 2026-12-05 18:10 Chicago, after PR 740 deployed (9187b8cd): a marked browser's Dropzone page view went out with `debug_mode: true` and showed in DebugView within 30 seconds.
  - 2026-12-06 11:24 Chicago: a funnel event too. A marked browser's Dropzone file refusal sent `upload_rejected` (`limit: type`) to `G-120M120GDY` with `debug_mode: true`, `tt=internal` and `experiment_slug: landing-zone`. DebugView listed it at 11:24:31, a second after it was sent.
- [x] 1.3 **Seed Organizer marks Katy's own account.** Katy signs in to Seed Organizer with her account, and the rest of the visit is labelled `internal`.
  - 2026-12-05: signed in to simpleseedorganizer.app as Katy. The page's `set` went from `visitor` to `internal` on sign-in, and the hits after it carry `tt=internal` and her user id.
  - Found on the way: the same hits also go to the Labs property `G-120M120GDY`, not only Seed Organizer's `G-YL355ESTTX`. The app loads the tag by its Ads id, and that Google tag lists the Labs property as a destination. Not fixed here.
- [x] 1.4 **Katy can walk a funnel as a stranger.** Katy opens an experiment with `?as=visitor`. That tab counts as a visitor, Ads conversion included, until it closes or she opens `?as=me`.
  - 2026-12-05: `/pdf-to-calendar?as=visitor` set `traffic_type: visitor` with no `debug_mode`, and its upload hits carried `tt=visitor`; `?as=me` set `internal` again. A visitor waitlist join was not sent, since it would be a real Ads conversion; the send itself is unit-tested (`sendAdsConversion`).
- [x] 1.5 **The opt-out flag is gone.** A browser that still has `analytics_optout` set is labelled like any other, and no file in the repo reads the flag.
  - 2026-12-05: with `analytics_optout=true` in localStorage, labs.beckharrisdesign.com/estate-sale-planner still sent its page view to `G-120M120GDY` labelled `visitor`. The repo check is `tests/ci/no-analytics-optout.test.ts`, green in CI.
- [x] 1.6 **A preview deploy sends to the dev property.** A page on a Vercel preview or on localhost sends to Labs (dev), labelled `dev`, and nothing reaches production.
  - 2026-12-05: preview `experiment-7kmvan23h…vercel.app/experiments/landing-zone` loaded only `G-4P9SE74BPG`, set `traffic_type: dev`, and every hit went to that ID; no Ads config. Localhost follows the same `measurementIdFor()` branch (unit-tested), not loaded by hand.
- [x] 1.7 **Production deploys send to production.** A page from the production deploy sends to the production property, at any domain that deploy serves.
  - 2026-12-05: labs.beckharrisdesign.com, etsy-listing-kit.vercel.app and experiment-hub-eight.vercel.app (the project's three production domains) all load `G-120M120GDY`, and Labs page views reached it.
- [x] 1.8 **Katy's test purchase is not an Ads conversion.** Katy completes an ELK checkout or joins the Dropzone waitlist in a marked browser. Analytics records it as `internal`, and Ads receives no conversion.
  - 2026-12-05 17:49 Chicago: joined the Dropzone waitlist as `katy+qa-instrument@beckharrisdesign.com` in the marked browser. Analytics got `waitlist_join` labelled `internal`; the page sent no `conversion` event. "Landing Zone waitlist join" (7930107495) is a manual-event action, so only that send counts it. Left: check Ads on 2026-12-06 shows no conversion.
  - 2026-12-06 11:01 Chicago: the collector's Ads read (account 6711606591, lifetime counts, no date filter) shows "Landing Zone waitlist join" (7930107495) at 0 conversions, about 17 hours after the test join.
- [ ] 1.9 **A stranger's purchase is an Ads conversion.** An unmarked visitor completes the same checkout, and Ads receives the conversion with the experiment's label.
- [x] 1.10 **Readouts leave internal and dev out.** The instrumentation page counts visitors only, says so beside the date range, and has a switch that shows internal traffic alone.
  - 2026-12-05: the Instrumentation across experiments page reads "Counting visitors: your own marked browsers, previews and localhost are left out" under the 60-day window, and its Visitors / Internal only switch swaps every count column.

**experiment-instrumentation**

- [x] 1.11 **A new route in Notion is tagged with no code.** Katy adds a `Hub route` row for `/new-thing`. Within five minutes, page views there carry `experiment_slug: new-thing`.
  - 2026-12-05: a `Hub route` row for `/font-preview` (linked to Best Day Ever) was in the surface map within five minutes, and a fresh tab's page view there carried `experiment_slug: best-day-ever`. The row is in Notion's Trash.
- [x] 1.12 **Two experiments' events can be told apart.** An Analytics report filtered by `experiment_slug` shows ELK's and Dropzone's `upload_started` counts separately.
  - 2026-12-06 11:32 Chicago: GA4 Data API report on Labs (506820302), event `upload_started`, by `experiment_slug`, `traffic_type` and host, Oct 8 to Dec 6. `etsy-listing-kit` 2 (visitor, etsy-listing-kit.vercel.app) and `landing-zone` 2 (1 internal and 1 visitor, labs.beckharrisdesign.com), all on Dec 5, the day labelling deployed. The other 26 are `(not set)`: earlier days, previews and localhost.
- [x] 1.13 **Estate Sale Planner is on the list.** Page views and `esp_` events on Estate Sale Planner's route carry `experiment_slug: estate-sale-planner`.
  - 2026-12-05, first check: page views carried it, but three `esp_` hits didn't. `esp_start` fires when the app mounts, before the tag exists on a hard load, so it was dropped. `esp_capture_open` (TabBar and Capture, via `data-analytics-event`) went out through the generic click handler with no `experiment_slug`, and wasn't in `EVENTS`. PhotoGrid click-tracked `esp_frames_confirmed`, which the store also sends, so each confirm was counted twice, once with no slug.
  - 2026-12-05, after #738: a hard load of labs.beckharrisdesign.com/estate-sale-planner sent `esp_start` with the slug, after `set` and both `config` calls, and the camera button sent `esp_capture_open` with `experiment_slug: estate-sale-planner`. PhotoGrid no longer sends its copy.
- [x] 1.14 **The page shows each experiment's level.** Every Notion experiment shows a level from 0 to 3 on the instrumentation page, and one with nothing shows 0 with "no route".
  - 2026-12-05: the collector's 19:39 read lists all 26 Notion experiments with a level; Best Day Ever and 18 others show `0 Slug` with "no route: add a Hub route row, or send experiment_slug from its own app".
- [x] 1.15 **A mismatch between Notion and the code is flagged.** A success event that the code doesn't define, or that Analytics doesn't list as a key event, drops the experiment a level and names what's missing.
  - 2026-12-05: the same read held Landing Zone at level 1 with "Analytics doesn't list `waitlist_join` as a key event on property 506820302", and flagged Simple Seed Organizer's `sign_up` as missing from the code and from key events.
- [x] 1.16 **An ad plan without a success event is refused.** The ad plan command for an experiment with no `Success event` row exits before writing to Ads, and says it needs one.
  - 2026-12-05: covered by `tests/google-ads-service.test.ts` (refusal before any Ads call). A live run against Estate Sale Planner needs Katy's terminal: `op run --env-file=.env.local -- pnpm tsx scripts/ads/create.ts estate-sale-planner burst1`.
  - 2026-12-05, live: Katy ran it on current main. It stopped before any Ads call: "estate-sale-planner needs a success event before it can run ads", and named the missing Ads conversion action row too. (A run on a checkout older than #729 failed earlier, on the registry's Hub use values, not on this check.)

## 2. Katy's setup in Google and Notion

Each step is one action. Do them in order. Steps 2.1–2.6 can happen before any code merges, because moving properties keeps their IDs.

- [x] 2.1 In [Google Analytics admin](https://analytics.google.com/analytics/web/#/a272993766p506820302/admin), create an account named **BHD Labs**.
  - 2026-12-05: account 418711947. Google Analytics terms accepted with Katy's OK in chat; the optional GDPR data processing terms were left unticked. All four data-sharing options are off (the most private choice). Moved properties take on these settings.
- [x] 2.2 Move property **Beck Harris Design (506820302)** into BHD Labs, then rename it **Labs**. The property keeps its history and the hub's measurement ID.
  - 2026-12-05: moved with its permissions kept, and renamed. Still `G-120M120GDY`.
- [x] 2.3 In BHD Labs, create a property **Labs (dev)** with one web stream. Record its measurement ID for task 3.6.
  - 2026-12-05: property 567482636, stream "Hub previews and localhost" (`https://vercel.app`, Analytics refuses `localhost`), measurement ID `G-4P9SE74BPG`. Chicago time, like Labs. Both custom dimensions registered. Not vaulted: a measurement ID ships in every page's HTML, so it is plaintext config like `SUPABASE_URL` (task 3.6).
- [x] 2.4 Move **Simple Seed Organizer (383008267)** into BHD Labs.
  - 2026-12-05: moved with its permissions kept.
- [x] 2.5 In the **Beck Harris Design** account, create a property **Portfolio** with one web stream for `beckharrisdesign.com`. Record its measurement ID for task 3.6.
  - 2026-12-05: property 567528857, stream `https://beckharrisdesign.com`, measurement ID `G-W45PM741QQ`, Chicago time. Plaintext config, as in 2.3.
- [x] 2.6 Delete property **SwiftSketchAI (408528688)** and account **Two places at once (177297099)**. Both can be recovered for 35 days.
  - 2026-12-05: both in the Trash Can. The account had no properties and Katy as its only user.
- [x] 2.7 On **Labs**: Admin → Data settings → Data filters, and set the **Internal traffic** filter to *Testing*.
  - 2026-12-05: already in Testing, matching `traffic_type` exactly `internal`. No change.
- [x] 2.8 On **Labs**: Admin → Custom definitions, then create the event-scoped dimensions `experiment_slug` and `traffic_type`. If `traffic_type` is refused as a reserved name, create `traffic_class` instead and tell the session (design D5).
  - 2026-12-05: "Experiment slug" and "Traffic type" created. `traffic_type` was accepted, so D5's `traffic_class` fallback is not needed.
- [x] 2.9 On **Simple Seed Organizer**: repeat 2.7 and 2.8.
  - 2026-12-05: filter already in Testing; both dimensions created.
- [x] 2.10 In [Google Cloud](https://console.cloud.google.com/apis/library/analyticsadmin.googleapis.com?project=228581324607), enable the **Google Analytics Admin API** for project 228581324607.
  - 2026-12-05: enabled on `bhd-experiment-hub`.
- [x] 2.11 In [Google Ads conversions](https://ads.google.com/aw/conversions?ocid=671-160-6591), switch off the four 2022 Smart campaign actions and **SwiftSketchAI (web) form_start**.
  - 2026-12-05: SwiftSketchAI `form_start` set to secondary through the API. The four Smart campaign actions refuse changes through the API ("immutable field") and in the Ads UI (locked). Three were already excluded from account-level goals. The fourth, "Smart campaign ad clicks to call", counted through the Contacts goal, which no campaign uses; Contacts is no longer an account-default goal, so it counts nowhere.
- [x] 2.12 Open **Landing Zone waitlist join** and confirm it is the goal on campaign `landing-zone-burst1`. Report what the campaign's Goals panel shows.
  - 2026-12-05: burst 1 uses a campaign-level custom goal, "landing-zone goal", holding one action: 7930107495 (Landing Zone waitlist join). Enabled. No spend in the last 7 days.
- [x] 2.13 In Notion → BHD Labs Assets, add the options **Hub route** and **Success event** to the **Hub use** select.
  - 2026-12-05: both added; the ten existing options kept.
- [x] 2.14 Approve the exact list of new Assets rows (one `Hub route` per existing hub route, one `Success event` each for ELK, Dropzone and Seed Organizer). The session re-queries, shows the list, and writes it on your OK.
  - 2026-12-05: 10 rows written on Katy's OK. Hub route: `/etsy-listing-kit`, `/pdf-to-calendar`, `/estate-sale-planner`, `/exec-function-assessment`, `/generative-sandbox`, `/pdf-metadata-viewer`, `/svg-to-stitch`. Success event: ELK `purchase`, Landing Zone `waitlist_join`, Seed Organizer `sign_up`. Left out: `/keyword-explorer` and `/font-preview` (no Notion experiment), Figma Grabber (no hub route).
  - **Broke the deployed registry for about an hour (fixed 2026-12-05).** The live parser refused a Hub use it didn't know, so `loadRegistry()` threw: the admin Links card was hidden and the ad and organic readout scripts failed. Visitors were unaffected. Fixed by PR #729 (merged and deployed 2026-12-05), which landed 3.8 early. Lesson: a new select value lands in code before any row uses it.

## 3. Implementation

**Classification and tag (traffic-classification)**

- [x] 3.1 `lib/analytics/traffic.ts`: a pure `classifyTraffic()` that checks dev, then `?as=`, then the cookie, then falls back to visitor (D3). Also a pure `measurementIdFor(vercelEnv)` (D4). Unit tests cover every branch, including a leftover `analytics_optout` being ignored.
- [x] 3.2 Move the `gtag('config', …)` calls from `app/layout.tsx` into `AnalyticsTracker`. Before them, run `gtag('set', { traffic_type, debug_mode })`. (Changed 2026-12-05, PR 740: `set` carries `traffic_type` only, and `debug_mode` goes with each event, since Analytics ignores it in `set`.) Choose the property with `measurementIdFor`, and load no tag when it returns nothing.
- [x] 3.3 `app/api/admin/login/route.ts` sets `bhd_traffic=internal` (D1). The admin header shows "This browser is marked as yours" when the cookie is present. Route test: the cookie's attributes on a good login, and none on a bad one.
- [x] 3.4 `sendAdsConversion(sendTo, params)` in `lib/analytics/ga.ts` sends only for `visitor` (D7). Tests: internal and dev send nothing, visitor sends once.
- [x] 3.5 Remove `isOptedOut` and every read of `analytics_optout`, and update the Estate Sale Planner README. A test greps the repo for the flag.
- [x] 3.6 Add `NEXT_PUBLIC_GA_DEV_MEASUREMENT_ID` (`G-4P9SE74BPG`) and `NEXT_PUBLIC_GA_PORTFOLIO_MEASUREMENT_ID` (`G-W45PM741QQ`) to `.env.example` as plaintext config, to `scripts/sync-secrets.sh`, and to the preview env block in `deploy-hub.yml`. Katy runs `./scripts/sync-secrets.sh --apply`.
  - Done differently: both are public IDs, so no secret sync. `.env.example` lists them, and the Build step in `deploy-hub.yml` sets `NEXT_PUBLIC_VERCEL_ENV` from the deploy target and `NEXT_PUBLIC_GA_DEV_MEASUREMENT_ID` for every deploy. The Portfolio ID waits for 3.7.
- [x] 3.7 Point the portfolio's pages at the Portfolio property once 2.5 exists, and drop its stream from Labs.
  - 2026-12-05: Super's Google Analytics ID for beckharrisdesign.com changed from `G-HYPTGX2BV0` (the "BHD Portfolio" stream in Labs) to `G-W45PM741QQ`. The live page configures only the new ID and sent a hit. Left: delete the "BHD Portfolio" stream from Labs (Katy; a stream can't be restored).
  - 2026-12-05 18:15 Chicago: "BHD Portfolio" (12224595714, `G-HYPTGX2BV0`) deleted from Labs on Katy's OK. Its past data stays in the property. Labs now has one stream, "BHD Labs" (`G-120M120GDY`).

**Surfaces and contract (experiment-instrumentation)**

- [x] 3.8 `lib/registry/model.ts`: add `Hub route` and `Success event` to `HUB_USES`, with what each must hold and an at-most-one rule for `Success event`. Parser tests cover both.
  - Done early in PR #729 (merged 2026-12-05): a Hub route is a path with no `.` or `..` segment, and a Success event follows GA4's naming rules (a leading letter, then letters, digits or underscores, 40 at most). The tests use inline rows, not the saved snapshot.
- [x] 3.9 `GET /api/analytics/surfaces` (D8): returns the route map from `loadRegistry()` with the cache headers, serves its last good copy when Notion fails, and adds `/experiments/<slug>` with `surface_type: hub`. Route tests cover a fresh read, a Notion failure with a cached copy, and a failure with none.
- [x] 3.10 The tracker fetches the map once per tab, holds the first page view for up to 1.5 s, and resolves surfaces from it. `EXPERIMENT_SURFACES` is deleted. Test: a route that exists only in the map is tagged.
- [x] 3.11 `createExperimentTracker(SLUG, EVENTS)` (D9). Migrate ELK, Dropzone and Estate Sale Planner onto it, with their conversions going through `sendAdsConversion`. Each one's existing event tests still pass.
- [x] 3.12 Replace ELK's imported "checkout started" action. Create a webpage action in Ads (Katy, or the Ads client with her OK), fire it through `sendAdsConversion`, add its Assets row, then switch the imported action off (D7).
  - 2026-12-05: webpage action "Etsy Listing Kit checkout started (web)" (7931492591) created in Ads: Begin checkout, secondary, one per click. `trackCheckoutConversion()` sends it through `sendAdsConversion`, and the code no longer sends `FormSubmit` (PR 734). Assets row added with Hub use empty, since the hub reads one Ads conversion action per experiment and the kit's is the purchase. PR 734 deployed 2026-12-05 (0ab91cdd); the live kit bundle carries the new `send_to`, and the imported action 7917759574 is removed in Ads.
- [x] 3.13 `lib/google-ads/registry.ts`: `successEventFor(slug)`. The ad plan command refuses a plan without one (D12). Add a fixture to the plan-refusal tests. The rest of level 2 (the event in `EVENTS`, marked as a key event) is reported by the collector (3.15), not checked here.

- [x] 3.17 Server events choose their property by deploy too (D4). The Measurement Protocol helpers (`trackPurchaseServer`, `trackServerEvent`) send to the production property only when the runtime `VERCEL_ENV` is `production`, and to Labs (dev) otherwise, or not at all without a dev API secret. Tests cover a production and a preview send.

- [x] 3.18 Label ELK's server events. The browser's class rides with checkout (both the upload and the evaluation paths), is stored on the order (a nullable `traffic_type` column on `elk_orders`), and `trackPurchaseServer` and `trackServerEvent` send it. Orders from before the column count as unlabelled. Tests: a visitor's and an internal order each send their class. (Raised by Copilot on PR #731; it needs a hub migration, so it is its own step.)
  - Migration `038_elk_orders_traffic_type.sql` (nullable, checked to the three classes) is in the repo, not yet applied to the hub project; until it is, orders are stored unlabelled rather than refused.

**Seed Organizer**

- [x] 3.14 Copy `classifyTraffic` and `sendAdsConversion` into the Seed Organizer app, and move `trackAdsSignUp()`'s Ads `conversion` onto that gate. Set the cookie on sign-in for ids in `NEXT_PUBLIC_INTERNAL_USER_IDS`, stop sending to the Labs property, and remove its opt-out (D11). Tests: an internal or dev sign-up sends no Ads conversion, a visitor's sends one. App tests pass.
  - The live app already sent only to its own property (`G-YL355ESTTX`, from its Vercel env), so there was no Labs send to stop. The tag moved into `components/AnalyticsTag.tsx`; production is `NEXT_PUBLIC_VERCEL_ENV`, with the custom domain as a backstop. Katy adds `NEXT_PUBLIC_INTERNAL_USER_IDS` in Vercel, and the change reaches the live app only on her next manual deploy.

**Instrumentation page**

- [x] 3.15 Move the collector to `scripts/instrumentation/`. It filters GA reads by traffic type, keeps a visitor-only count and an internal-only count, computes levels (D10) with the Admin API's key events (falling back when it's off), and writes the four data files.
  - Done differently: Seed Organizer has no `EVENTS` export, so it tops out below level 1 and its `sign_up` Success event is flagged; the experiments file swaps the old hand-typed columns (`ga`, `custom_events`, `real_conversions`, `coverage`) for the level, its gap, the mismatches and the four traffic counts. Run: `pnpm instrumentation:collect [outdir]`.
- [x] 3.16 Republish the instrumentation page from the new collector's files: a Level column, visitor-only counts by default, an "internal only" switch, and the deploy date marked as the start of clean data. Done 2026-12-05 from the collector run at 627b8fb1: the gaps list is now drawn from the data (mismatches, unclaimed Ads actions, unlabelled properties), and the stale accounts proposal is gone.

## 4. QA

- [x] 4.1 **Manual walkthrough, production.** After the deploy, in Katy's normal browser:
  1. Sign in at `/admin` and see the header line.
  2. Open Dropzone and upload a PDF. See `upload_started` in DebugView with `traffic_type: internal` and `experiment_slug: landing-zone`.
  3. Join the waitlist. See no new conversion in Ads the next day.
  4. Open Dropzone with `?as=visitor` and repeat. See it labelled `visitor`.
  5. Load a preview deploy. Confirm nothing arrives in the production property (it goes to Labs (dev)).
  - 2026-12-05: steps 1, 2, 4 and 5 done (see 1.1, 1.2, 1.4, 1.6); step 2's DebugView check waits on PR 740. Step 3 waits for 2026-12-06 (see 1.8).
  - 2026-12-06: step 2's DebugView check passed after PR 740 (see 1.2); step 3 passed (see 1.8).
- [x] 4.2 **Notion route.** Add a `Hub route` row for an existing unmapped page, wait five minutes, load it, and see its slug in DebugView. Then delete the row.
  - 2026-12-05: done as 1.11; the slug was read from the page's own hits, since DebugView shows nothing until PR 740 deploys. Row deleted.
  - 2026-12-06: redone with DebugView. 11:42 Chicago, a `Hub route` row for `/font-preview` linked to Best Day Ever (the page has no row of its own). It was in the surface map at 11:48. A fresh tab in Katy's marked browser loaded the page at 11:48:11, and DebugView showed that `page_view` with `experiment_slug: best-day-ever` and `page_location` labs.beckharrisdesign.com/font-preview. The row is in Notion's Trash.
- [x] 4.3 **Readout check.** Run the collector, then confirm the visitor-only 60-day count for one experiment matches a GA4 exploration filtered to `traffic_type = visitor` for the same dates.
  - 2026-12-05 17:58: collector run. Every labelled count is 0 (visitor, internal and dev) for all experiments, unlabelled ones aren't: Analytics hasn't processed today's labelled hits yet. Recheck on 2026-12-06 against an exploration.
  - 2026-12-06 11:01 Chicago: collector rerun at 1ce9daf1 (window 2026-10-08 to 2026-12-06). A GA4 free-form exploration on Labs (506820302), rows `experiment_slug`, columns `traffic_type`, Event count, Oct 8 to Dec 6, matches: Etsy Listing Kit 29 visitor (collector 29); Landing Zone 3 visitor and 8 internal (collector 3 and 8); Best Day Ever 1 internal (collector 1); property totals 81 visitor and 22 internal (the collector's Labs hosts sum to the same). Estate Sale Planner is 8 in the exploration and 9 in the collector: the collector also claims ESP events by event name, so one `esp_` hit with no slug counts there and not in a slug-filtered exploration.
  - Same day: the BHD Labs stream page still says "No data received in past 48 hours", but the property is receiving data. Realtime showed a fresh labs.beckharrisdesign.com page view within a minute, and the collector read labelled 2026-12-05 events. The banner is wrong; nothing to fix in the tag.
- [x] 4.4 **Automated.** `pnpm test` passes, including the new traffic, surface, login-cookie, conversion-gate, registry and plan-refusal tests and the repo grep for `analytics_optout`.
  - 2026-12-05: CI on main at 0ab91cdd ran `pnpm test`: 261 test files passed, 1 skipped ([run](https://github.com/beckharrisdesign/experiment-hub/actions/runs/47565893598)). The `analytics_optout` grep is `tests/ci/no-analytics-optout.test.ts`.
