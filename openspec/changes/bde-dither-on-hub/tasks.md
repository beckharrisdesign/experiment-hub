# Tasks — bde-dither-on-hub

Code tasks are test-first: the failing test goes in with the task, then the code that makes it pass. §2 lists Katy's steps in Notion, Vercel and her terminal. Package managers follow each folder: pnpm for the hub and Dither, plain `node` for Best Day Ever's build (it has no dependencies). The rollout order is design D7.

## 1. User outcomes (from spec scenarios)

**hub-hosted-experiments**

- [x] 1.1 **Best Day Ever's waitlist opens on the hub.** A visitor opens `labs.beckharrisdesign.com/best-day-ever` and sees the waitlist page as it looks on `best-day-ever-nine.vercel.app` today.
- [x] 1.2 **Joining the waitlist from the hub works as before.** A visitor submits the form on the hub, sees the success message, and their sign-up is in Best Day Ever's Supabase project.
- [x] 1.3 **The old Best Day Ever address sends visitors to the hub.** Any path on `best-day-ever-nine.vercel.app` lands on `labs.beckharrisdesign.com/best-day-ever/` with a permanent redirect.
- [x] 1.4 **Dither answers at its own address from the hub.** A visitor opens `dither.beckharrisdesign.com` or a material page; the hub serves it, and it looks and works as today.
- [x] 1.5 **Dither's search URLs don't change.** After the move, every URL in Dither's sitemap, robots.txt and canonical links is the same as before.
- [x] 1.6 **The hub path sends visitors to Dither's own address.** A visitor who opens Dither under `labs.beckharrisdesign.com` lands on the same page at `dither.beckharrisdesign.com`.
- [x] 1.7 **A Best Day Ever waitlist join reaches Labs and its own property.** On production, `bde_waitlist_joined` shows in Labs and in Best Day Ever's property, with `experiment_slug: best-day-ever`.
- [x] 1.8 **A Dither download reaches Labs and Dither's property.** On production, `png_downloaded` with its `mode` and `export_for` shows in Labs and in Dither's property, with `experiment_slug: image-dithering`.
- [x] 1.9 **Previews of either page send to Labs (dev) only.** On a hub preview or localhost, both pages' page views and events go to Labs (dev) and nowhere else.
- [x] 1.10 **A merge to main updates both pages.** A change to either site's source that merges to main is live after the hub's deploy, with no other step.
- [x] 1.11 **Their old Vercel projects serve no traffic.** The `best-day-ever` project only redirects, and `dither-halftone-generator` has no domain serving visitors.
- [ ] 1.12 **Dither's Week 6 row still has visitor counts.** The organic readout's Dither Week 6 row has visitor counts, and says where they came from.

**landing-pages**

- [x] 1.13 **Locating assets.** A maintainer edits Best Day Ever's landing in `experiments/best-day-ever/landing/`, and the hub page changes with no copy to update.
- [x] 1.14 **No stale copy of a moved landing.** Nothing under `public/landing/best-day-ever/` remains once the hub route serves it.

## 2. Katy's steps

- [x] 2.1 After 3.13 merges, OK adding Best Day Ever's `Hub route` asset (`/best-day-ever`) to BHD Labs Assets. Claude adds it only after this OK.
  Done 2026-12-07: row `Best Day Ever · Hub route: /best-day-ever`, added after `/best-day-ever/` answered 200 in production.
- [x] 2.2 After 2.1, run from your terminal:
  `op run --env-file=.env.local -- /Users/katybharris/code/experiment-hub/node_modules/.bin/tsx scripts/instrumentation/provision-property.ts best-day-ever`
  Running it is your OK for its Notion row.
  Done 2026-12-07: property 567735836 (G-0SD9LH6J18), row `Best Day Ever · GA4 mirror property`.
