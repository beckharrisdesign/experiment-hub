# Tasks — elk-photo-size-page

One PR for the page, its events and the burst 4 plan as a draft. Launching burst 4 and reading
it are Katy's steps (§5). Tests run with `./node_modules/.bin/vitest run tests/etsy-listing-kit`;
the app runs with `pnpm dev` at `http://localhost:3000/etsy-listing-kit/etsy-photo-size`.

## 0. Before apply

- [x] 0.1 **Katy approves proposal, spec and design** (this PR), including design decision 6
  (burst 4 on this page; the copilot's stranger read moves to burst 5) and the ad settings in
  decision 5.
  - 2026-12-16: Katy approved in chat 2026-12-16: "Approve, burst 4 here". Proposal, spec and
    design approved as written; decision 6 resolved: burst 4 on this page, the copilot's stranger
    read → burst 5 (recorded in design.md decision 6 and `elk-listing-copilot` proposal + task
    3.16, this PR). Decision 5's ad settings stay draft values Katy sets at launch (§5).
- [~] 0.2 **Figma as-is.** Add page `01 Current state` to the change's file: screenshots of the
  live kit landing at 1280 and 375. Record the node IDs in design.md.
  - 2026-12-16: page `01 Current state` (`5:42`) added with `As-is · Desktop 1280 · Landing`
    (`5:43`) and `As-is · Phone 375 · Landing` (`5:44`), node IDs in design.md. **Remains:** these
    are the kit landing rendered from main's code under `next dev`, not live captures: the live
    host wasn't reachable from the agent session. Recapture from production if a live record is
    wanted.
- [x] 0.3 **Figma round 03.** Per-type offer heading (decision 3), and the crop line if 3.8 needs
  it. Update the Visual design table.
  - 2026-12-16: page `03 Proposed` (`6:2`): desktop with prints picked (`6:3`), phone with
    embroidery picked and its own heading (`6:48`), review notes (`6:93`). No crop line: 3.8 found
    none needed. Visual design table updated.

## 1. User outcomes (from spec scenarios)

- [x] 1.1 **The answer shows above the fold.** A visitor on a 375×667 phone or a 1280×800
  desktop sees the headline, the sources date and all four answer rows without scrolling.
  - 2026-12-16 (`db1e4fd`): Playwright on local `next dev`: the fourth row ends at 516px of 667
    at 375 × 667 and 532px of 800 at 1280 × 800, headline and date above it, no `$` on the page
    before a pick. Test `The answer shows first` in `photo-size-page.test.tsx`.
- [x] 1.2 **Each figure links its source.** Every answer row's link opens the Etsy page that
  states that figure, and the sources section shows both pages side by side.
  - 2026-12-16 (`db1e4fd`): tests `links each row to the Etsy page that states it`, `Sources ›
    lists both Etsy pages side by side`, and `pin each figure to the page that states it`
    (`photo-size.test.ts`). The links weren't opened: Etsy is outside the agent's network.
- [x] 1.3 **Where Etsy disagrees is named.** The visitor sees that the help article says to
  avoid square crops while Shop Home shows listings square, with both sources named.
  - 2026-12-16 (`db1e4fd`): test `names where Etsy's pages disagree, with both sources`.
- [x] 1.4 **A print or embroidery seller sees the offer.** Picking Prints or wall art, or
  Embroidery, shows the $3 offer, what it makes, that it needs the design file on the next
  page, and one button.
  - 2026-12-16 (`db1e4fd`): test `shows the $3 offer for …` (both types).
- [x] 1.5 **A seller who photographs their product is told plainly.** Picking Something I
  photograph shows no price, only the line that the kit isn't for them.
  - 2026-12-16 (`db1e4fd`): test `tells a seller who photographs their product plainly, with no
    price`.
- [x] 1.6 **The kit opens with the type picked.** The button opens the kit in the same tab with
  Wall art & printables or Embroidery already chosen.
  - 2026-12-16 (`db1e4fd`): tests `kitHref` (both hosts) and the offer's same-tab link; Playwright
    on local `next dev` followed the button to `/etsy-listing-kit?type=wall-art` with Wall art &
    printables checked, at both sizes. The kit-host form (`/?type=…`) is unit-tested only.
- [x] 1.7 **The ad's tags reach the order.** An order started after landing on
  `/etsy-photo-size?utm_campaign=x&gclid=y` records `utm_campaign=x`, `click_id=y` and
  `landing_path=/etsy-photo-size`.
  - 2026-12-16 (`db1e4fd`): test `records utm_campaign, click_id and landing_path from the
    photo-size page` (`photo-size-attribution.test.ts`): real checkout route and `createOrder`,
    only Stripe and the database client replaced.
- [x] 1.8 **The page's events reach GA4.** `photo_size_view`, `seller_type_picked` and
  `kit_cta_click` (placement `photo_size`) fire in order with the kit's `experiment_slug`.
  - 2026-12-16 (`db1e4fd`): test `fire in order, each with the kit's experiment_slug and the ad's
    tags`, through the real tracker to the GA transport. Not yet seen in GA4 DebugView (4.1).
- [x] 1.9 **The burst 4 plan is a checked draft.** The plan check's only problem with
  `burst4-photo-size.json` is that it is a draft.
  - 2026-12-16 (`7aea562`): test `has no problem in the plan check except that it is a draft`.
- [x] 1.10 **A closed page leaves search.** Closing the page sets `noindex` and removes it from
  the kit's sitemap.
  - 2026-12-16 (`db1e4fd`): tests under `PHOTO_SIZE_PAGE_OPEN` cover both states (sitemap and
    `noindex`). Production check is 5.3, if it closes.

## 2. Prototype shell

- [x] 2.1 N/A. The page lives in the hub app under `app/etsy-listing-kit/`, like the copilot. No
  `experiments/etsy-listing-kit/prototype/` and no new port.
  - 2026-12-16: N/A as written; the page is `app/etsy-listing-kit/etsy-photo-size/`.

## 3. Implementation

Test-first: each item's test is written and failing before the code.

- [~] 3.1 **Figures as data.** `lib/etsy-listing-kit/photo-size.ts`: the four answer rows, each
  with its text and source URL, the two source cards, the disagreement line, the other-sizes
  line and `SOURCES_READ_ON`. Re-read both Etsy pages on build day and set the date. Test: every
  row has a source that is one of the two Etsy URLs (1.2).
  - 2026-12-16 (`db1e4fd`): `lib/etsy-listing-kit/photo-size.ts` with the rows, sources,
    disagreement, other sizes and `SOURCES_READ_ON`; test `each link to one of the two Etsy
    pages`. **Remains:** the build-day re-read. help.etsy.com and community.etsy.com are outside
    the agent's network, so the date is the 2026-12-15 reading (design decision 2). Re-read both
    pages; if a figure changed, edit the row and the date.
- [x] 3.2 **The page.** `app/etsy-listing-kit/etsy-photo-size/page.tsx` (client component for
  the choice) and its CSS module from `elk.module.css` values: sections 1–3 per Figma round 02/03,
  `metadata` title "Etsy listing photo size: 2000px on the shortest side" and a description.
  Test: headline, four rows, date, disagreement block (1.1, 1.3).
  - 2026-12-16 (`db1e4fd`): `page.tsx` (server, exports the metadata) with `seller-choice.tsx`
    (client) and `photo-size.module.css`. The page sets its own canonical, since the kit layout's
    points at `/`.
- [x] 3.3 **The choice and the offer.** Three choices; the offer for `prints` and `embroidery`
  with the per-type heading; the plain line for `photographed`; no price before a pick. Test
  (1.4, 1.5).
  - 2026-12-16 (`db1e4fd`): native radios in a `radiogroup`; tests under `What are you listing?`.
- [x] 3.4 **The button.** Same-tab link to the kit root with `?type=wall-art` or
  `?type=embroidery`. On the kit host that is `/?type=…`; on the hub it is
  `/etsy-listing-kit?type=…`. Test the link for both hosts (1.6).
  - 2026-12-16 (`db1e4fd`): `kitHref()`; test `kitHref`.
- [x] 3.5 **Ad tags on arrival.** Call `attributionFromLocation()` on mount so the tags land in
  `elk_attribution` with `landing_path=/etsy-photo-size`. Test: land with `utm_campaign` and
  `gclid`, follow the button, start checkout, and assert the order row (1.7).
  - 2026-12-16 (`db1e4fd`): `attributionFromLocation()` runs on mount with `photo_size_view`; test
    in `photo-size-attribution.test.ts`.
- [x] 3.6 **Events.** Add `photo_size_view` and `seller_type_picked` to `EVENTS`, add
  `photo_size` to the `kit_cta_click` placements, fire all three from the page with
  `attributionFromLocation()` props on the view, and add the rows to `docs/ANALYTICS_PLAN.md`.
  Test the order and props (1.8).
  - 2026-12-16 (`db1e4fd`): `EVENTS`, the `kit_cta_click` placement note and three rows in
    `docs/ANALYTICS_PLAN.md`. All three events carry the ad's tags (the spec asks for them on each).
- [x] 3.7 **Search files.** Add `https://${ELK_HOST}/etsy-photo-size` to `ELK_SEARCH.pages`, and
  a `PHOTO_SIZE_PAGE_OPEN` flag in the kit config that, when false, drops it from the sitemap and
  makes the page's metadata `noindex`. Test both states (1.10).
  - 2026-12-16 (`db1e4fd`): `PHOTO_SIZE_PAGE_OPEN` in `config.ts`, `elkSearchPages()` in
    `lib/search-files.ts`, `photoSizeMetadata()`; `tests/lib/search-files.test.ts` updated.
- [x] 3.8 **Crop check.** Run one real wall-art kit image through square, 4:3 landscape and 3:4
  portrait centre crops (sharp, a script under `scripts/`), save the three crops under
  `experiments/etsy-listing-kit/photo-size/`, and record in design.md decision 4 whether the
  landscape crop cuts the design. Add the offer's crop line only if it does.
  - 2026-12-16 (`7aea562`): `scripts/etsy-listing-kit/photo-size-crops.mts`; 108 crops (3 vibes ×
    4 photo scenes × 3 print ratios × 3 crops), none cuts the print, so no crop line. Recorded in
    design.md decision 4. The print is a test design drawn by the script; the scenes are the kit's
    real templates and code.
- [x] 3.9 **Burst 4 plan.** `experiments/etsy-listing-kit/ads/burst4-photo-size.json`:
  `"draft": true`; landing `https://listingkit.beckharrisdesign.com/etsy-photo-size` with no
  tags; EXACT keywords from the proposal's cluster (`etsy listing photo size`, `etsy photo size`,
  `etsy image size`, `etsy photo dimensions`, `etsy thumbnail size`, `etsy listing image size`,
  `best size for etsy listing photos`); burst 3's negatives plus `banner`, `logo`, `profile`,
  `cover`; `maxCpcUsd` 0.80, `totalBudgetUsd` 10, `days` 14; the decision rule in `note`.
  Test with `checkPlan` (1.9).
  - 2026-12-16 (`7aea562`): as listed, except burst 3's `size` negative is dropped: it would
    block every keyword (test `blocks none of its own keywords with a negative`). The page's
    57-character headline can't fit one 30-character ad headline and the plan has no pinning, so
    headlines 1–3 split it.
