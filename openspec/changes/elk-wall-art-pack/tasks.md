# Tasks — elk-wall-art-pack

Two PRs (proposal, approved 2026-12-03). PR 1 ships on its own; PR 2 waits on Katy's wall-art
template photos (design decision 8). Tests run with
`./node_modules/.bin/vitest run tests/etsy-listing-kit`; the app runs with `pnpm dev` at
`http://localhost:3000/etsy-listing-kit`.

## 1. User outcomes (from spec scenarios)

From `paid-asset-pack` (edited in `openspec/changes/etsy-listing-kit/`):

- [x] 1.1 **Landing page offers only the pack.** A visitor opening the landing page, with or
  without a `type` in the link, sees six listing images from one design file for $3, with upload
  as the first action. No listing-URL field or free-check wording appears on the page, in its
  title or in its share text. *(PR 1)*
- [x] 1.2 **Visitor uploads a valid design file.** With a type set, a visitor drops a PNG, JPG
  or SVG under 20 MB and sees it accepted, with the preview action available. *(PR 1)*

From `kit-product-types`:

- [x] 1.3 **Seller picks a type.** With no `type` in the link, a seller picks one, sees it
  selected, and the upload turns on with wording for that type. *(PR 2)* *`type-vibe-picker.test.tsx`,
  and on the preview deploy 2026-12-03 (arrow keys move and choose).*
- [x] 1.4 **Link preselects a type.** A seller opening `?type=wall-art` finds Wall art &
  printables already selected and the upload on. *(PR 2)* *Same test file; also `&vibe=` on the
  preview deploy. A cancelled checkout now returns with `type` and `vibe` in the link.*
- [x] 1.5 **Upload waits for a type.** With no type set, an upload attempt takes no file and asks
  the seller to choose what they're selling first. *(PR 2)* *Button and file input disabled;
  paste and drop show "Choose what you're selling first: wall art or embroidery."*
- [x] 1.6 **Print keeps its shape.** For test prints at 2:3, 3:4, 4:5, 11:14 and 1:√2 in portrait
  and landscape, plus 1:1, every wall-art scene shows the whole print within 1% of its ratio.
  *(PR 2)* *`wall-art-scenes.test.ts`, over all 36 real templates in the three vibes.*
- [x] 1.7 **White border stays white.** A test print with a white border keeps that border, at
  its original relative width and not made transparent. *(PR 2)* *Same file: on every template
  the border reads as bright as the mat or sheet beside it, in that room's light.*
- [x] 1.8 **Seller previews the wall-art pack.** A seller with Wall art chosen uploads a print and
  sees six watermarked images labelled with the six wall-art scene names, with price and contents
  stated. *(PR 2)* *Preview deploy 2026-12-03, a 1200×1800 print: six images labelled with the
  wall-art scene names, price panel beside them, ~15s.*
- [x] 1.13 **Seller switches vibe after a preview.** The preview re-renders from the held file,
  every photo scene in the new vibe. *(PR 2)* *Test, plus Japandi → Dark academia on the preview
  deploy: all six rebuilt in ~15s from the held file. A late reply from the earlier room is dropped.*
- [ ] 1.14 **Order keeps its vibe.** The order row stores the vibe; the result page and zip show
  that vibe's scenes. *(PR 2)*
- [x] 1.15 **Unknown vibe is refused** with a plain error and no order. *(PR 2)* *Preview and
  checkout route tests: a wall-art request with no vibe or an unknown one gets a 400 and no order.*
- [ ] 1.9 **Buyer gets six clean wall-art images.** A paid wall-art order's result page and zip
  hold the six clean wall-art images and no hoop images. *(PR 2)*
- [x] 1.10 **Order records its type.** A checkout stores the preview's type on the new
  `elk_orders` row, and the paid order is fulfilled, shown and zipped as that type. *(PR 1)*
- [x] 1.11 **Unknown type is refused.** A preview or checkout request with no type, or one that
  isn't `embroidery` or `wall-art`, is refused with a plain error and creates no order. *(PR 1)*
