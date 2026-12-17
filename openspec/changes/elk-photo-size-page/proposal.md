## Human anchor

> "How do I pivot from here? esp into areas where there's more traffic or cheaper keywords"
> (founder, 2026-12-07, after reading the burst 3 results) … "yes burst 4 should test the etsy
> photo size page" (founder, 2026-12-07)

## Outcomes

- **Who:** Etsy sellers who search Google for what size Etsy wants their listing photos. Most of
  them photograph a physical product, and the kit can't help them. The ones it can serve sell
  prints, wall art or embroidery and have the design file. The page answers everyone and offers
  the kit only to those.
- **Job:** Get a straight answer to "what size should my Etsy listing photos be". If they sell
  a print or embroidery design, they can get six 2000px listing images made from the file for $3.
- **Hypotheses:**
  - *Reach (burst 4 decides this):* the photo-size searches buy at least 10 clicks for $10
    without losing most impressions to ad rank, unlike burst 3.
  - *Fit and pull (read only as a direction at this size):* what share of visitors sell
    something the kit serves, and whether those visitors click through to the kit.
- **Done when:**
  - `listingkit.beckharrisdesign.com/etsy-photo-size` shows, without scrolling at 375×667 and
    1280×800: 2000px and which side it applies to, the 635px minimum for the first photo, the
    accepted file types, the 1 MB note, and how Etsy crops thumbnails. Each figure links to its
    Etsy source, and the page shows the date the sources were read.
  - The headline is the answer ("Etsy listing photos: at least 2000px on the shortest side"),
    and the ad's headline matches it word for word.
  - The page asks "What are you listing?" (prints or wall art, embroidery, something I
    photograph). The first two show the kit offer, which says what the kit needs: the design
    file, uploaded on the next page. The third says plainly that the kit isn't for them.
  - The offer's button opens the kit in the same tab with that product type already picked.
  - Where Etsy's pages disagree (the help article says to avoid square crops; Shop Home shows
    every listing square), the page says so and names both sources.
  - The page sets its own title and reports `photo_size_view`, `seller_type_picked` (prints,
    embroidery or photographed) and `kit_cta_click` (placement `photo_size`, with the product
    type) to GA4 under the kit's `experiment_slug`.
  - The page stores the ad's tags on arrival, so the kit keeps them. A test shows that an order
    started after landing on `/etsy-photo-size?utm_campaign=x&gclid=y` records `utm_campaign=x`,
    `click_id=y` and `landing_path=/etsy-photo-size`.
  - Burst 4's plan is in `experiments/etsy-listing-kit/ads/burst4-photo-size.json`: EXACT match
    only, banner, logo, profile and cover as negative keywords, `maxCpcUsd` at or under 1.00,
    $10 over about 10–14 days, landing on the page. It stays a draft until Katy says to launch.
    The bid isn't raised mid-burst, so the reach answer stays clean.
- **Decision rule after burst 4:**
  - *Reach failure:* fewer than 10 clicks for $10. The photo-size angle is closed for ads. This
    says nothing about the kit. The readout shows impression share lost to rank and to budget,
    so it says which one stopped it.
  - *Close the page:* the first 20 ad visitors produce no `kit_cta_click`.
  - *Keep the page and fund a longer run:* at least one stranger pays (an `elk_orders` row with
    `traffic_type = visitor` and burst 4's campaign), or at least 2 GA4 `upload_started` events
    on the kit in burst 4's sessions.
  - Anything in between is reported as it is and decided by hand.
  - A closed page is set to noindex and taken out of the sitemap.
  - The readout also reports `seller_type_picked` and `kit_cta_click`, so a zero says whether
    the audience, the page or the kit lost the visitor.
- **Not doing:**
  - No photo checker in burst 4. It is the follow-up only if visitors click through to the kit.
  - No resizing or cropping tool that hands back files. That is the kit's job.
  - No shop banner, logo or profile-photo sizes in the ads. "size for etsy banner" has the most
    searches of the cluster (1,900 a month), but a banner seller isn't buying listing images.
    The page lists those sizes in one line for completeness.
  - No change to the kit's output, price, checkout or scenes, and no new product types.
  - No other keyword angles in burst 4. Canvas mockups and apparel stay where the 2026-12-07
    pull left them.
  - No organic traffic or Search Console results in burst 4's decision.
  - No blog or content series. One page.

## Why

Burst 3 (2026-12-04→07, $11.30 of $20) didn't test demand, it hit a reach ceiling. The mockup
keywords each get 200–260 searches a month at high competition, ad rank lost 45–90% of eligible
impressions even at a $3 ceiling, and four clicks cost $2.41–3.00 each. The visitors it did
reach tried the kit: three of five started an upload. So the open question is whether more of
the right people can be reached for $10.

The Keyword Planner pull on 2026-12-07 (US, English, Google Search) found the Etsy photo-size
cluster:

| Keyword | Searches/mo | Ad competition | Top-of-page bid |
| --- | --- | --- | --- |
| etsy listing photo size | 880 | Low | $0.80–2.40 |
| etsy photo size / image size / photo dimensions | 590 | Low | $0.28–2.48 |
| etsy thumbnail size | 260 | Low | $0.79–2.50 |
| etsy listing image size | 170 | Low | $0.57–2.50 |
| best size for etsy listing photos | 90 | Low | $0.84–3.02 |
| *burst 3: wall art / frame / embroidery mockup* | *210–260* | *High* | *$1.03–5.03* |

Close variants share one number in Keyword Planner, so these don't add up: the cluster is about
1,000–2,000 US searches a month, three to four times any burst 3 keyword, at a third of the
cost. "Low" describes the ad auction only, not how hard the page would be to rank in search.

Two things cut against it, and burst 4 is set up to measure both:

- Most of these searchers photograph a physical product, and the kit only works from a print or
  embroidery design file. Only a minority can use the $3 offer. The "What are you listing?"
  question measures how small that minority is.
- Earlier bursts saw this exact query as an off-target search term. Phrase match in test1 and
  burst 2 spent on "etsy listing photo size", and burst 3 moved to exact match to stop it. Burst
  4 tests that query on purpose, with a page built to answer it.

There is a real answer to give. Etsy's help article says "at least 2000 pixels" in width and
height, and the 2023 announcement says 2000px on the shortest side. Those are the same rule
worded two ways. The real conflict is squareness: the help article says to avoid square crops,
and Shop Home shows every listing square. The kit's output is 2000px square, so the page has to
be honest about that.

## What changes

- **A new page in the kit** at `/etsy-photo-size`, on the kit's own address (the middleware
  already rewrites any path on `listingkit.beckharrisdesign.com` under `/etsy-listing-kit`).
  Figma round 02 has three sections:
  1. the answer: the headline and four figures, each with its Etsy source
  2. "What are you listing?", then the kit offer for print and embroidery sellers, or a plain
     line for everyone else
  3. the sources side by side, where Etsy disagrees, and other Etsy sizes in one line