- [x] 3.10 **README.** A "Burst 4: photo-size page" section in `experiments/etsy-listing-kit/README.md`
  with the page, the plan and the decision rule, and a line under the copilot's decision rules
  that its stranger read moved to burst 5 (if Katy approves decision 6).
  - 2026-12-16: "Burst 4: photo-size page" section and the copilot's burst 5 line (this PR).

## 4. QA

- [~] 4.1 **Manual walkthrough** on `pnpm dev` and on the Vercel preview, at 375×667 and
  1280×800: the answer above the fold, each source link, each choice, the button into the kit
  with the type picked, and the events in GA4 DebugView.
  - 2026-12-16: on local `next dev` with Playwright at 375 × 667 and 1280 × 800: answer above the
    fold, all three choices, the button into the kit with the type picked and the ad's tags in
    `elk_attribution`. **Remains:** the Vercel preview, opening the source links (Etsy is
    outside the agent's network), and the events in GA4 DebugView.
- [x] 4.2 **Automated smoke:** `./node_modules/.bin/vitest run tests/etsy-listing-kit` passes,
  including the new `photo-size-page.test.tsx` and `photo-size-attribution.test.ts`.
  - 2026-12-16 (`7aea562`): 45 files, 551 tests pass, 30 of them the new `photo-size.test.ts`,
    `photo-size-page.test.tsx` and `photo-size-attribution.test.ts`; `tests/lib/search-files.test.ts`
    and `tests/google-ads-service.test.ts` pass too. `eslint` clean on the changed files; `tsc`
    reports no errors in them (its existing errors are in other suites).
- [ ] 4.3 **Live check** after merge: `listingkit.beckharrisdesign.com/etsy-photo-size` loads,
  shows the build-day date, and appears in `/sitemap.xml`.

## 5. Burst 4 (Katy)

- [ ] 5.1 **Launch.** Katy says go; set `"draft": false` and run
  `op run --env-file=.env.local -- pnpm tsx scripts/ads/create.ts etsy-listing-kit burst4-photo-size`
  then `start.ts`. The bid isn't raised mid-burst.
- [ ] 5.2 **Readout** at the end of the run: clicks and cost, impression share lost to rank and
  to budget, `seller_type_picked` by type, `kit_cta_click`, `upload_started` and stranger orders
  from burst 4's sessions. Apply the proposal's decision rule and write the result in the
  README.
- [ ] 5.3 **If closed:** set `PHOTO_SIZE_PAGE_OPEN` to false, check `noindex` and the sitemap on
  production.