- [x] 1.12 **Embroidery images match their references.** The embroidery pack from each of 3 test
  designs matches its 18 saved reference images within a mean pixel difference of 1, with no more
  than 0.1% of pixels changed by more than 8 levels. *(PR 1)*

## 2. Prototype shell

- [x] 2.1 N/A. The kit already lives in the hub app (`app/etsy-listing-kit/`,
  `lib/etsy-listing-kit/`); this change extends it in place.

## 3. Implementation

### PR 1 — landing page and product type

- [x] 3.1 **Freeze embroidery first.** Before touching `generator.ts`, render the pack for 3 test
  designs (line art on white, a transparent PNG, a filled colour design) and save the 18 images
  under `tests/etsy-listing-kit/fixtures/reference/`. Add the reference test (mean pixel
  difference ≤ 1). It passes on the unchanged generator. (1.12)
  *Done 2026-12-03:* saved as 256px PNGs (2.3 MB in all). A sensitivity check showed the mean
  alone missed a 43% larger shape in the design (mean 0.91), so the test also fails when more
  than 0.1% of pixels move by more than 8 levels. An unchanged generator moves 0 pixels; a 2px
  change moves 0.26%.
- [x] 3.2 **Migration** `036_elk_orders_product_type.sql`: `product_type text` nullable, checked to
  `embroidery` or `wall-art` (design decision 3). Apply to the hub project after Katy's OK.
  *Applied to the hub project (`ulqdjuiffpazzixnwwso`) 2026-12-03 on Katy's OK. Verified:
  nullable `text` column with the check constraint; the 9 existing orders stay null.*
- [x] 3.3 **Types in config.** `PRODUCT_TYPES`, a `parseProductType` helper that returns null
  for anything unknown, and `PACK_ITEMS` as a map from type to its six items. Unit tests for the
  helper. *Also `AVAILABLE_PRODUCT_TYPES` (embroidery only until PR 2): the routes refuse a known
  type the generator can't build yet, so no one can pay for a wall-art pack before it exists.*
- [x] 3.4 **Generator takes a type.** `generatePack(design, type)`. `embroidery` runs today's
  code unchanged, and any other value throws. The reference test from 3.1 still passes.
- [x] 3.5 **Routes require the type.** `/api/preview` and `/api/checkout` read a `type` form field,
  refuse a missing or unknown one with a plain 400, and checkout passes it to `createOrder`, which
  stores it. Route tests for both refusals and for the stored value. (1.10, 1.11)
- [x] 3.6 **The order is the source of truth.** Fulfillment, `/api/order` and `/api/download`
  read `product_type` from the row and use that type's `PACK_ITEMS`. Rows with null (the evaluation
  path) keep today's behaviour. (1.10)
- [x] 3.7 **Landing page leads with the pack** (Figma 02.1, frame `4:89`). Remove the evaluation
  section and every free-check line from `page.tsx`, including the header note. Change the
  title, description and share text in `layout.tsx`. Use the embroidery hero wording, send
  `type=embroidery` with preview and checkout, and read `?type` while accepting only `embroidery`.
  Rewrite `landing.test.tsx` to check the new hero and the absence of a listing-URL field or
  free-check text. (1.1, 1.2) *The link helper lives in `lib/etsy-listing-kit/upload.ts`
  (`landingProductType`), because a Next page file may only export the page.*
- [x] 3.8 **Reopen the experiment** in `experiments/etsy-listing-kit/README.md`: why it reopened,
  the two PRs, and burst 3's keep-or-close rule from the proposal.

### PR 2 — wall-art scenes

- [x] 3.9 **Wall-art templates, generated once** (design decision 8, amended 2026-12-03). Generate
  front-on empty-frame scenes for 1, 2, 3 and 5 in portrait, landscape and square, plus one wall
  for the size guide, for each launch vibe (decision 11), on a templates page of the change's
  Figma file. Katy approves each against
  the four bars in decision 8. Export to `assets/mockups/wall-art/`; code detects each magenta mat
  window and records it as a rectangle in 2000px space. **Blocks 3.11 onward.**
  *Done 2026-12-03:* Katy passed all three launch sets on Figma page `03` (`10:2`). The approved
  PNGs run through `scripts/etsy-listing-kit/prepare-wall-art-templates.mts` (logic in
  `lib/etsy-listing-kit/wall-art-templates.ts`, tested in `wall-art-templates.test.ts`), which
  writes 39 JPEGs (16 MB) and `manifest.json` with each opening and each size-guide wall's scale
  and free area. Close-ups carry the mat's real grain into the fill rather than noise.
