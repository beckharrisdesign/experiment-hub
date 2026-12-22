# Dither & Halftone Generator: for designers and laser makers

*Working title (2026-11-11 scope update). Experiment slug: `image-dithering`. Earlier names: "Image Dithering for Laser Engraving", "Image to Laser".*

Give any image a dither or halftone effect, then download it for screen, print, or the exact millimetre size a laser needs. It runs entirely in the browser. It's the first test of whether a programmatic-SEO tool site for makers can rank.

**Address (2026-12-01): <https://dither.beckharrisdesign.com>**, the custom domain; the original `dither-halftone-generator.vercel.app` permanently redirects there (`prototype/vercel.json`). Search Console refuses manual indexing requests on `*.vercel.app` ("Quota Exceeded" from day 0), which is why it moved. The new address has its own Search Console property, so search numbers restart there.

**Status (2026-11-12): LIVE at <https://dither-halftone-generator.vercel.app>** (Vercel production) and **submitted to Search Console: day 0 = 2026-11-12.** Ship gate passed on the live URL: Lighthouse mobile **100 / 100 / 100 / 100, LCP 860 ms, CLS 0** (median of 3 runs: 95, 100, 100).

| Checkpoint | Date | What to check |
| --- | --- | --- |
| Day 0 | **2026-11-12** | Verified, sitemap submitted. **Request indexing hit Search Console's daily quota; retry 2026-11-13.** Not retried, and not needed: the page was already showing in Google results that day (see Day 7) |
| Day 7 | **2026-11-19** | Indexed? (URL Inspection → "URL is on Google"); first analytics numbers into the table below. **Read late, 2026-12-01:** indexed within the window. Search Console's daily rows show the first impressions on Nov 12 (2, position 180.5), so Google had the page in results on day 0; Page indexing on 2026-11-26 shows 1 indexed, 0 not indexed. Numbers are in the table below |
| Pro trial ends | **~2026-11-26** | Keep Pro (custom events, 12-month window) or let it revert to Hobby (page-view fallback keeps counting). **No decision recorded;** the Vercel team still showed Pro on 2026-12-01 |
| Day 28 | **2026-12-10** | ≥ 100 impressions for the keyword family? Top 50 for "image dithering", "dither effect" or "halftone generator"? |
| Week 6 | **2026-12-24** | **Decision:** < 100 impressions → stop and rethink; ≥ 100 with any clicks → per-material pages, then the DXF converter |

This is an autonomous build: see the review queue before trusting any default.

