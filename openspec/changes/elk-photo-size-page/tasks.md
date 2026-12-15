# Tasks — elk-photo-size-page

One PR for the page, its events and the burst 4 plan as a draft. Launching burst 4 and reading
it are Katy's steps (§5). Tests run with `./node_modules/.bin/vitest run tests/etsy-listing-kit`;
the app runs with `pnpm dev` at `http://localhost:3000/etsy-listing-kit/etsy-photo-size`.

## 0. Before apply

- [ ] 0.1 **Katy approves proposal, spec and design** (this PR), including design decision 6
  (burst 4 on this page; the copilot's stranger read moves to burst 5) and the ad settings in
  decision 5.
- [ ] 0.2 **Figma as-is.** Add page `01 Current state` to the change's file: screenshots of the
  live kit landing at 1280 and 375. Record the node IDs in design.md.
- [ ] 0.3 **Figma round 03.** Per-type offer heading (decision 3), and the crop line if 3.8 needs
  it. Update the Visual design table.

## 1. User outcomes (from spec scenarios)

- [ ] 1.1 **The answer shows above the fold.** A visitor on a 375×667 phone or a 1280×800
  desktop sees the headline, the sources date and all four answer rows without scrolling.
- [ ] 1.2 **Each figure links its source.** Every answer row's link opens the Etsy page that
  states that figure, and the sources section shows both pages side by side.
- [ ] 1.3 **Where Etsy disagrees is named.** The visitor sees that the help article says to
  avoid square crops while Shop Home shows listings square, with both sources named.
- [ ] 1.4 **A print or embroidery seller sees the offer.** Picking Prints or wall art, or
  Embroidery, shows the $3 offer, what it makes, that it needs the design file on the next
  page, and one button.
- [ ] 1.5 **A seller who photographs their product is told plainly.** Picking Something I
  photograph shows no price, only the line that the kit isn't for them.
- [ ] 1.6 **The kit opens with the type picked.** The button opens the kit in the same tab with
  Wall art & printables or Embroidery already chosen.
- [ ] 1.7 **The ad's tags reach the order.** An order started after landing on
  `/etsy-photo-size?utm_campaign=x&gclid=y` records `utm_campaign=x`, `click_id=y` and
  `landing_path=/etsy-photo-size`.
- [ ] 1.8 **The page's events reach GA4.** `photo_size_view`, `seller_type_picked` and
  `kit_cta_click` (placement `photo_size`) fire in order with the kit's `experiment_slug`.
- [ ] 1.9 **The burst 4 plan is a checked draft.** The plan check's only problem with
  `burst4-photo-size.json` is that it is a draft.
- [ ] 1.10 **A closed page leaves search.** Closing the page sets `noindex` and removes it from
  the kit's sitemap.

## 2. Prototype shell

- [ ] 2.1 N/A. The page lives in the hub app under `app/etsy-listing-kit/`, like the copilot. No
  `experiments/etsy-listing-kit/prototype/` and no new port.

## 3. Implementation

Test-first: each item's test is written and failing before the code.

- [ ] 3.1 **Figures as data.** `lib/etsy-listing-kit/photo-size.ts`: the four answer rows, each
  with its text and source URL, the two source cards, the disagreement line, the other-sizes
  line and `SOURCES_READ_ON`. Re-read both Etsy pages on build day and set the date. Test: every
  row has a source that is one of the two Etsy URLs (1.2).
- [ ] 3.2 **The page.** `app/etsy-listing-kit/etsy-photo-size/page.tsx` (client component for
  the choice) and its CSS module from `elk.module.css` values: sections 1–3 per Figma round 02/03,
  `metadata` title "Etsy listing photo size: 2000px on the shortest side" and a description.
  Test: headline, four rows, date, disagreement block (1.1, 1.3).
- [ ] 3.3 **The choice and the offer.** Three choices; the offer for `prints` and `embroidery`
  with the per-type heading; the plain line for `photographed`; no price before a pick. Test
  (1.4, 1.5).
- [ ] 3.4 **The button.** Same-tab link to the kit root with `?type=wall-art` or
  `?type=embroidery`. On the kit host that is `/?type=…`; on the hub it is
  `/etsy-listing-kit?type=…`. Test the link for both hosts (1.6).
- [ ] 3.5 **Ad tags on arrival.** Call `attributionFromLocation()` on mount so the tags land in
  `elk_attribution` with `landing_path=/etsy-photo-size`. Test: land with `utm_campaign` and
  `gclid`, follow the button, start checkout, and assert the order row (1.7).
- [ ] 3.6 **Events.** Add `photo_size_view` and `seller_type_picked` to `EVENTS`, add
  `photo_size` to the `kit_cta_click` placements, fire all three from the page with
  `attributionFromLocation()` props on the view, and add the rows to `docs/ANALYTICS_PLAN.md`.
  Test the order and props (1.8).
- [ ] 3.7 **Search files.** Add `https://${ELK_HOST}/etsy-photo-size` to `ELK_SEARCH.pages`, and
  a `PHOTO_SIZE_PAGE_OPEN` flag in the kit config that, when false, drops it from the sitemap and
  makes the page's metadata `noindex`. Test both states (1.10).
- [ ] 3.8 **Crop check.** Run one real wall-art kit image through square, 4:3 landscape and 3:4
  portrait centre crops (sharp, a script under `scripts/`), save the three crops under
  `experiments/etsy-listing-kit/photo-size/`, and record in design.md decision 4 whether the
  landscape crop cuts the design. Add the offer's crop line only if it does.
- [ ] 3.9 **Burst 4 plan.** `experiments/etsy-listing-kit/ads/burst4-photo-size.json`:
  `"draft": true`; landing `https://listingkit.beckharrisdesign.com/etsy-photo-size` with no
  tags; EXACT keywords from the proposal's cluster (`etsy listing photo size`, `etsy photo size`,
  `etsy image size`, `etsy photo dimensions`, `etsy thumbnail size`, `etsy listing image size`,
  `best size for etsy listing photos`); burst 3's negatives plus `banner`, `logo`, `profile`,
  `cover`; `maxCpcUsd` 0.80, `totalBudgetUsd` 10, `days` 14; the decision rule in `note`.
  Test with `checkPlan` (1.9).
- [ ] 3.10 **README.** A "Burst 4: photo-size page" section in `experiments/etsy-listing-kit/README.md`
  with the page, the plan and the decision rule, and a line under the copilot's decision rules
  that its stranger read moved to burst 5 (if Katy approves decision 6).

## 4. QA

- [ ] 4.1 **Manual walkthrough** on `pnpm dev` and on the Vercel preview, at 375×667 and
  1280×800: the answer above the fold, each source link, each choice, the button into the kit
  with the type picked, and the events in GA4 DebugView.
- [ ] 4.2 **Automated smoke:** `./node_modules/.bin/vitest run tests/etsy-listing-kit` passes,
  including the new `photo-size-page.test.tsx` and `photo-size-attribution.test.ts`.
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