- [x] 3.10 **`placePrint`.** No trim and no knockout: `fit: contain` inside the mat opening,
  normal blend, then the glare layer. Each scene returns the rectangle it placed the print in.
  Ratio and border tests over the test prints. (1.6, 1.7)
  *Done 2026-12-03 ahead of 3.9, in `lib/etsy-listing-kit/wall-art.ts`, against stand-in
  templates (a flat mat with a known opening): 20 tests over all 11 ratios read the output pixels,
  not only the reported rectangle, and fail if the print is stretched 3% or the mat shows through.
  A transparent area prints on white. Outcomes 1.6 and 1.7 stay open until the real scenes run
  through the same checks.* *Real scenes use `mountPrint`, which cuts a bevelled window to the
  print's ratio in the filled mat (or lays it on the sheet) and multiplies the scene's own light
  over it in place of a glare layer; the same checks now pass on all 36 templates (1.6, 1.7).*
- [x] 3.9a **Vibe on the order.** Migration `037_elk_orders_vibe.sql` (`vibe text` nullable; apply
  after Katy's OK), `VIBES` in config with a `parseVibe` helper, `vibe` required on wall-art
  preview and checkout, and fulfillment, `/api/order` and `/api/download` render the stored vibe.
  Route tests. (1.14, 1.15)
  *Done 2026-12-03. 037 applied to the hub project (`ulqdjuiffpazzixnwwso`) on Katy's OK.
  Verified: nullable `text` column with the three-vibe check; the 10 existing orders stay null.
  A stored wall-art order with no vibe renders in Japandi.*
- [x] 3.11 **The six scenes.** Wall, room, close-up (rendered at 2× and cropped to 2000px), size
  guide (frames drawn to scale on the wall photo), print on paper, and the digital-download card
  (drawn in code). Each is 2000px square and under 1 MB, in clean and watermarked versions.
  (1.8, 1.9)
  *Done 2026-12-03 in `lib/etsy-listing-kit/wall-art-pack.ts`. The close-up is its own generated
  template, not a 2× crop (design decision 5 amended). The size guide draws up to three standard
  sizes for the print's ratio (inches, or A-sizes in cm) at true scale on the vibe's wall, toned
  to the room. The digital card states what the buyer gets. A full pack renders in about 2s
  locally. Until 3.13, the page sends the preselected vibe (or `?vibe=`) with `?type=wall-art`.*
  *Katy passed the code-rendered packs, including the new size guide and digital card, on Figma
  page `04 Wall Art Pack — code render (review)` (`27:2`), 2026-12-03.*
- [x] 3.12 **Render time.** Time a wall-art preview from a 20 MB file on a Vercel preview
  deploy. It has to finish well inside the route's 60s limit before 3.13 starts.
  *Timed 2026-12-03 on the PR 696 preview (commit `20a3b269`), wall art, from Chrome:*
  - *A 0.07 MB print: 8.1–8.2s, six images.*
  - *A 3.9 MB JPEG at 7200 × 10800 (24 × 36 in at 300 dpi, the heaviest decode): 10.4–11.5s
    across all three vibes, six images each. Well inside 60s.*
  - *A 17.6 MB JPEG never reaches the route: Vercel refuses any request body over 4.5 MB with
    `413 FUNCTION_PAYLOAD_TOO_LARGE` (plain text), and the page then shows a JSON parse error.
    This already affects embroidery in production, since the page promises 20 MB.*
  *Fixed the same day (Katy: "shrink in browser"): `lib/etsy-listing-kit/shrink.ts` redraws any
  file over 4 MB at a 4000px long side (capped at 16 MP for iOS Safari), keeps PNG transparency,
  turns an opaque PNG to JPEG if needed, and never goes below 2000px; a platform refusal now shows
  a plain message. Retimed on the preview (commit `b86483ea`) through the real page: an 18.8 MB
  7200 × 10800 JPEG was sent as 0.56 MB and showed six images in 13.5s (about 3.4s shrinking,
  10.1s on the server). A 12 MB transparent PNG of pure noise can't get under 4 MB at 2000px and
  gets "That file is too detailed to send" without any request; real artwork compresses far
  better.*
- [x] 3.13 **Type choice on the page** (Figma 02.1, frames `4:8`, `4:35`, `4:62`). Build the two
  cards as a `radiogroup` with arrow keys and nothing preselected. Upload and paste stay off until
  a type is set. `?type=wall-art` preselects. Switching type after a preview re-runs it from the
  held file. Show a small-file warning when the long side is under 2000px. Under the cards, once Wall
  art is picked, a vibe choice with the first vibe preselected; switching re-runs the preview
  (needs a Figma frame first). Component tests for each state. (1.3, 1.4, 1.5, 1.13)
  *Vibe picker frame passed 2026-12-03 (Katy): Figma page `02.2 Proposed — vibe picker` (`31:2`),
  desktop `31:3` and mobile `31:46`. Three cards with a room thumbnail, Japandi preselected, a
  one-line description on desktop (name only at 480), and "Change it any time — your preview
  re-runs in the new room." under them.*
  *Built 2026-12-03: native radios in two fieldsets (one tab stop each, arrow keys from the
  browser), vibe thumbnails in `public/etsy-listing-kit/vibes/`, small-file warning for raster
  wall art under 2000px. The hero line no longer names a type, matching frames `4:8` and `31:3`;
  the drop zone carries the type wording. Mobile layout is styled to `31:46` but not yet seen at
  phone width (left for 4.1).*
- [x] 3.14 **Burst 3 plan.** Rewrite `experiments/etsy-listing-kit/ads/burst3.json` with a wall-art
  ad group landing on `?type=wall-art`, using keywords and max bid from Katy's Keyword Planner
  pull. Still `draft: true`. Starting the run is Katy's call, after this ships.
  *Done early, in PR 1, 2026-12-03:* the plan format holds one ad group, so burst 3 is two
  campaigns, `ads/burst3-wall-art.json` ($20, 7 exact keywords) and `ads/burst3-embroidery.json`
  ($10, 4 exact keywords), both with a $1.40 max CPC. Numbers come from
  `scripts/ads/keyword-research.ts` (Keyword Planner plus past search terms); the reasoning is in
  each plan's `note`.
  *Launched 2026-12-04 (PR 711): both plans set to `draft: false`; wall art cut to $10 at Katy's
  ask ("not made of money"), so burst 3 is $10 per type. Campaigns 24596008703 (wall art) and
  24602237695 (embroidery), running 12-04 to 12-07.*

## 4. QA

- [x] 4.1 **Manual walkthrough per PR** on the Vercel preview: PR 1 with the embroidery flow
  (upload → preview → checkout cancel → back with the file kept); PR 2 with both types, a
  type switch after preview, a portrait, a landscape and a square print, and `?type=wall-art`.
  *PR 1, 2026-12-03:* upload → six-image preview passed on the Vercel preview. Checkout can't run
  there: previews carry no payment keys by design (`deploy-hub.yml`). Katy chose to rely on 4.4's
  live purchase for checkout instead of a local test-mode run.
  *PR 2, 2026-12-03, on the PR 696 preview (commit `609ff70c`), in Chrome:*
  - *Plain link: no type chosen, upload off. Arrow keys move the type choice; picking Wall art
    shows the vibe choice with Japandi selected.*
  - *A 2:3 portrait (Japandi), a 3:2 landscape (Japandi) and a 1:1 square (Woodsy apothecary):
    six 2000px images each, using the matching frame shape. In the portrait close-up the print's
    10px black edge line and cream border both show and its circles stay round, so nothing was
    cropped or stretched.*
  - *Switching vibe after a preview (to Dark academia) re-ran it in the new room. Switching type
    after a preview (to Embroidery) re-ran it as six hoop images and hid the vibe choice.*
  - *`?type=wall-art` loads with Wall art and Japandi selected and the drop zone reading "Drop your
    print here". Choosing a new file clears the old preview.*
  - *A 1200 × 1800 print shows "This file is small, so the close-up may look soft."*
  - *Phone width (480): cards stack, vibe cards show names only, no sideways scroll.*
  - *Small things left as they are: after a new file is chosen, the screen-reader status still
    says "Your 6 preview images are ready." until the next preview; and the small-file warning
    sits under "… looks good. Next: preview your pack."*
- [x] 4.2 **Automated:** the `tests/etsy-listing-kit` suite green, including the reference,
  ratio, border, route and landing tests.
  *2026-12-04 at commit `253cc376` (after the Figma fit): 403 passed, 0 failed locally; the PR's
  Feature tests check is green too.*
- [x] 4.3 **Matches Figma:** screenshots of the built landing page at 1024 and 480, put next to
  the 02.1 frames on a new numbered page for Katy to compare.
  *Placed 2026-12-03 on Figma page `05 Built vs Figma — landing page (QA 4.3)` (`36:2`): the
  built page with no type chosen beside `4:8`, and with Wall art chosen beside `31:3` (1024) and
  `31:46` (480), which replaced `4:35` and `4:62` once the vibe picker was added. Measured
  differences, listed on the page: the 44px headline wraps at 1024 because its column is 712px
  against 797px; content below the hero sits about 84px lower; the drop zone is 218px tall against
  159–183px; and the 480 subhead is 17px against 16px. Waiting on Katy's comparison.*
  *Fixed the same day (Katy: "match Figma"), commits `87826c12` and `58f9861d`: the landing hero
  gets its own 880px width, a 680px subhead column and Figma's line heights (the result and check
  pages keep theirs); the content column is 840px; picker, card, drop-zone and trust spacing
  follow the frames; at phone width the headline is 30px, the subhead 16px, the card gap 10px and
  the drop zone padding 28px. Measured on the preview at 1024: the headline holds one line and
  every section sits within 1–2px of its place in `4:8` and `31:3`; the 1024 captures on page 05
  are the after-fix build. The 480 row there still shows the build from before the fix: the
  Chrome window stopped resizing below 1024, so the phone-width values are set from `31:46` but
  not yet re-measured.*
  *480 measured the same day through a 23-hour Vercel share link (Katy's OK): the subhead wrapped
  to three lines in a 432px column, putting everything below it 22px low. Commit `76b0d964` gives
  the landing hero 20px side padding on phones (Figma's 440px column); re-measured on that preview,
  every section sits within 1–3px of `31:46` (page 1099 against 1096). The 480 row on page 05 is now
  the after-fix build. One small difference left: the "For Etsy sellers" pill is 8px wider (0.5px
  letter spacing).*
  *Pill matched the same day (Katy: "match Figma"): commit `e88fa850` drops the letter spacing,
  so the pill is 143px at 1024 and 480, in the frames' place. All three rows on page 05 were
  recaptured at that commit.*
  *Katy compared page 05 and approved it 2026-12-04 ("Yes, tick 4.3").*
- [~] 4.4 **One live purchase per type** (Katy, after each PR merges), in a browser without the
  analytics opt-out, to confirm the order row's `product_type`, the email, the zip and the Ads
  purchase tag. Refund afterwards.
  *Skipped as a gate for PR 2, 2026-12-04 (Katy: "skip 4.4 -- I can just purchase live bc my
  incognito browser doesn't have any cc info saved"; then: "I can't check out in incognito
  windows"). No live test purchase for wall art: the first wall-art order will come from burst 3.
  Checkout and fulfillment are shared with embroidery, which PR 1's live purchase verified; the
  wall-art `product_type`, scenes and zip are covered by the `tests/etsy-listing-kit` suite (4.2).*