- **Founder intent + full brief:** [`docs/intent.md`](docs/intent.md)
- **Review queue:** [`docs/review-queue.md`](docs/review-queue.md)
- **OpenSpec:** [`openspec/changes/image-dithering-build`](../../openspec/changes/image-dithering-build): proposal, design, specs (`laser-dither-engine`, `laser-dither-page`) and tasks with receipts. Archive after Katy's manual checks (tasks 4.3–4.5)
- **Code:** [`prototype/`](prototype/), an Astro static site with one vanilla TypeScript island. It's a **standalone pnpm project with its own lockfile**, deliberately *not* a hub workspace member: Astro 7 brings Vite 8, and as a member it re-resolved the hub's own vitest onto Vite 8 and broke the hub's typecheck and deploy (PR #591, first CI run).
- **Live:** <https://dither.beckharrisdesign.com> (custom domain since 2026-12-01; DNS at IONOS: CNAME `dither` → Vercel, plus a `_vercel` TXT verification record) · old address <https://dither-halftone-generator.vercel.app> redirects
- **Served by the hub** (bde-dither-on-hub, 2026-12): the domain belongs to the hub's Vercel project. Deploy Hub builds this site into `public/_sites/image-dithering/` (`scripts/build-sites.mjs`) on every push that touches `prototype/`, and `middleware.ts` serves it on its own host with its own CSP. There's no hand deploy any more; `deploy-vercel.sh` is gone. The old project `dither-halftone-generator` is kept only for its `.vercel.app` redirect (`prototype/vercel.json`)
- **Analytics:** Google only, through the hub's tag (`/_hub/tag.js`, loaded by `src/lib/analytics.ts`). Vercel Web Analytics came out with the move; the organic readout reads Dither's page views from GA4 from the cutover on
- **Notion row:** [Dither & Halftone Generator](https://app.notion.com/p/429b908d7b378110968ed91051fc5746) in the BHD Labs Database, private, Validating (created 2026-12-01; review queue #5)

## Run locally

```bash
cd experiments/image-dithering/prototype
pnpm install --ignore-workspace      # its own lockfile; never the hub's
pnpm dev                             # http://localhost:4321
pnpm test                            # Vitest: engine, presets, URL state, variations (91 tests)
pnpm test:build                      # builds, then SEO / sitemap / robots / base path / JS budget (11 tests)
npx playwright test                  # builds, previews: flow, keyboard, axe, privacy (8 tests, Chromium)
npx playwright test -c playwright.bench.config.ts   # benchmarks → bench-results.json
node scripts/lighthouse.mjs          # ship gate against `npx astro preview --port 4329 --ignore-lock`
BASE_PATH=/dither SITE_URL=https://labs.beckharrisdesign.com npx astro build   # serve under a base path
```

## Checklist

### Step 1 — engine
- [x] Tests 1–13 written and shown red: 46 failed / 1 trivially passed of 47 ([`docs/test-runs/step1-red.txt`](docs/test-runs/step1-red.txt))
- [x] Engine + pHYs injection implemented: 47/47 green ([`docs/test-runs/step1-green.txt`](docs/test-runs/step1-green.txt)). Atkinson's 25%-gray tolerance set explicitly, see review queue #15

### Step 1b — halftone mode
- [x] Halftone tests red: 25 of 76 failing ([`docs/test-runs/halftone-red.txt`](docs/test-runs/halftone-red.txt))
- [x] Dot / line / cross screens, angle, LPI, dot shape: 76/76 green ([`docs/test-runs/halftone-green.txt`](docs/test-runs/halftone-green.txt))

### Step 2 — presets + UI
- [x] Figma first round: [`02 Proposed`](https://www.figma.com/design/jillBCo0orNQPZJaCAx0g7) (desktop 1024 + mobile 480)
- [x] Round 02.1: comparisons first, refine by picking four variations, controls on an Advanced tab (review queue #22–#25)
- [x] Round 02.2: stepped flow, chunky Back/Next, lazy previews, inverse header, ~740 words of content (review queue #26–#30)
- [x] Round 02.3: Image to Laser wordmark, lab caption removed (review queue #32, #34)
- [x] Keyword target decided: designers first, laser export as the differentiator (review queue #33)
- [x] Round 02.4: Dither & Halftone Generator as the H1, Dither/Halftone switch, laser options inside Export (review queue #35–#37)
- [x] Your go on round 02.4 ("Go, build Step 2"); [`design.md`](../../openspec/changes/image-dithering-build/design.md) written
- [x] Tests 14–18 red → green: red was 11 unit + 7/7 browser failing ([`step2-red.txt`](docs/test-runs/step2-red.txt)), green is 91 unit + 7/7 browser ([`step2-green.txt`](docs/test-runs/step2-green.txt)). 16 and 17 follow round 02.4's four-step flow (material picked in Export → Laser)
- [x] Web Worker wired; previews render at tile size × devicePixelRatio (pure 1-bit, checked in the browser), export full-res
- [x] Checked by hand in the browser pane: desktop flow (Halftone → fine-tune → Laser → Slate → URL + size line) and mobile 375 (2 columns, no sideways scroll)

### Step 3 — SEO + deploy
- [x] Tests 19–21 red → green: red 8 of 11 build tests failing ([`step3-red.txt`](docs/test-runs/step3-red.txt)); green 91 unit + 11 build + 8/8 browser ([`step3-green.txt`](docs/test-runs/step3-green.txt)). Test 21 (no image data on the network) passed on its first run: the page makes no requests after load
- [x] Title, meta description, canonical, Open Graph + a 1200×630 share image made by the engine, JSON-LD (WebApplication + FAQPage from the same data as the visible FAQ), sitemap.xml, robots.txt; base path configurable (`BASE_PATH`, tested)
- [x] GitHub Actions: [`image-dithering.yml`](../../.github/workflows/image-dithering.yml): unit + build tests, Playwright + axe, Lighthouse gate; path-filtered
- [x] Lighthouse mobile on the built site: **100 / 100 / 100 / 100, LCP 758 ms, CLS 0** (first run was 69 performance / CLS 0.077: the sample image was drawn on the main thread and the grid was injected after load; both fixed)
- [x] Initial JS ≤ 60 KB gz: **6.4 KB** (worker 2.1 KB, reported separately)
- [x] Benchmarks recorded below
- [x] Vercel project created and deployed to production, 2026-11-12 (Katy: "Yes, create and deploy"; run from her terminal because the token is vault-only and the Vercel connector can't create projects)
- [x] Live checks: every file returns 200, no `noindex`, the canonical points at itself, `robots.txt` lists the sitemap, and `?material=slate` reaches Export with Laser + Slate + Invert on and a clean console
- [x] Lighthouse on the live production URL: **100 ×4, LCP 860 ms, CLS 0** ([`lighthouse-live.json`](docs/test-runs/lighthouse-live.json))
- [ ] Submit to Search Console (checklist below)

## Benchmarks

Measured 2026-11-11 in Chromium (Playwright, desktop profile) on Katy's M1 MacBook (8 GB), through the real page and Web Worker, from the user's action to pixels on screen or a file ready. Script: [`tests/bench/bench.spec.ts`](prototype/tests/bench/bench.spec.ts). All three met, so no fix is needed. A slower phone CPU would be roughly 3–5× slower and still inside the slider and export budgets; that's not measured.

| Target | Budget | Measured |
| --- | --- | --- |
| Preview update after a slider change, 2 MP | ≤ 300 ms | **89 ms** (median of 5; includes the 60 ms input debounce) |
| Comparison grid, all 8 algorithms, 12 MP | ≤ 1.5 s | **467 ms** (upload → all 8 tiles painted, decode included) |
| Full-res Floyd–Steinberg export, 12 MP | ≤ 2 s | **502 ms** (click → PNG with pHYs ready; best of 3, worst 580 ms) |
| Initial JS, gzipped (worker excluded) | ≤ 60 KB | **6.4 KB** |
| Worker, gzipped | report only | **2.1 KB** |
| Lighthouse mobile (local build) | ≥ 95 ×4, LCP < 1.5 s, CLS < 0.05 | **100 ×4, LCP 758 ms, CLS 0** |
| **Lighthouse mobile (live URL, the ship gate)** | ≥ 95 ×4, LCP < 1.5 s, CLS < 0.05 | **100 ×4, LCP 860 ms, CLS 0** (median of 3) |

Earlier Node-only signal (no canvas or worker): 12 MP Floyd–Steinberg 231 ms; all 8 algorithms on a 12 MP source 373 ms.

## Market outcomes plan (Katy measures after launch)

- Indexed in Google within 7 days of Search Console submission.
- **Keyword family** (US, Keywords Everywhere, Nov 2026): "image dithering" (720 US / 2,400 global),
  "dither effect" (720, rising), "dithering effect", "halftone generator" (880, +46%, $1.46 CPC),
  "halftone effect", "dither image online" (320 global). Laser-specific phrasings show ~0.
- ≥ 100 Search Console impressions for the keyword family within 28 days.
- Ranking somewhere in the top 50 for "image dithering", "dither effect" or "halftone generator" by day 28.
- **Decision at 6 weeks:** < 100 impressions → stop and rethink. ≥ 100 impressions with any clicks →
  build the per-material pages, then the DXF converter.

## Analytics

**Google Analytics, like every other site** (instrument-level-one; Katy, 2026-12-06: "all of my web
analytics should be using google"). Every download sends `png_downloaded {mode, export_for}` to the
BHD Labs property (`G-120M120GDY`) from `dither.beckharrisdesign.com`, and to Labs (dev)
(`G-4P9SE74BPG`) from previews and localhost. Each carries `experiment_slug: image-dithering` and
`traffic_type`: `internal` in a browser marked by the hub's admin sign-in (the `bhd_traffic` cookie,
which Dither reads and never writes) or opened with `?as=me`, `dev` off the production host,
otherwise `visitor`. The instrumentation collector counts it like the hub's events. Automated
browsers (Playwright, Lighthouse) load no tag, so the privacy test still sees no requests.

**Vercel Web Analytics came out when the hub took Dither over** (bde-dither-on-hub, 2026-12),
earlier than the 2026-12-24 planned in instrument-level-one task 5.1. Its project stops counting on
the day the domain moves; mark that day on the `Dither · Vercel project` Assets row (Readiness
Retired, Retired on = the last day it served the site). The organic readout then reads Vercel up to
that day and GA4 Labs (`experiment_slug = image-dithering`, visitors only) after it, and a row that
spans the move says so. Until the move, every download was also recorded in Vercel two ways:

1. **Custom event `png_downloaded {exportFor, mode}`** (Pro only).
2. **Page view of `/downloaded/<exportFor>-<mode>`**, e.g. `/downloaded/laser-dither`. Total page
   views include downloads, so subtract the `/downloaded/*` rows when reading traffic.

Never sent, to either tool: the file name, image data, the effect or material names (unit-tested in
`tests/unit/analytics.test.ts`). Code: [`src/lib/analytics.ts`](prototype/src/lib/analytics.ts).

**Reporting window:** Hobby keeps 1 month and Pro 12 months, so **write the numbers below at each
checkpoint** rather than relying on the dashboard later.

**Filling a row:** the organic readout prints the next row ready to paste, and saves a dated copy in
`readouts/` ([docs/ORGANIC_READOUT.md](../../docs/ORGANIC_READOUT.md)):

```bash
op run --env-file=.env.local -- pnpm tsx scripts/organic/readout.ts image-dithering --checkpoint "Day 28" --save
```

It reads Search Console directly. Vercel's numbers come from its API when that answers, and
otherwise the readout prints the dashboard link and leaves those columns as "—" to fill by hand.
Days after the move come from GA4 Labs, and the cell says which part came from where.
It counts the `/downloaded/*` page views as they are, test runs included, so subtract known test
runs by hand, as the Day 7 row does.

| Checkpoint | Date | Impressions | Clicks | Avg position | Indexed | Page views (excl. /downloaded) | laser-dither | laser-halftone | screen-dither | screen-halftone |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Day 7 | 2026-11-19 | 3 | 1 | 147 | yes | 22 (includes launch-day testing) | 1 | 0 (3 test events subtracted) | 0 | 0 |
| Day 28 | 2026-12-10 | 113 (stored 4 through 2026-11-30, live 109 after) | 2 (stored 1 through 2026-11-30, live 1 after) | 20.2 | yes | 63 (Vercel 61 through 2026-12-07, GA4 2 from 2026-12-08) | 4 (Vercel 4 through 2026-12-07, GA4 0 from 2026-12-08) | 1 (Vercel 1 through 2026-12-07, GA4 0 from 2026-12-08) | 3 (Vercel 3 through 2026-12-07, GA4 0 from 2026-12-08) | 0 (Vercel 0 through 2026-12-07, GA4 0 from 2026-12-08) |
| Week 6 (decision) | 2026-12-24 | — | — | — | — | — | — | — | — | — |

**JPG to DXF page:** live since **2026-12-22**, which is its day 0. Its week 6 decision is due
**2027-02-02**, by the rule in the `dither-expand-dxf` proposal.

**Firm-up check, read 2026-12-22** (Nov 12 – Dec 22, by the organic readout, run by Katy; not a checkpoint):

- **Dropped from Google.** All six pages are "Crawled - currently not indexed". On Dec 10 all six were
  "Submitted and indexed". Last crawl: `/slate/` Dec 17, the other five Dec 1. The last day with any
  impressions is Dec 17.
- **Totals:** 140 impressions, 5 clicks, position 20.1. That is 27 impressions and 3 clicks more than
  the Day 28 reading. No keyword-family term has been seen yet.
- **Usage since the move (Dec 8–22, GA4):** 11 page views, 9 sessions, 1 download.
- **No technical fault found.** Live, all six pages answer 200 with their own canonical and no `noindex`,
  the sitemap lists all six, and the old labs addresses answer 308 to the right page.
- **Cause: not known.** The pages were readable and Google chose not to keep them. Two things that might
  matter, neither proven: the address changed on Dec 1 and the hosting on Dec 7, and the five material
  pages share about 60% of their wording with other pages on the site (five-word phrases, counted on a
  build from this day).
- **Nov 12–21 alone** can't be read: Google no longer opens the old property. Its stored total for
  Nov 12–30 is 4 impressions and 1 click.

**Day 28, read 2026-12-10** by the organic readout, pasted as printed; the full readout is in
[readouts/2026-11-12_2026-12-10.md](readouts/2026-11-12_2026-12-10.md). None of the 113 impressions
are in the keyword family: the top queries are "halftone dither effect" (4, position 5) and other
halftone/dither variants. The downloads include any test runs. Nov 12–30 is the old property's
stored reading, since Google no longer lets the readout read it.

**Day 7, read 2026-12-01** from the Vercel dashboard (Last 30 Days, Production) and Search Console:

- **Visitors:** 14, all on three days: Nov 12 (11, launch day, mostly our own testing), Nov 14 (1) and Nov 16 (2). None from Nov 17 to Dec 1, so these totals are also the Day 7 numbers.
- **Page views:** 24 in all: 22 of `/`, 1 of `/downloaded/laser-dither`, 1 of `/downloaded/laser-halftone`.
- **Downloads:** `png_downloaded` 4 events from 2 visitors. 3 are the verification runs above (laser halftone), so 1 is real (laser dither), going by the matching `/downloaded/*` page view.
- **Referrers:** google.com 4 page views, bing.com 1.
- **Search Console, Nov 12–19:** 3 impressions, 1 click, average position 147.
- **Search Console, Nov 12–30:** 4 impressions, 1 click, average position 115. By day: Nov 12, 2 impressions (position 180.5); Nov 14, 1 impression and 1 click (position 79); Nov 28, 1 impression (position 21). The only queries listed are `site:vercel.app free` and `site:vercel.app test`. None are in the keyword family yet.

**Verified live 2026-11-12 (`28068e9`):** a real download on production sent
`png_downloaded {"exportFor":"laser","mode":"halftone"}` (200) **and** a page view of
`/downloaded/laser-halftone` (route `/downloaded/[kind]`, 200). The address bar is unchanged and the
console is clean. **Dashboard confirmed 2026-11-12:** Events → `png_downloaded`, 1 visitor / 3 total,
so custom events are stored on the Pro trial.

**Test traffic to subtract:** those first 3 `png_downloaded` events (and the matching `/downloaded/*`
page views and homepage views) on 2026-11-12 are Claude's verification runs, not real visitors.
Subtract them at the day-7 checkpoint.

## Submit to Search Console (after deploy)

1. ✅ Deployed to production: <https://dither-halftone-generator.vercel.app> (2026-11-12).
2. ✅ Live page checked: no `noindex`, the canonical points at itself, `/sitemap.xml` and `/robots.txt` load.
3. ✅ [Search Console](https://search.google.com/search-console) → URL-prefix property for the production URL (2026-11-12).
4. ✅ Verified with the HTML tag (in the page head, build-tested), 2026-11-12.
5. ✅ `sitemap.xml` submitted, 2026-11-12.
6. ⊘ Request indexing: **"Quota Exceeded" on 2026-11-12** (Search Console's daily per-account limit). The 2026-11-13 retry was never done, and wasn't needed: the page drew its first impressions on 2026-11-12 and Page indexing showed it indexed by 2026-11-26.
7. ✅ Day 0 = **2026-11-12**; checkpoints are in the Status table at the top.
8. ☐ If it lives under a base path on another host (e.g. `labs.beckharrisdesign.com/dither`), add `Sitemap: …/dither/sitemap.xml` to **that host's** root robots.txt (review queue #42).

## Later

- Maybe later: a real, rights-cleared sample photo. Katy keeps the procedural sphere for now (2026-11-12, review queue #40)
- Preset export sizes for screen and print (Instagram, A4…) (review queue #41)
- Colour halftone (CMYK screens at separate angles)

- One landing page per material preset, generated from `presets.json`
- SVG export
- 1-bit PNG encoder, if the export benchmark needs it (review queue #11)