- [x] 2.3 After 3.14 merges, deploy Best Day Ever's old project once more, following its `DEPLOY.md`. This is the redirect, and its last hand deploy.
  Done 2026-12-07 (Claude, at Katy's ask): the project's Root Directory setting still named `experiments/best-day-ever/landing` and was cleared, and the deploy needed `--local-config vercel.json` or the CLI ran the hub's build. `DEPLOY.md` now says both. Every path on `best-day-ever-nine.vercel.app` answers 308 to `labs…/best-day-ever/`, query kept.
- [x] 2.4 After 4.1 passes, move `dither.beckharrisdesign.com` in Vercel: remove it from `dither-halftone-generator`, then add it to the hub project. Then, in BHD Labs Assets, set the `Dither · Vercel project` row's Readiness to Retired and Retired on to the old project's last day serving the site (the organic readout switches to GA4 the day after, 3.16). Tell Claude when it's done, for 4.3.
  Done 2026-12-07 (Claude, at Katy's ask, in the Vercel dashboard): adding the domain to the hub asked for a new `_vercel` TXT record (`vc-domain-verify=dither.beckharrisdesign.com,4aaca5b3…`), added at IONOS; the site was down about 10 minutes, between removal and verification. All six pages, `sitemap.xml` and `robots.txt` answer 200 from `/_sites/image-dithering/` with `worker-src 'self'`; sitemap, robots and canonicals match the pre-move copies. Notion row Retired, Retired on 2026-12-07. The old `_vercel` TXT for Dither (`329c98e1…`) is still in DNS, unused.

## 3. Implementation

**One tag for hub pages and static sites** (`lib/analytics/`, design D3)

- [x] 3.1 Extract the tag start-up from `AnalyticsTracker` into `lib/analytics/start.ts`: the traffic label, `set`, `config`, routing and the held-event queue. `AnalyticsTracker` calls it. The existing tracker and mirror suites pass unchanged.
- [x] 3.2 `lib/analytics/standalone.ts` reads `data-experiment` and `data-surface` from its script tag, decides production by host (labs and the Dither domain), calls `start`, sends the page view with the slug and surface, and exposes `window.bhdTrack`. Tests:
  - a production host sends to Labs, Ads and the experiment's mirror;
  - any other host sends to Labs (dev) only;
  - `bhdTrack` events carry the slug;
  - an event fired before the map loads is held, then routed.
- [x] 3.3 An esbuild step bundles it to `public/_hub/tag.js` (gitignored) before `next build`, through `vercel.json`'s `buildCommand` and `pnpm build:tag`. Test: the bundle builds and has no `process.env` left in it.

**Best Day Ever** (`experiments/best-day-ever/landing/`)

- [x] 3.4 `site.json` holds the Supabase URL and publishable key (design D5). `build.js` takes an output directory, writes `config.js` from `site.json`, and puts the hub's tag script in place of its own Google tag. `script.js`'s `track()` calls `bhdTrack`, and `traffic.js` goes. Tests: the built page has the hub tag line and no `googletagmanager` script, and `config.js` has both values.
- [x] 3.5 `.env.example` notes that Best Day Ever's Supabase values live in `site.json`.

**Dither** (`experiments/image-dithering/prototype/`)

- [x] 3.6 `src/lib/analytics.ts` sends `png_downloaded` through `bhdTrack` and stops loading its own tag and `@vercel/analytics`. The layout includes the hub's tag script with `data-experiment="image-dithering"`. Update `tests/unit/analytics.test.ts`: a download calls `bhdTrack` with `mode` and `export_for`, and nothing else is sent.
  - Done with one change: `startAnalytics()` appends the tag script, not the layout, so automated browsers still load nothing and Dither's privacy e2e test keeps passing.
- [x] 3.7 Remove the `@vercel/analytics` dependency. Dither's `pnpm test` and `pnpm test:build` pass.

**Serving** (`middleware.ts`, `next.config`, design D1, D4)

- [x] 3.8 Middleware rewrites `/best-day-ever/*` and the Dither host onto `public/_sites/<slug>/`, mapping extensionless paths to `index.html`. It lets `/api/analytics/surfaces` and `/_hub/*` through on the Dither host. Tests:
  - `/best-day-ever/` serves its index;
  - the Dither host serves `/`, a material page, `sitemap.xml`, `robots.txt` and an `_astro` asset;
  - the surfaces route still answers on the Dither host.
- [x] 3.9 Middleware redirects (308): `/best-day-ever` to `/best-day-ever/`, `/landing/best-day-ever/*` to `/best-day-ever/`, and labs `/dither/*` to the Dither host. Tests for each.
  - Found while building: Next.js strips a trailing slash before middleware runs, which would 308 Dither's canonical `/wood/` to `/wood` and loop `/best-day-ever/`. `next.config.js` sets `skipTrailingSlashRedirect`, and middleware strips the slash from every other path as Next did. The matcher names the sites' paths (and the Dither host) so their files with extensions reach it. Checked against `next dev`: every path in the tests answers as they say, with one CSP header each.
- [x] 3.10 Middleware sets each site's CSP on its rewrite response (design D4). Tests: Best Day Ever's header allows its CDNs and Supabase origin, and Dither's allows `worker-src 'self'`. The hub's own pages keep their CSP.

**Build and deploy** (`.github/workflows/deploy-hub.yml`, design D2)

- [x] 3.11 `scripts/build-sites.mjs` (`pnpm build:sites`) builds Best Day Ever and Dither one at a time into `public/_sites/`. `public/_sites/` is gitignored.
- [x] 3.12 Deploy Hub gains a `build-sites` job on Node 22 that uploads `public/_sites/` as an artifact. The deploy job downloads it before `vercel build`. The trigger changes to `paths` so the two sites' folders deploy the hub and the rest of `experiments/**` doesn't.
- [x] 3.13 After a `pnpm build:sites`, a test walks `public/_sites/image-dithering/` and checks every built page and file resolves through the middleware (design risk). It runs in CI after the sites build.

**Retire and record**

- [x] 3.14 Best Day Ever's `vercel.json` gets a permanent redirect of every path to `labs.beckharrisdesign.com/best-day-ever/`, and its build step goes. Update `README.md` and `DEPLOY.md`.
- [x] 3.15 Delete `public/landing/best-day-ever/` and Dither's `scripts/deploy-vercel.sh`. Update Dither's README.
- [x] 3.16 The organic readout reads Dither's page views and sessions from GA4 (Labs, `experiment_slug = image-dithering`) from the cutover date on, and a row that spans it names the date and the switch (design D6). Tests in the organic suite: a week before cutover, a week across it, and a week after.
  - The cutover date comes from Notion, as a moved Search Console property's does: the `Dither · Vercel project` Assets row set to Retired, with Retired on = its last day serving the site (2.4). Until then the readout reads Vercel as before. GA4 counts are visitors only (`traffic_type = visitor`). Downloads split by kind only if Labs has `export_for` and `mode` dimensions; otherwise the readout prints their total and the kind columns show "—".
- [x] 3.17 In `property-per-experiment/tasks.md`, mark 3.7, 3.8 and 2.4 dropped, with a pointer to this change.

## 4. QA

- [x] 4.1 **Preview before the domain moves.** On the PR's preview: `/best-day-ever/` renders and a test sign-up succeeds; a request with `Host: dither.beckharrisdesign.com` serves Dither's pages; the browser console shows no CSP errors on either; DebugView (Labs (dev)) shows both pages' page views and events (1.1, 1.2, 1.9, 1.13).
  Progress 2026-12-07, run after #753 merged, so against production for Best Day Ever. A local hub server (`next dev`, sites from `scripts/build-sites.mjs`) stood in for Dither, reached as `dither.beckharrisdesign.com` through Chromium's `--host-resolver-rules`, so the request carried Dither's Host. Results:
  - Best Day Ever at `labs…/best-day-ever/` renders, with no console or CSP errors.
  - All six Dither pages answer 200 with `worker-src 'self'`, with no console or CSP errors.
  - Hit capture (`?as=me`, `navigator.webdriver` hidden) took the place of DebugView. Best Day Ever's page view and `bde_waitlist_form_started` reach both Labs (G-120M120GDY) and its own property (G-0SD9LH6J18), each with `experiment_slug=best-day-ever` and `tt=internal`. Dither's page view reaches Labs with `experiment_slug=image-dithering`.
  - Dither's own property can't be checked locally: the surface map 503s without Notion. It moves to 4.3.
  - Test sign-up: done twice on production with `?as=me`, once with a Mailinator test address and once with Katy's `+bde` address. Each time:
    - Supabase's `/auth/v1/signup` answered 200, and the success message showed.
    - `auth.users` got a row with `source=landing-page`, `experiment=best-day-ever`, and a confirmation email sent.
    - `bde_waitlist_joined` reached Labs and G-0SD9LH6J18 with `experiment_slug=best-day-ever` and `tt=internal`.
    - There were no console or CSP errors.
  - Both test rows stay in `auth.users`.
  - **Was open:** 4.1 itself never ran as written. #753 merged before a preview check, hit capture stood in for DebugView, and every hit above went to production Labs, not Labs (dev). So 1.9 (previews send to Labs (dev) only) hasn't been seen live; only `analytics-standalone`'s host tests cover it. PR previews sit behind Vercel's deployment protection, and a request with Dither's `Host` header to a preview URL answers 421. Dither's own property, unchecked here, was checked under 4.3.
  - **Preview, 2026-12-07 (for 1.9):** this ran in Katy's Chrome, which is signed in to Vercel, on the preview of #754's last commit (`experiment-8yec5n69e…vercel.app`, `7fb8bfc3`).
    - **Best Day Ever:** `/best-day-ever/?as=me` rendered. Its tag configured only Labs (dev), G-4P9SE74BPG. `page_view` and `bde_waitlist_form_started` went with `send_to: [G-4P9SE74BPG]` and `experiment_slug=best-day-ever`, and every `/collect` request had `tid=G-4P9SE74BPG` and `tt=dev`. There was no request to Labs, a mirror or Ads. As on every mirror, the dev tag also sent one bare `page_view` with no `tt` (see 4.3).
    - **Dither:** can't be reached on a preview. The preview won't take Dither's `Host` (421), and at `/_sites/image-dithering/…` its root-relative `/_astro/` files 404, so its script, and with it the tag, never load. On a preview, Dither's 1.9 rests on the shared `/_hub/tag.js` host rule (`PRODUCTION_HOSTS` in `lib/analytics/standalone.ts`) and its tests.
    - **Not run:** a preview sign-up, and DebugView itself; the `send_to` and `/collect` capture stood in for it.
  - **Ticked 2026-12-07 at Katy's OK**, with 1.9. These checks stand for 4.1, with the limits above: Dither's preview routing wasn't seen live, there was no preview sign-up (the production sign-ups cover 1.2), and hit capture stood in for DebugView.
- [x] 4.2 **Parity.** Full-page screenshots of each page at S (480px) and L (1024px), before and after, side by side on the PR (1.1, 1.4).
  Done 2026-12-07 with headless Chromium. They're in `assets/parity/`, and a pixel diff compared each pair:
  - **Best Day Ever:** before was the old project's last deploy (`best-day-ever-25ndgnuf8…`), after is production on labs. The two widths are identical to the pixel.
  - **Dither:** before was `dither.beckharrisdesign.com` on its old project, after is the local hub described under 4.1. The pages are identical except 11–18 anti-aliasing pixels on a canvas corner at 1024 (home, wood). Production after the move is checked in 4.3.
- [x] 4.3 **Production after 2.4.** Open Dither on its domain and a material page, download a PNG, and join the Best Day Ever waitlist. Realtime shows each in Labs and in the experiment's own property (1.4, 1.7, 1.8). Diff the sitemap, robots.txt and canonicals against copies saved before the move (1.5). Check the redirects (1.3, 1.6) and both old projects (1.11).
  Progress 2026-12-07, after 2.4. Results:
  - **Redirects (1.3, 1.6):** each answers 308, with the query kept:
    - `labs…/best-day-ever` → `/best-day-ever/`
    - `labs…/landing/best-day-ever/index.html` → `/best-day-ever/`
    - `labs…/dither/*` → `dither.beckharrisdesign.com/*`
    - `best-day-ever-nine.vercel.app/*` → `labs…/best-day-ever/`
    - `dither-halftone-generator.vercel.app/*` → `dither.beckharrisdesign.com/*`
  - **Old projects (1.11):** each keeps only its `vercel.app` domain, and that domain only redirects.
  - **SEO files (1.5):** sitemap, robots.txt and the six canonicals match the copies saved before the move.
  - **Dither in production (1.4, 1.8):** home and `/wood/` load with no console or CSP errors, and a PNG downloads (`dither-floyd-steinberg-1181x886.png`). Hit capture (`?as=me`) shows page views and `png_downloaded {mode: dither, export_for: laser}` reaching Labs and Ads with `experiment_slug=image-dithering` and `tt=internal`.
  - **Gap:** nothing reaches Dither's own property, G-22QNF1JJZQ. Mirrors resolve by slug through the surface map, and Dither has no surface there: it has no `Hub route` row, and its experiment is private, so its detail page is left out too. Design line 76 dropped the `Hub route` row that the proposal's Impact lists for both sites.
  - **Fixed** the same day with Katy's OK: Notion row `Dither · Hub route: /dither` (`/dither` only redirects to Dither's domain, so it adds no hub page). Once the map's edge cache turned over (`s-maxage=300`), a rerun showed the page views and `png_downloaded {mode, export_for}` in Labs and G-22QNF1JJZQ, each with `experiment_slug=image-dithering` and `tt=internal`.
  - **Seen, not this change's:** every mirror property also gets a bare `page_view` per page, with no slug and no traffic label (Dither, Best Day Ever and Estate Sale Planner alike). It comes from property-per-experiment's mirror setup. The organic readout reads Labs, which doesn't get it.
  - **Best Day Ever (1.7):** the move doesn't touch it. The two production sign-ups under 4.1 stand for this check, with `bde_waitlist_joined` in Labs and G-0SD9LH6J18.
- [x] 4.4 **Deploy.** A small change under each site's folder merges and goes live with no other step (1.10).
  Done 2026-12-07:
  - **The change:** #755 added `<!-- hub deploy check 2026-12-07 -->` to `experiments/best-day-ever/landing/index.html` and to `experiments/image-dithering/prototype/src/components/ToolPage.astro`.
  - **The deploy:** Katy merged it (`51b549ea`). The Deploy Hub workflow succeeded and produced production deploy `dpl_5rzwCsGb332u1EydRSrt1BVSvQzZ`.
  - **Live:** the marker is in the served HTML at `labs…/best-day-ever/` and at `dither.beckharrisdesign.com/` and `/wood/`. Nothing was done by hand, and no copy was updated (1.13).
- [ ] 4.5 **Readout.** The next organic readout run writes Dither's row with counts and the source note (1.12).
- [x] 4.6 **Automated.** The hub's `pnpm test` passes, including the analytics, middleware, sites and organic suites. Dither's `pnpm test` passes. CI is green on the PR (1.14).
  Done 2026-12-07 on this branch (`9633fd4b`):
  - **Named suites:** 17 files and 187 tests, all passing. These are the 14 analytics files (including `analytics-standalone` and `best-day-ever-analytics`), `static-sites` and `static-sites-walk` (1.14's stale-files check), and `organic-readout` (41 tests). There's no `middleware.test.ts`; the files that exercise `middleware.ts` pass.
  - **Dither:** 107 of 107 tests pass.
  - **CI:** green on #753 (22 passed, 2 skipped) and #754 (8 passed, 2 skipped).
  - **Full hub run:** 3375 of 3389 tests pass locally. The 14 failures aren't this change's. `KeywordTable` and `email-observability` timed out under load on the 8GB machine and pass when rerun alone. `pdf-tracing` needs `pdfjs-dist`, which the worktree doesn't have. CI's feature tests pass.
