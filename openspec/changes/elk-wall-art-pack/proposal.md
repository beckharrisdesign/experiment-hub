## Human anchor

> "the free check won't work - only the kit builder. And the kit builder is still focused on
> embroidery. what do we need to plan out to fix that? then yes we'll test the $3 pack"
> (founder, 2026-12-03) … "Wall art & printables" (founder, 2026-12-03, choosing the second
> product type)

## Outcomes

- **Who:** Etsy sellers of wall art and printables who have a finished design file and need
  listing photos of it framed and hung. W&H's own "printables" are embroidery patterns, not
  wall art, so there is no in-house test shop yet (see open question 5).
- **Job:** Upload one print file, pick "Wall art & printables", and get six 2000px listing
  images of that print in frame and room scenes, for $3 one-time, the same way an embroidery
  seller gets six hoop scenes today.
- **Done when:**
  - The landing page asks "What are you selling?" with two choices, Wall art & printables and
    Embroidery. Upload stays disabled until one is chosen, or set by the link
    (`?type=wall-art`, `?type=embroidery`).
  - For test prints at 2:3, 3:4, 4:5, 11:14 and 1:√2, in portrait, landscape and square, the
    wall-art preview shows six watermarked scenes. In each, the placed print's ratio is within
    1% of the file's, nothing is cropped, and a white border in the file stays white.
  - Paying $3 delivers the six clean wall-art images through the existing checkout, email,
    result page and zip.
  - The product type travels with the order: preview and checkout both send it and refuse a
    missing or unknown one, `elk_orders.product_type` stores it, and fulfillment, the result
    page and the zip read it from there.
  - The landing page has no listing-URL field and no free-check wording anywhere, page title and
    share text included.
  - Embroidery output doesn't change. Reference images are saved for 3 test designs × 6 scenes
    before the change, and afterwards each one matches within a mean pixel difference of 1.
- **Decision rule after burst 3:** the kit stays open for a type if its ad group brings at least
  one stranger's paid order, or at least 5 upload starts from ad clicks. Otherwise that type
  closes again, and the README says why.
- **Not doing:**
  - No product types beyond these two.
  - No sets of 2–3 prints (gallery walls). One print file per pack.
  - No angled room shots. Every template is photographed front-on, because the generator can't
    warp a print to a perspective without a new library.
  - No change to the price or to checkout.
  - No AI generation inside the kit. Scenes are fixed photo templates, like the hoops, and the
  print is always placed by code, never by a model. *(Amended 2026-12-03, Katy: the templates
  themselves are generated once with an image model and approved in Figma, instead of being
  photographed. See design decision 8.)*
  - No ad spend inside this change. Burst 3 is planned in `experiments/etsy-listing-kit/ads/`
    and starts after this ships. The current `burst3.json` draft (embroidery keywords only) is
    superseded and gets a wall-art ad group.
  - The free listing check's code stays in place. This change only takes it off the landing
    page.

## Why

The August test (`etsy-listing-kit-test1`, 2026-08-07→16) sent 30 clicks at 3.09% CTR on
Etsy-listing keywords and got no orders. The read at the time was that visitors bounced once
the page said embroidery. The August 30 pivot answered that with the free listing check, but
the check still can't evaluate a stranger's listing: there is no Etsy API key in production,
so it only works on two W&H fixture listings. Burst 2 (2026-12-01→03) went back to the $3 pack
with test1's nine keywords, six of them general Etsy-seller terms, and paid $5.77 for its one
click, which says nothing either way.

So the pack is still the offer, and embroidery is still too narrow to buy traffic for. Wall art
and printables need framed and in-room photos for every listing, so it may be a larger group of
sellers, but nothing in the repo measures that yet: the only wall-art data is buyer-side eRank
searches. It is also a crowded corner. Free and cheap frame mockups are everywhere, while hoop
mockups are rare, so the $3 pack has to beat free here, not just exist. The Keyword Planner pull
for burst 3 (`wall art mockup`, `frame mockup`, `printable mockup` against `embroidery mockup`)
records volume and bids before design.md is written. Adding the type is a second scene set inside the
generator the kit already has, not a new product.

## What changes

