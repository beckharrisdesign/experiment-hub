## Context

One new page inside the Etsy Listing Kit, at `/etsy-listing-kit/etsy-photo-size`, served as
`listingkit.beckharrisdesign.com/etsy-photo-size`. `middleware.ts` already rewrites any path on
the kit's host under `/etsy-listing-kit`, so no routing change is needed.

What the repo already gives the page:

- **Product type from the link.** `landingProductType()` in `lib/etsy-listing-kit/upload.ts`
  reads `?type=` and accepts `embroidery` and `wall-art` (`AVAILABLE_PRODUCT_TYPES`). The kit
  starts with nothing picked otherwise.
- **Ad tags.** `attributionFromLocation()` in `lib/etsy-listing-kit/analytics.ts` keeps the
  visit's tags in sessionStorage under `elk_attribution` and the checkout form passes them to
  the order (`utm_*`, `click_id`, `landing_path`). The page only has to call it on arrival.
- **Events.** `EVENTS` in the same file is a closed list; `createExperimentTracker` drops
  anything not in it. `kit_cta_click` already exists with placements `hero_skip`,
  `report_offer`, `kit_box`.
- **Output.** `PACK_IMAGE_PX = 2000`, six square images per type (`lib/etsy-listing-kit/config.ts`).
- **Search files.** `ELK_SEARCH.pages` in `lib/search-files.ts` lists only `/`. The page is
  added there, and taken out again if it closes.
- **Ad plans.** `planSchema` / `checkPlan` in `lib/google-ads/plan.ts`. A plan with
  `draft: true` can't become a campaign.
- **The kit's look.** `app/etsy-listing-kit/elk.module.css`: Fraunces headings, Inter body,
  terracotta `#b24a2e`. The kit doesn't use MVDS components beyond its Button
  (`elk-wall-art-pack` decision 1).

## Goals / Non-Goals

**Goals:**

- Answer the search query in the first screen, with every figure traceable to an Etsy page.
- Measure who arrives (seller type) as well as whether they go on, so a zero in the readout
  says which step lost them.
- Keep the page part of the kit's funnel: same events, same ad tags, same orders table.

**Non-Goals:**

- A photo checker or resizer (proposal, Not doing).
- Any change to the kit's landing page, output, price or checkout.
- Organic search results as part of burst 4's decision.

## User flow / IA

```
Google ad (exact match, photo-size cluster) or organic result
  → /etsy-photo-size            photo_size_view; ad tags stored
      1 · Answer                headline + 4 rows + "Sources read <date>"
      2 · What are you listing? seller_type_picked
          ├─ Prints or wall art ─→ kit offer ─→ button ─→ /?type=wall-art   kit_cta_click
          ├─ Embroidery ─────────→ kit offer ─→ button ─→ /?type=embroidery kit_cta_click
          └─ Something I photograph → "This kit isn't for you" line (no price)
      3 · Sources               both Etsy pages, where they disagree, other sizes in one line
  → kit (existing): upload_started → preview_viewed → checkout_started → order
```

- The offer's button opens the kit in the same tab, so sessionStorage (and the ad tags) carry.
- The choice can be changed. Picking again replaces the offer or the line and sends another
  `seller_type_picked`; the readout counts the first pick per session.
- The page reads fine with no choice made: sections 1 and 3 are the answer for everyone.

## Visual design / Figma