- **Three new events** in the kit's GA4 event list, and the page stores the ad's tags, so the
  page is part of the kit's funnel rather than a separate site.
- **A burst 4 ad plan** in the experiment's `ads/` folder, built with the existing Ads service,
  a draft until Katy says to start it.

## Capabilities

### New Capabilities

- `etsy-photo-size-guide`: a page that answers Etsy's listing photo sizes from Etsy's own
  sources, asks what the visitor sells, offers the kit to those it can serve, and carries the
  ad's campaign through to the kit.

### Modified Capabilities

- None. The kit already starts with no type and reads a preset type from the link.

## Open questions for design.md

1. **The four figures' exact wording.** Especially the first-photo line ("landscape or square")
   and how Etsy crops thumbnails in search, Shop Home and the listing page. Each must match an
   Etsy page, read again on the day.
2. **Square output against Etsy's crop advice.** Run one real kit image through Etsy's
   thumbnail crops. If the landscape crop cuts the design, the offer says so.
3. **Ad copy.** The headline is settled (it matches the page). Whether the description says who
   the kit is for, which costs clicks but keeps photographers from paying for a visit.
4. **Max CPC.** A number at or under $1.00. Top-of-page low bids are $0.28–0.80.
5. **Run length.** 10 or 14 days at about $1 a day.
6. **Which burst comes next.** Added 2026-12-15. This proposal was written 2026-12-07, before
   `elk-listing-copilot` (approved 2026-12-10) said its own stranger rule is "read at the next ad
   burst". Burst 4 can't be both. See design.md decision 6.

## Impact

- New route `app/etsy-listing-kit/etsy-photo-size/`: the page, its title and search metadata,
  and the call that stores the ad's tags on arrival
- `lib/etsy-listing-kit/analytics.ts` (three events, `photo_size` added to the
  `kit_cta_click` placements), `docs/ANALYTICS_PLAN.md`
- `app/etsy-listing-kit/page.tsx`: unchanged
- `experiments/etsy-listing-kit/ads/burst4-photo-size.json` and the README's burst log
- Tests in `tests/etsy-listing-kit/`: the page's figures and source links, the seller choice
  and the offer, the events, and the campaign reaching the order
- Search Console already has `listingkit.beckharrisdesign.com`. The page goes in its sitemap.

## Optional links

- Figma round 02 (rough): [elk-photo-size-page, page `02 Proposed`](https://www.figma.com/design/jMFJrtdj2IEh8EA9xlirPz/elk-photo-size-page?node-id=2-177),
  desktop frame `2:177`, phone frame `2:242`, review notes `2:307`
- Burst 3 readout: `experiments/etsy-listing-kit/README.md` ("Burst 3 readout: inconclusive")
- Etsy sources: [Requirements and Best Practices for Images](https://help.etsy.com/hc/en-us/articles/115015663347-Requirements-and-Best-Practices-for-Images-in-Your-Etsy-Shop),
  [the 2023 size and ratio announcement](https://community.etsy.com/t5/Announcements/We-re-making-updates-to-size-and-ratio-for-listing-images/m-p/142858294)
- Experiment directory: `experiments/etsy-listing-kit/`

