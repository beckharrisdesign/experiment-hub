# Tasks — property-per-experiment

Code tasks are test-first: the failing test goes in with the task, then the code that makes it pass. §2 lists Katy's steps in Notion and Google. Scripts that need keys run from Katy's terminal (`op run --env-file=.env.local -- pnpm tsx …`). Package managers follow each app: pnpm for the hub and Dither, npm for the Best Day Ever landing. The rollout order is design D7: the code merges before any property exists.

## 1. User outcomes (from spec scenarios)

**experiment-analytics-property**

- [ ] 1.1 **Estate Sale Planner gets its own property.** Katy runs the provisioning command for `estate-sale-planner`. Three things result:
  - "Estate Sale Planner" appears in the BHD Labs account's property picker;
  - the property has a web stream for labs.beckharrisdesign.com and both custom dimensions;
  - its Notion Assets gain a row with the property ID and measurement ID.
- [ ] 1.2 **A second property for the same experiment is refused.** When Katy runs the command again, it names the existing property and creates nothing.
- [ ] 1.3 **A new experiment gets its property when it is first instrumented.** The experiment-creator skill runs the provisioning command at an experiment's first instrumentation, and no one picks a name, filter or ID by hand.
- [ ] 1.4 **An Estate Sale Planner page view lands in both properties.** A production visit to Estate Sale Planner shows up in its own property and in Labs, each with `experiment_slug: estate-sale-planner`.
- [ ] 1.5 **Moving between experiments in one tab doesn't carry a property along.** A visitor goes from Estate Sale Planner to Etsy Listing Kit without reloading. Etsy Listing Kit's page view and events reach its own property and Labs, and none of them reaches Estate Sale Planner's.
- [ ] 1.6 **Best Day Ever and Dither send to both.** A Best Day Ever waitlist join, or a Dither PNG download, reaches that experiment's own property and Labs.
- [ ] 1.7 **Previews and localhost stay out of the new properties.** A hub preview or localhost sends to Labs (dev) only.
- [ ] 1.8 **Labs keeps what it has today.** After the change ships, Labs still has every experiment's events with `experiment_slug`. Etsy Listing Kit's key events, Ads conversions and Measurement Protocol purchases are unchanged.

**experiment-instrumentation**

- [ ] 1.9 **Estate Sale Planner's card opens its own property.** Analytics on the Estate Sale Planner card opens that property's home page, with no filter to build.
- [ ] 1.10 **A newly provisioned experiment gets its link with no page edit.** After an experiment's property is provisioned and the collector runs, its card shows the Analytics link, and nobody edited the dashboard page to add it.
- [ ] 1.11 **Simple Seed Organizer and Peace Love & Compost keep their properties.** Their Analytics links still open 383008267 and 388472804.

## 2. Katy's steps

- [x] 2.1 OK the Notion schema change: add `GA4 mirror property` to the BHD Labs Assets **Hub use** select (design D1). Claude adds the option only after this OK.
  - Done 2026-12-07 on Katy's OK: option added (orange, like `GA4 property`); the 12 existing options kept their IDs. No rows written.
- [ ] 2.2 After 3.10 merges, re-run `scripts/google-readout-auth.ts` from your terminal with the wider scope. Then replace the vaulted refresh token with the new one (design D6).
- [ ] 2.3 After the hub code is live (D7 step 1) and 2.2 is done, run `provision-property.ts` once each for:
  - `etsy-listing-kit`
  - `landing-zone`
  - `estate-sale-planner`
  - `best-day-ever`
  - `image-dithering`

  Each run creates the property and writes its Notion row; running it is your OK for that row.
- [x] 2.4 ~~After 3.7 and 3.8 merge, deploy Best Day Ever and Dither to production by hand, following each site's `DEPLOY.md`.~~ **Dropped 2026-12-07:** both sites moved onto the hub and deploy with it ([bde-dither-on-hub](../bde-dither-on-hub/)).

## 3. Implementation

**Registry** (`lib/registry/`)

- [x] 3.1 Add `GA4 mirror property` to `HUB_USES`. It reads `identifier` (the numeric property ID) and `text` (the `G-` measurement ID). Validation refuses either if malformed, and refuses a second live mirror row for the same experiment. Tests in the registry suite.

**Hub tag** (`lib/analytics/`, `components/AnalyticsTracker.tsx`)

- [x] 3.2 `Surface` gains `measurement_id?`, and `surfacesFrom` fills it from the experiment's mirror row. `resolveSurface` returns it. Tests: a route with a mirror, a route without one, a private experiment.
  - Built differently: `resolveSurface` is unchanged, because its result is spread into every page view and a `measurement_id` there would be sent to Analytics as a parameter. A separate `resolveMirror` (slug first, then path) does the lookup.