| Item                | Value |
| ------------------- | ----- |
| Primary file URL    | [elk-photo-size-page](https://www.figma.com/design/jMFJrtdj2IEh8EA9xlirPz/elk-photo-size-page) |
| As-is frame(s)      | **Not drawn yet.** The file has only `02 Proposed` (checked 2026-12-15). The page is new, so the as-is is where these visitors land today: the kit landing page at `/`. To add before this design is approved: page `01 Current state` with a screenshot of the live landing at 1280 and 375, as `elk-listing-copilot` did. |
| Proposed frame(s)   | Page `02 Proposed` (round 02, rough, proposal time, 2026-12-07): `Desktop · 1280` (`2:177`), `Phone · 375` (`2:242`), `Review notes` (`2:307`). Local components `Answer row` (`2:3`) and `Choice chip` (`2:8`). Fold markers at 800 and 667. |
| Libraries / version | MVDS Button only, themed terracotta; rows and choices are local components. Values copied from `elk.module.css` (`elk-wall-art-pack` decision 1). |
| Code Connect        | N/A. The kit's markup is local CSS modules; MVDS doesn't use Code Connect. |
| Breakpoints         | S · 480px and below (drawn at 375): one column, choices wrap to two lines, all four answer rows above 667px. L · 1024px and up (drawn at 1280): one 760px column centred, choices on one line, answer card above 800px. |
| Status              | Round 02 is rough. Copy issues for round 03 are under Decisions 3 and 4. |

## Decisions

1. **One column, answer first, offer second.** The query is a question, so the page opens with
   the answer. The offer sits below the fold on purpose: no price in the first screen, so the
   page doesn't read as an ad for a mockup tool to the majority it can't serve.

2. **Figures come from Etsy, dated, and are re-read on build day.** The help article, read
   2026-12-15 (stored copy from 2026-12-14), says:
   - "at least 2000 pixels" in width and height;
   - the first photo "at least 635 pixels" and "horizontal (landscape) or square";
   - file types .jpg, .gif, .png, .svg or .heic (no animated gif, no transparent png);
   - "Images larger than 1MB in file size may not finish uploading";
   - "Avoid square crops", and leave a border so thumbnails crop to square, portrait and
     landscape.

   The 2023 announcement adds 2000px on the shortest side and 72 PPI. The page's "Sources read"
   date is the build-day reading, and a test pins each row to its source URL so a link can't
   drift away from its figure.

3. **The kit offer names both types.** Round 02's offer heading says "from your print file" for
   both choices. Round 03 words it per choice: "from your print file" for prints, "from your
   embroidery design" for embroidery, since the button already presets the type.

4. **The kit's square output is stated, not hidden.** The help article says to avoid square
   crops; the kit makes 2000 × 2000 squares. The offer already says "square". Task 3.8 runs one
   real kit image through Etsy's square, portrait and landscape thumbnail crops. If the
   landscape crop cuts the design, the offer adds one line saying so.

5. **Ad settings (proposal open questions 3–5), recommended:**
   - **Description names who it's for** ("For print and embroidery sellers"). It costs some
     clicks, and that's the point: a photographer's click spends budget the readout can't use.
   - **Max CPC $0.80.** The top of the low top-of-page range ($0.28–0.80) on the cluster, under
     the proposal's $1.00 ceiling, so $10 buys at least 12 clicks if the bid holds.
   - **14 days at about $0.70 a day.** The longer run gives the search volume (1,000–2,000 a
     month) time to show, and the rule's first threshold is 10 clicks.

   These are the plan's draft values. Katy sets them when she says to launch.

6. **Open: burst 4 or the copilot's stranger read.** `elk-listing-copilot` (approved
   2026-12-10) reads its stranger rule "at the next ad burst". This page was proposed
   2026-12-07, before that. The two can't share one $10 burst cleanly: the photo-size page
   sends visitors to the kit, not the copilot, and the copilot stays unlinked until its PR 2.
   - **Recommended:** run burst 4 as proposed, on this page. The copilot's honesty run (tasks
     K.1, K.2, 3.11) isn't done, so the copilot isn't ready for strangers yet anyway; its
     stranger read moves to burst 5.
   - Later, the "Something I photograph" branch is the natural place to offer the copilot, since
     it reads any product photo. That is a follow-up after the copilot's rule is read, not part
     of this change.

   Katy decides this when she approves the PR.

7. **Event names follow the kit's list.** `photo_size_view`, `seller_type_picked`
   (`seller_type`: `prints` | `embroidery` | `photographed`) and `kit_cta_click` with
   `placement: 'photo_size'` and `product_type`. `docs/ANALYTICS_PLAN.md` gets the three rows.

## Risks / Trade-offs

- **Most visitors can't use the kit.** Expected, and measured by `seller_type_picked`. A low
  print/embroidery share closes the page for ads without saying anything about the kit.
- **The query was off-target before.** Phrase match in test1 and burst 2 spent on "etsy listing
  photo size" against the kit's landing page. This time the page answers it, so a click that
  doesn't convert still got what it searched for.
- **Etsy changes its numbers.** The page shows the date it read them. A changed figure means a
  page edit and a new date, not a silent mismatch.
- **Ten clicks is a small sample.** The rule reads reach (clicks for $10) firmly and pull
  (clicks to the kit, uploads) only as a direction, as the proposal says.
- **The page outlives the burst in search.** If it closes, noindex and the sitemap change take
  it out; until then it may draw organic visits, which the readout reports but doesn't decide on.
