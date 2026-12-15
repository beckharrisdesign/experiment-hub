# Spec: etsy-photo-size-guide

## Outcomes

See [proposal.md](../../proposal.md#outcomes). In short:

- **Who:** Etsy sellers who search Google for what size Etsy wants their listing photos. Most
  photograph a physical product. The kit serves only those who sell prints, wall art or
  embroidery from a design file.
- **Job:** Get a straight answer to "what size should my Etsy listing photos be". Print and
  embroidery sellers can get six 2000px listing images from the file for $3.
- **Done when:** the page answers above the fold on both breakpoints, every figure links its Etsy
  source, the visitor says what they sell and sees the offer or an honest "not for you", the
  offer opens the kit with the type picked and the ad's tags kept, and burst 4's plan sits as a
  draft.
- **Not doing:** no photo checker, no resizing tool, no banner or logo keywords, no change to the
  kit's output, price, checkout or scenes.

## ADDED Requirements

### Requirement: The visitor gets the answer first, from Etsy's own pages

The page opens with the answer and the four figures that back it, each linked to the Etsy page
it came from.

**Fails until:** `/etsy-listing-kit/etsy-photo-size` renders the headline "Etsy listing photos:
at least 2000px on the shortest side" and four answer rows, each with an Etsy source link and
the date the sources were read.

The page SHALL show the headline and all four answer rows above the fold at 375×667 and
1280×800, with no price in that first screen.

#### Scenario: The answer shows above the fold

- **WHEN** a visitor opens `listingkit.beckharrisdesign.com/etsy-photo-size` on a 375×667 phone
  or a 1280×800 desktop
- **THEN** they see, without scrolling, the headline, the date the sources were read, and four
  rows: 2000px and which side it applies to; the 635px minimum for the first photo and its
  shape; the accepted file types; and the 1 MB note

#### Scenario: Each figure links its source

- **WHEN** the visitor follows the source link on any answer row
- **THEN** it opens the Etsy page that states that figure (the help article or the 2023
  announcement), and the sources section lists both pages side by side

#### Scenario: Where Etsy disagrees is named

- **WHEN** the visitor reaches the sources section
- **THEN** a block says the help article advises avoiding square crops while Shop Home shows
  every listing square, names both sources, and says to keep the subject centred

### Requirement: The visitor says what they sell and gets an honest offer

The page asks "What are you listing?" and shows the kit only to the sellers it can serve.

**Fails until:** three choices render (Prints or wall art, Embroidery, Something I photograph)
and the kit offer appears only for the first two.

The offer SHALL appear only after a print or embroidery choice, and SHALL say that the kit needs
the design file, uploaded on the next page.

#### Scenario: A print or embroidery seller sees the offer

- **WHEN** the visitor picks Prints or wall art, or Embroidery
- **THEN** the $3 kit offer shows with what the kit makes (six 2000 × 2000px images), that it
  needs the design file uploaded on the next page, and one button

#### Scenario: A seller who photographs their product is told plainly

- **WHEN** the visitor picks Something I photograph
- **THEN** no offer or price shows, and one line says the kit builds mockups from a design file,
  so it isn't for them, and the sizes above are all they need

### Requirement: The offer opens the kit with the type picked and the ad's tags kept

The offer's button takes the seller into the kit already set up for their product type, and an
order from there still credits the ad.

**Fails until:** a test lands on `/etsy-photo-size?utm_campaign=x&gclid=y`, picks a type,
follows the button and starts an order whose row records `utm_campaign=x`, `click_id=y` and
`landing_path=/etsy-photo-size`.

The button SHALL open the kit in the same tab with `?type=` set to the picked type, and the
page SHALL store the ad's tags in the kit's attribution store on arrival.

#### Scenario: The kit opens with the type picked

- **WHEN** a print seller presses the offer's button
- **THEN** the kit opens in the same tab with Wall art & printables already chosen (Embroidery
  for an embroidery seller), and the visitor can upload straight away

#### Scenario: The ad's tags reach the order

- **WHEN** a visitor arrives from an ad on `/etsy-photo-size?utm_campaign=x&gclid=y`, goes to
  the kit through the offer, and starts checkout
- **THEN** the order records `utm_campaign=x`, `click_id=y` and `landing_path=/etsy-photo-size`

### Requirement: The page is measured as part of the kit's funnel

Every step on the page reaches GA4 under the kit's experiment, so burst 4's readout can say
whether the audience, the page or the kit lost the visitor.

**Fails until:** `photo_size_view`, `seller_type_picked` and `kit_cta_click` (placement
`photo_size`) are in the kit's event list and fire from the page.

The page SHALL send `photo_size_view` on load, `seller_type_picked` with `prints`, `embroidery`
or `photographed` on each pick, and `kit_cta_click` with placement `photo_size` and the product
type on the button.

#### Scenario: The page's events reach GA4

- **WHEN** a visitor opens the page, picks a seller type and presses the offer's button
- **THEN** GA4 receives `photo_size_view`, `seller_type_picked` and `kit_cta_click` in that
  order, each with the kit's `experiment_slug` and the ad's tags

### Requirement: Burst 4 is ready to launch and the page can be closed cleanly

The ad plan is written and checked but doesn't spend until Katy says so, and a closed page
leaves search.

**Fails until:** `experiments/etsy-listing-kit/ads/burst4-photo-size.json` exists with
`"draft": true`, and the Ads service's plan check (`checkPlan` in `lib/google-ads/plan.ts`)
finds no problem with it except that it is a draft.

The plan SHALL use EXACT match only, `maxCpcUsd` at or under 1.00, $10 in total, and land on
the page. The page SHALL be listed in the kit's sitemap while open, and set to noindex and
dropped from the sitemap when closed.

#### Scenario: The burst 4 plan is a checked draft

- **WHEN** the Ads service's plan check reads the burst 4 plan
- **THEN** its only problem is that the plan is a draft, so it can't become a campaign; and the
  plan holds exact-match keywords from the photo-size cluster only, banner, logo, profile and
  cover as negatives, a max CPC at or under $1.00, a $10 budget, and the page as the landing
  URL with no ad tags of its own

#### Scenario: A closed page leaves search

- **WHEN** the page is closed by burst 4's decision rule
- **THEN** it serves `noindex` and no longer appears in the kit's sitemap
