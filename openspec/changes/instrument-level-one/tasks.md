# Tasks — instrument-level-one

Code tasks are test-first: the failing test lands with the task, then the code that passes it. §2 is Katy's steps in Google and WordPress. Scripts that need keys run from Katy's terminal (`op run --env-file=.env.local -- pnpm tsx …`). Package managers follow each app: pnpm for the hub and Dither, npm for the Best Day Ever landing.

## 1. User outcomes (from spec scenarios)

**experiment-instrumentation**

- [ ] 1.1 **Best Day Ever's waitlist events count toward its level.** A visitor opens the waitlist form and joins. Both events reach the BHD Labs property with `experiment_slug: best-day-ever`, and the next collector run shows Best Day Ever at level 1.
- [ ] 1.2 **Peace Love & Compost's own events count toward its level.** A visitor clicks through to Simple Seed from the Tools menu or the closing call to action. The event reaches property 388472804 with `experiment_slug: peace-love-and-compost`, and the next collector run shows Peace Love & Compost at level 1.
- [ ] 1.3 **Estate Sale Planner keeps its level.** The first collector run after this change ships still shows Estate Sale Planner at level 1 or higher.
- [ ] 1.4 **A Dither download shows on the instrumentation page.** A visitor downloads a PNG. `png_downloaded` reaches the BHD Labs property with `experiment_slug: image-dithering`, `mode` and `export_for`, and the next collector run shows Dither at level 1.
- [ ] 1.5 **Vercel Analytics comes out after Dither's Week 6 row.** Once the organic readout has read Dither's Week 6 checkpoint (24 Dec), Dither no longer loads Vercel Analytics, and no package in the repo depends on `@vercel/analytics`.

**traffic-classification**

- [ ] 1.6 **Katy's own visit to Best Day Ever is labelled internal.** Katy opens the waitlist page with `?as=me`, and that visit's events arrive labelled `internal`.
- [ ] 1.7 **Katy's own Dither downloads are labelled internal.** In a browser marked by the hub's admin sign-in, Katy downloads a PNG, and `png_downloaded` arrives labelled `internal`.
- [ ] 1.8 **Best Day Ever and Dither previews are labelled dev.** Either site on a Vercel preview or localhost sends to the Labs (dev) property, labelled `dev`, and nothing reaches production.
- [x] 1.9 **Katy signed in to WordPress is labelled internal on Peace Love & Compost.** Signed in to WordPress, Katy's page views and events arrive labelled `internal`. A stranger's arrive labelled `visitor`.
  - 2026-12-06: signed-in config carries `traffic_type: internal` + `debug_mode`; logged-out HTML carries `visitor`.

## 2. Katy's steps

- [x] 2.1 Register `experiment_slug` and `traffic_type` as event-scoped custom dimensions on property 388472804 (Peace Love & Compost), as was done on Labs.
  - Done 2026-12-06: both event-scoped, parameter names match.