- [x] 3.3 `send` sets `send_to` explicitly (design D2). Every event goes to Labs (Labs (dev) outside production). In production it also goes to Ads and to the mirror of the experiment it belongs to: by `experiment_slug` first, then by path. Tracker tests:
  - the empty map;
  - a route without a mirror;
  - a route with one;
  - a slug-tagged event fired off its own route;
  - Estate Sale Planner → Etsy Listing Kit in one tab: Etsy Listing Kit's page view and events never name Estate Sale Planner's ID;
  - a preview build: no mirror and no Ads.
- [x] 3.4 The tracker configures a mirror ID with `send_page_view: false` the first time an event needs it, once per tab. Test: a second event on the same route doesn't configure it again.
- [x] 3.5 Events held before the tag starts (`flushPendingEvents`) get the same `send_to` when they're flushed. Test: an event queued on Estate Sale Planner's route goes out to Estate Sale Planner's property and Labs.
  - In production, events now wait for the surface map to settle (at most 1.5 s, as the page view already did), so an event fired on mount reaches its mirror instead of going out before the map arrives.

**Provisioning** (`scripts/instrumentation/provision-property.ts`)

- [x] 3.6 The script follows design D3: checks first, then Admin API calls, then the Notion row, then a summary. Unit tests with a fake Admin API and a fake Notion writer cover:
  - an unknown slug is refused;
  - an existing mirror row is refused before any Google call;
  - a property already named for the experiment is refused;
  - a full run makes the calls in order: property (Labs' time zone and currency), 14-month retention, web stream with the right URL, enhanced measurement off, both dimensions, Notion row;
  - the summary prints both IDs and the off-hub tag line.
  - The steps live in `lib/instrumentation/provision.ts`; the script wires the real Admin API (v1beta, plus v1alpha for enhanced measurement) and Notion. The stream's site is labs.beckharrisdesign.com for an experiment with a hub route, else the origin of its first Key URL.

**Off-hub sites**

- [x] 3.7 **Dropped 2026-12-07** ([bde-dither-on-hub](../bde-dither-on-hub/)): the hub's tag routes Best Day Ever to its mirror, so `build.js` needs no ID. ~~Best Day Ever's `build.js` gains `GA_MIRROR_ID` and configures it alongside `G-120M120GDY` in production builds only. Test: a production build has both IDs, and any other build has only the dev ID. Update its README's Analytics line.~~
- [x] 3.8 **Dropped 2026-12-07** ([bde-dither-on-hub](../bde-dither-on-hub/)): Dither loads the hub's tag, which routes to its mirror. ~~Dither's `src/lib/analytics.ts` gets the same treatment (`GA_MIRROR_ID`, production host only). Update `tests/unit/analytics.test.ts` and its README.~~
  - 3.7 and 3.8 need the IDs from 2.3, so they land after it, in their own PR or a follow-up commit on this one.

**Collector, links and auth**

- [x] 3.9 `experimentRows` gains `analytics_url`, chosen in this order: the live mirror, else the experiment's own `GA4 property`, else empty. Counts, levels and key-event checks don't change. Tests:
  - a mirror experiment still counts from Labs and keeps its level;
  - Simple Seed Organizer still gets 383008267;
  - an experiment with neither gets an empty value.
- [x] 3.10 `scripts/google-readout-auth.ts` asks for `analytics.edit` as well as `analytics.readonly`.
- [x] 3.11 `lib/property-links.ts` shows a mirror as an Analytics link on the hub's Links card. Test in the property-links suite.
- [x] 3.12 The experiment-creator skill gains a step: at an experiment's first instrumentation, run `provision-property.ts` (1.3).
- [ ] 3.13 The instrumentation dashboard (artifact 48a57f97) builds each card's Analytics link from `analytics_url`, and its hand-written per-experiment Analytics URLs come out. The Shared card keeps its Labs link.

## 4. QA

- [ ] 4.1 **Before any property exists.** On production, after D7 step 1, page views and events in Labs DebugView are unchanged, and every hit's `send_to` is Labs plus Ads.
- [ ] 4.2 **Hub walkthrough.** In a fresh browser on production after 2.3:
  - open Estate Sale Planner, then go to Etsy Listing Kit without reloading;
  - check Realtime: Estate Sale Planner's property shows only Estate Sale Planner's page view, and Etsy Listing Kit's shows only its own;
  - check Labs: it shows both.
  - Covers 1.4, 1.5 and 1.8.
- [ ] 4.3 **Off-hub walkthrough.** After 2.4, join the Best Day Ever waitlist and download a PNG from Dither. Each event shows in that experiment's own property and in Labs (1.6). A preview of either site sends to Labs (dev) only (1.7).
- [ ] 4.4 **Dashboard.** Run the collector, then click Analytics on every card. Each of the five lands on its own property, and Simple Seed Organizer and Peace Love & Compost land on theirs (1.9–1.11). Every level matches the run before 2.3.
- [ ] 4.5 **Picker.** The BHD Labs account's property picker lists all five by name. Running provisioning again for one of them is refused (1.1, 1.2).
- [ ] 4.6 **Automated.** `pnpm test` passes for the hub, including the registry, tracker, provisioning, collector and property-links suites. Dither's `pnpm test` passes. CI is green on the PR.