- **The generator takes a product type.** Embroidery keeps its six hoop scenes. Wall art gets
  six of its own, drawn roughly in Figma round 02:
  1. framed on a wall
  2. in a room
  3. a close-up of the frame corner
  4. a size guide, one frame shown at 5×7 through 24×36 beside furniture
  5. the print on paper on a desk
  6. a "digital download, no frame or print shipped" card
- **Placing a print is different from placing a hoop design.** Embroidery trims the file, knocks
  out white, shrinks it to 1600px and multiply-blends it onto fabric. A print gets none of that:
  no trim, no knockout, its ratio kept, fitted to the mat opening, normal blend, a glare layer
  over it, and rendered at the full 2000px so the close-up stays sharp. At least one scene keeps
  the print's true color.
- **The landing page leads with the pack.** One page with the type choice above the upload, and
  a link per type so each ad group lands on its own type.
- **Orders record the product type** (`elk_orders`), next to the UTM and click id they already
  carry.

**Two PRs** (approved by Katy, 2026-12-03):

1. **Landing page and product type.** Lead with the pack, take the free check off the page, add
   the type link and `elk_orders.product_type`, and carry the type through preview, checkout,
   fulfillment, result and zip. Embroidery is the only type offered, so this ships on its own.
2. **Wall-art scenes.** The second placement path, the six scenes and their templates, and the
   Wall art & printables choice on the page.

## Capabilities

### New Capabilities

- `kit-product-types`: a seller picks Embroidery or Wall art & printables, and the six scenes,
  how the design is placed in them, and the order record all follow that choice.

### Modified Capabilities

- `paid-asset-pack`: not in `openspec/specs/` yet. It lives in the unarchived
  `openspec/changes/etsy-listing-kit/`, so this change edits it there in place, the way
  `elk-preview-feedback` did. Its Who widens beyond embroidery sellers, and its upload and
  preview requirements stop assuming a hoop. This replaces `elk-listing-evaluation`'s rule that
  no kit copy may mention embroidery, for the upload path only.

## Open questions for design.md

1. **Where the scene photos come from.** The W&H Listing Generator file
   (`ZZusgWsPM4Fz8YuhKxnD4R`) has no frame or room templates: its "Printable" sets are pattern
   sheets, not wall art (checked 2026-12-03). The options are Katy's own photos, the 2023
   Printables Figma team if it holds any, or bought stock. Stock has to allow being part of
   images that are then sold, which most mockup licenses don't.
2. **Which files are accepted.** Upload takes PNG, JPG and SVG up to 20 MB today. Print sellers
   often have PDFs, CMYK files, or 300 dpi files over 20 MB. Decide which to take, and add a
   warning for a file too small to print well.
3. **How many frames.** One frame per orientation with the print fitted inside a mat, or one per
   ratio.
4. **Switching type after the preview.** Whether a seller can switch type without uploading
   again.
5. **A test shop.** Whether Katy has wall-art listings anywhere (the 2023 Printables Figma team
   suggests past work) to try the scenes on before strangers see them.

## Impact

- `lib/etsy-listing-kit/generator.ts` (a second placement path), `config.ts` (`PACK_ITEMS` per
  type; the hoop names live here)
- New templates under `assets/mockups/wall-art/`
- `app/etsy-listing-kit/page.tsx`, `layout.tsx` (page title and share text), and the `preview`,
  `checkout`, `order` and `download` routes
- `lib/etsy-listing-kit/orders.ts`, `fulfillment.ts`
- A Supabase migration adding `product_type` to `elk_orders`
- Tests in `tests/etsy-listing-kit`: `landing.test.tsx` checks for the free check today and must
  be rewritten; new reference-image test for embroidery
- `experiments/etsy-listing-kit/README.md`: reopen, since it still says closed 2026-11-12

## Optional links

- Figma round 02 (rough): [elk-wall-art-pack](https://www.figma.com/design/A0iegd8mnikPIb6q8XzY2V),
  page `02 Proposed`, landing frame `1:197`, scenes frame `1:211`
- Experiment directory: `experiments/etsy-listing-kit/`
- Burst history: `docs/AD_CAMPAIGN_GOOGLE.md`, `docs/ADS.md`
- The change that built the pack: `openspec/changes/etsy-listing-kit/`
- The pivot this partly reverses: `openspec/changes/elk-listing-evaluation/`