- [x] 2.2 In Site Kit (peaceloveandcompost.com → Site Kit → Settings → Analytics), turn off "exclude logged-in users" if it's on. Note the Site Kit version for 3.10.
  - Done 2026-12-06 over REST as WordPress user 1 (Site Kit's owner): `trackingDisabled` was `[loggedinUsers]`, now `[]`. A signed-in page load no longer prints the opt-out snippet. Site Kit 1.193.0.

## 3. Implementation

**Best Day Ever** (`experiments/best-day-ever/landing/`)

- [x] 3.1 `analytics-events.json` with `slug: best-day-ever` and the three `bde_waitlist_` events. Test: every `gtag("event", …)` name in `script.js` is in the file. The old `form_submission` call is replaced.
- [x] 3.2 `traffic.js` with `trafficType()`: dev off production, then `?as=` (kept in `localStorage`), then `visitor`. Unit tests for each branch, in the hub's vitest.
- [x] 3.3 `build.js` writes the Google tag into `dist/index.html`: `G-120M120GDY` when `VERCEL_ENV` is `production`, `G-4P9SE74BPG` otherwise. The config carries `experiment_slug` and `traffic_type`. Test: a production build has only the production ID, and any other build only the dev ID.
- [x] 3.4 `script.js` fires `bde_waitlist_form_started` on the first focus in the form, `bde_waitlist_joined` on success and `bde_waitlist_error` on failure. Each event carries `debug_mode` when the traffic isn't `visitor`.

**Dither** (`experiments/image-dithering/prototype/`)

- [x] 3.5 `src/lib/analytics-events.ts` with `SLUG = "image-dithering"` and `EVENTS = ["png_downloaded"]`, free of browser code. Test: every event the app sends is in `EVENTS`.
  - The names live in `analytics-events.json`, which the `.ts` re-exports: the hub importing the `.ts` loaded Dither's Astro tsconfig, which CI can't resolve.
- [x] 3.6 `src/lib/traffic.ts`, a copy of the hub's order: dev off `dither.beckharrisdesign.com`, then `?as=`, then the `bhd_traffic` cookie, then `visitor`. It reads the cookie and never writes one. Unit tests for each branch.
- [x] 3.7 Load the Google tag (production ID on the production host, dev ID elsewhere). `trackDownload` sends `png_downloaded` with `mode`, `export_for`, `experiment_slug` and `traffic_type`. Vercel Analytics stays. Update `tests/unit/analytics.test.ts`, including that no file name, image data or free text is sent.
- [x] 3.8 Dither's README Analytics section: Google is the source; Vercel runs alongside until the Week 6 row, then comes out (5.1).

**Peace Love & Compost** (`sites/peaceloveandcompost/plc-site-fixes/`)

- [x] 3.9 `analytics-events.json` with `slug: peace-love-and-compost` and `plc_simple_seed_click`. Test: the event name the plugin's footer script fires is in the file.
- [x] 3.10 Check `googlesitekit_gtag_opt` exists in the installed Site Kit version (2.2). If it does, the plugin adds `experiment_slug` and `traffic_type` (`internal` when `is_user_logged_in()`, else `visitor`) through it. If not, use the `wp_head` fallback in design D4.
  - Built both: the filter, plus a `wp_head` `gtag('set', …)` that prints only when `did_filter('googlesitekit_gtag_opt')` is 0. The installed version still needs checking (2.2).
- [x] 3.11 A footer script fires `plc_simple_seed_click` on clicks to simpleseedorganizer.app, with `link_area` `tools_menu`, `closing_cta` or `other`. `php -l` passes.
  - No PHP on this machine, so `php -l` waits for 4.1/4.4.

**Collector and page**

- [x] 3.12 `lib/instrumentation/code.ts` imports the three event files and adds three entries with `gatedConversions: []`. `tests/lib/instrumentation.test.ts` covers seven experiments.
- [x] 3.13 The instrumentation artifact: Dither's and Best Day Ever's cards gain Labs Analytics links (Explore filtered by their slug, Realtime). Dither's Vercel link stays until 5.1.

## 4. QA

- [ ] 4.1 Automated: the hub's `pnpm vitest run` and typecheck, Dither's `pnpm test`, and `php -l` on the plugin. CI green on the PR.
- [ ] 4.2 Deploy Best Day Ever by hand. On production, a fresh browser's page view and form events reach `G-120M120GDY` as `visitor`. With `?as=me` they arrive as `internal`, and show in DebugView. A preview loads only `G-4P9SE74BPG` (1.6, 1.8).
  - 2026-12-06: deployed 6db87cc9 (dpl_HDoizctn9h56jovhPV5tgND2sak5). With `?as=me`: page_view and `bde_waitlist_form_started` reached `G-120M120GDY` as `internal` and showed in DebugView. A preview (dpl_BgTCreUMsv5aP6mmhrcdcdM4vTR2) loaded only `G-4P9SE74BPG`, later events `dev`. The page_view carried no `experiment_slug`: `set` drops custom parameters, so the slug moved to `config` (instrument-page-view-slug PR). Still open: a fresh browser's `visitor` events, and `bde_waitlist_joined` (needs a real submission).
- [ ] 4.3 Deploy Dither from Katy's terminal at the merged commit. A download in a fresh browser arrives as `visitor`, and in a marked browser as `internal`. Vercel still records it (1.7, 1.8).
  - 2026-12-06: deployed 6db87cc9 (dpl_5yhWg6JnQ1gQnyviKEdQP6YoJS6Y). With `?as=me`, `png_downloaded {mode: dither, export_for: screen, experiment_slug: image-dithering}` reached `G-120M120GDY` as `internal`; Vercel recorded the event and the `/downloaded/` view. The deployment's own vercel.app URL loaded only `G-4P9SE74BPG`. Same page_view fix as 4.2. Still open: a fresh browser's `visitor` download, and the hub-cookie path (checked with `?as=me` only).
- [x] 4.4 Upload the plugin to peaceloveandcompost.com. A signed-in page view arrives `internal`, a private window's `visitor`, and a Tools-menu click sends `plc_simple_seed_click` (`link_area: tools_menu`) (1.9).
  - 2026-12-06: 1.3.0 saved through the Plugin File Editor (live file matched 1.2.1 first; WordPress's save check passed, so it parses). Site Kit 1.193.0 ran `googlesitekit_gtag_opt`, so the labels sit on the page view and the fallback stayed silent. DebugView (property 388472804): page_view + `plc_simple_seed_click` with `link_area` `tools_menu` and `closing_cta`, both internal.
  - 2026-12-06: 1.3.1 saved the same way (review fixes: app host checked, `utm_campaign` before ancestors). Logged-out HTML serves the new script; on the homepage the header and footer links still read `tools_menu` and `closing_cta`.
- [ ] 4.5 A day after the deploys, Katy runs the collector and the artifact's datasets are updated. Best Day Ever, Dither and Peace Love & Compost show level 1, Estate Sale Planner 1 or higher, and "Split by traffic: yes" for peaceloveandcompost.com (1.1–1.4).

## 5. After Dither's Week 6 row (2026-12-24)

- [ ] 5.1 Once the organic readout's Week 6 row is pasted into Dither's README: remove `@vercel/analytics` and the `/downloaded/<kind>` page views from Dither, redeploy, and drop Dither's Vercel link from the artifact. `git grep @vercel/analytics` finds nothing outside archived changes (1.5).
