> **Status:** approved by Katy, 2026-12-17. Current direction: round 7.

## Human anchor

> "The bars of color from header to hero to the sections below seem like they've gotten out of whack."
>
> — Katy, 2026-12-17

Brand green is `#112829`; the pale variant is `#A3DADF` (Katy, same request).

## Outcomes

- **Who:** A hiring manager or founder moving between beckharrisdesign.com
  pages, usually Home → an arc page → a case study → Consulting. Second:
  Katy, adding the next section band without guessing a hex.
- **Job:** Feel one site from page to page. The bands should signal *where
  you are* (header, hero, body, closing, footer), not change mood with every
  page type.
- **Done when:**
  - **Every page runs the same order:** header → hero → body → closing →
    footer. The colour climbs from the header through the hero into the
    body, then steps back down: 100 → 200 → 250/300 → 200 → 100 (round 7).
    The closing 200 is the CTA alone; Related projects sits on the page
    ground (Q3).
  - **Header and footer share the darkest step, 100 `#0B191A`**, so every
    page is bookended by the same green. Brand `#112829` is not a band
    colour (Q12).
  - **Every hero uses one ground**, on Home, Consulting, About, arc pages and
    case studies alike. No hero is darker than the header.
  - **Body sections alternate 250 / 300**, full width, and every text colour
    passes WCAG AA on both, and on cards over them.
  - **Four band grounds (100, 200, 250, 300) and one accent** cover the site, each a named token in
    `site.css` §1. The section-scoped hex sets (`--close-*`, `--rb-*`, `--th-*`,
    `--ab-*`, `--arc-*`) point at them instead of carrying their own greens.
  - **One aqua: 900 `#B8E3E5`** (Q9). `#ADDFE3` and `#A3DADF` both retire
    as site colours.
- **Not doing:**
  - Chip and pill colours inside a band (tag pills, status chips). Cards
    and panels are in scope only as one rule: `#D6E6E4` at 6% over the
    band (round 7), so they stay readable on both body steps.
  - The warm accent palette (`portfolio-warm-accents`).
  - Type, spacing, hero layout or imagery. `portfolio-header-hero` owns those.
  - Leaving Super, or moving content out of Notion.

## Why

The audit (2026-12-17, live pages, 1440px) found **13 distinct band
colours** and no shared order. Full table:
[`band-colors-2026-12/README.md`](../../../experiments/super-css-control/docs/band-colors-2026-12/README.md).

- **Heroes go opposite ways.** Home, Consulting and About lift from header
  to a light hero (L* 16.5 → 27.5). Arc pages and case studies *drop* to
  `#112829`, darker than the header (16.5 → 14.4). Clicking from Home into a
  case study flips the whole top of the page.
- **Header and footer almost match.** Super's navbar `#102D2F` is 2 L* off
  brand `#112829`. Close enough to look like a mistake.
- **Closing bands zigzag on case studies.** Page → Related `#204243` (up) →
  72px of page colour → CTA `#163031` (down) → footer.
- **Invisible steps.** The case-study panel `#173638` is 0.1 L* off the page.
  It's a separate hex nobody can see.
- **Two aquas** (`#ADDFE3`, `#A3DADF`) side by side on the same pages.

How it got here: each band shipped in its own change, with its own local
variable set and a hex picked for that page (`portfolio-header-hero`,
`home-case-study-arcs`, the closing sections, About). Each was right on its
own. Nothing owns the sequence.

**Designer:** a band is a wayfinding signal. Order makes it read as one
system; sprawl reads as drift. **Engineer:** ~13 greens become 4 tokens in
one place, so a new band reuses a name instead of inventing a hex. It's
CSS-only through the existing `site.css` pipeline. **Founder:** small, cheap,
and visible on every page a prospect opens. It's the polish gap between
"nice portfolio" and "this person runs design systems."

## What changes

1. **A four-step ground ramp + one accent**, named in §1 tokens. Starting
   values from round 1 (to argue with, not final):

   | Token (working name) | Hex | L* | Used for |
   |---|---|---|---|
   | brand | `#112829` | 14 | Header, footer |
   | closing | `#163031` | 18 | Closing band (Related + CTA) |
   | page | `#143639` | 20 | Body; sections split by rules, not colour |
   | hero | `#1E474B` | 27.5 | Every hero |
   | accent | `#A3DADF` | 84 | Buttons, links, titles |

2. **Header to brand.** The navbar moves from `#102D2F` to `#112829`, through
   Super's navbar colour setting or a §3 override. Design picks which.
3. **One hero ground everywhere.** Arc-page and case-study heroes move from
   `#112829` to the hero step. The case-study summary panel `#173638` folds
   into the hero or the page.
4. **One closing band: the CTA.** *(Q3, Katy 2026-12-17.)* Only the CTA
   takes the closing step. Related projects sits on the page ground. The
   jump up to `#204243` goes.
5. **Section variable sets alias the ramp.** `--close-*`, `--rb-*`, `--th-*`,
   `--ab-*`, `--arc-*` ground colours point at the four tokens. `--accent-rgb`
   and `--primary` move to `#A3DADF`. Unused `#2F3636` is retired.

## Capabilities

### New Capabilities

- `portfolio-band-progression`: the ordered band ramp (header, hero, body,
  closing, footer), its tokens, and the one-accent rule across every page
  type.

### Modified Capabilities

None as specs. In code, this changes the band colours set by
`portfolio-header-hero` and `home-case-study-arcs`. Their specs describe
layout, not hex values.

## Impact

- **`public/super/site.css`**: §1 tokens (ramp + accent), §3 navbar, §4 page
  headers, §13 closing, §14 case-study hero, §16 top heroes, §17 About, §18
  arcs: ground colours only.
- **Super dashboard (maybe):** navbar background colour, if design picks the
  setting over CSS.
- **Contrast:** every ink/muted pair re-checked on its new ground (AA, 4.5:1
  body). The `--rb-*` and `--close-*` comments carry today's ratios.
- **Tests:** `node scripts/super-css/check.mjs` (served bytes = repo). Manual
  pass on the five audited pages at 1440 and 390, against the
  [as-is captures](../../../experiments/super-css-control/docs/band-colors-2026-12/as-is/).
- **Figma (round 1, made 2026-12-17):** design file
  [`portfolio-band-progression`](https://www.figma.com/design/fioK7S6VLTDrwrpjMHBN8z).
  A design file, not a board: band colour is a surface question.
  - [`01 As-is`](https://www.figma.com/design/fioK7S6VLTDrwrpjMHBN8z?node-id=0-1)
    (page `0:1`): the five live captures, each with a strip of measured bands
    (hex · L*) at the page's own scale. Home `1:4`, Consulting `1:6`, arc
    `1:8`, case study `1:10`, About `1:12`.
  - [`02 Proposed`](https://www.figma.com/design/fioK7S6VLTDrwrpjMHBN8z?node-id=1-2)
    (page `1:2`): low-fidelity prototype. Ramp legend `5:53`. Band stacks
    for A. top pages, B. arc page, C. case study. Open questions Q1–Q4 in the
    pink notes on the right.
  - [`02.2 Proposed — alternating body sections`](https://www.figma.com/design/fioK7S6VLTDrwrpjMHBN8z?node-id=11-2)
    (page `11:2`): round 2, Q5 only. Consulting with body sections
    alternating `#143639` / `#173A3D`, full width (`8:2`), and the Q5 note
    beside it. Numbered 02.2 at Katy's request; there is no 02.1.
  - [`02.3 Proposed — 11-step scale`](https://www.figma.com/design/fioK7S6VLTDrwrpjMHBN8z?node-id=18-2)
    (page `18:2`): round 3, bands mapped onto Katy's 11-step scale
    (frame `14:45`, on 02.2). Legend with L* per step, the same three band
    stacks, and Q6–Q9 in the pink notes.
  - [`02.4 Proposed — scale + 150 step`](https://www.figma.com/design/fioK7S6VLTDrwrpjMHBN8z?node-id=20-2)
    (page `20:2`): round 4, Katy's scale plus a 150 step (brand
    `#112829`). Same three stacks; Q6–Q7 resolved, Q8 and Q10 open.
  - [`02.5 Proposed — footer on 150`](https://www.figma.com/design/fioK7S6VLTDrwrpjMHBN8z?node-id=21-2)
    (page `21:2`): round 5. Header, closing and footer on 150; closing
    and footer split by a 300 rule. Q10 resolved.
  - [`02.6 Proposed — Katy’s variant D colours`](https://www.figma.com/design/fioK7S6VLTDrwrpjMHBN8z?node-id=24-2)
    (page `24:2`): round 6. Colours read from variant D (`8:2`, on 02.2)
    as Katy edited it.
  - [`02.7 Proposed — darker body pair`](https://www.figma.com/design/fioK7S6VLTDrwrpjMHBN8z?node-id=25-2)
    (page `25:2`): round 7, the current direction. Body pair 250 / 300,
    cards 6%. Q11 and Q12 resolved.

## Open questions (for Katy)

- **Q1** *(Resolved 2026-12-17: a CSS override in `site.css`, served from labs.beckharrisdesign.com. Shipped in #782.)* Header to brand `#112829`: Super's navbar setting, or a CSS override?
- **Q2** *(Resolved 2026-12-17: one light hero everywhere, case studies included.)* One light hero everywhere, or keep case studies dark and lift the
  header instead?
- **Q3** *(Resolved 2026-12-17: CTA only. Related sits on the page ground. Changed after #782, which had shipped them as one band.)* Related + CTA as one closing band, or Related on page colour and only
  the CTA banded?
- **Q4** *(Resolved 2026-12-17: yes, both retired.)* OK to retire `#2F3636` and `#173638` outright?
- **Q5** Alternate body sections subtly? Each H2 section takes page
  `#143639` (L* 20.4) or a neighbour `#173A3D` (L* 22.1, +1.7), in turn.
  Figma page `02.2 Proposed`.
  - **Lighter neighbour only.** A darker one would land near Closing
    (`#163031`, 17.9) and blur the step down at the end of the page. Lighter
    keeps the body between Closing (18) and Hero (27.5), and the ramp
    still adds no fifth role, only a body pair.
  - **Needs `components.js`.** Checked: Super renders each H2 and its blocks
    as flat siblings of `.notion-root`, with no section container
    (`closing.js` and `about.js` already find H2s that way). A small
    component would mark each block with its section's parity
    (e.g. `data-bhd-band="alt"`) rather than wrap them, keeping §13's rule
    of never moving a block Super rendered.
  - **Full width.** The tint paints with the §4 `border-image` 100vmax
    outset already used for bands, so it spans the viewport, not just the
    text columns. The column ratio stops mattering. (Unverified: the
    37.5 / 62.5 split. On the Consulting capture the heading column
    measures about 28 / 72 (text at x=140 and x=490 of a 1164px box). Either way the tint is full width.)
  - **If yes:** Done when gains "body sections alternate between two
    adjacent steps", and the "sections split by rules, not colour" line
    changes. **If no:** rules stay the only divider.
  - Contrast, measured: on `#173A3D`, muted ink (aqua at 75%) is 5.53:1,
    down from 5.77. Body `#D6E6E4` is 9.54:1 and accent `#A3DADF` is
    7.99:1. All stay AA.

- **Q6** *(Resolved 2026-12-17: header on 150 = brand, round 4.)* Header and footer on step 100 `#0B191A` (L* 7.6, darker than
  brand), or keep brand `#112829` as an off-scale 150?
- **Q7** *(Resolved 2026-12-17: closing on 150, round 4.)* The scale has no closing step between 100 and 200. Round 3 puts
  the closing band on 100 with the footer, split by a 300 rule. Or add a 150?
- **Q8** *(Superseded 2026-12-17 by round 6: alternation is 400 / 450.)* Q5 alternation needs a neighbour 1–2 L* from 200. The nearest step
  is 300, which is the hero. Alternate 200 with an off-scale 250, or drop Q5?
- **Q9** *(Resolved 2026-12-17: accent to 900.)* Accent moves to 900 `#B8E3E5` (was `#A3DADF`). Measured on 200:
  accent 9.79:1, muted text (800) 7.48:1.

## Round 3: Katy's 11-step scale (2026-12-17)

Katy's scale (Figma `14:45`) runs 0–1000 in steps about 10 L* apart, from
`#000000` to `#D9FDFF`. Round 3 maps the bands onto it with no off-scale
hex:

| Role | Step | Hex | L* | Round 1 had |
|---|---|---|---|---|
| Header, footer | 100 | `#0B191A` | 7.6 | `#112829` · 14.4 |
| Closing | 100 | `#0B191A` | 7.6 | `#163031` · 17.9 |
| Page / body | 200 | `#1A3233` | 19.0 | `#143639` · 20.4 |
| Hero | 300 | `#264A4D` | 29.0 | `#1E474B` · 27.5 |
| Muted text | 800 | `#99C9CC` | 77.8 | aqua at 75% |
| Accent | 900 | `#B8E3E5` | 87.4 | `#A3DADF` · 83.6 |
| Headings | 1000 | `#D9FDFF` | 96.9 | `#A3DADF` / `#D6E6E4` |

What it changes:

- **The order still works.** 100 → 300 → 200 → 100 rises once, then steps
  down. The hero sits 10 L* above the page instead of 7.
- **Brand and pale fall between steps.** `#112829` (14.4) sits between 100
  and 200; `#A3DADF` (83.6) between 800 and 900. Neither is on the scale.
- **Three dark steps, four roles.** Closing has no step of its own, so it
  joins the footer (Q7).
- **No room for Q5.** The 10 L* spacing has no subtle body neighbour (Q8).

## Round 4: scale + a 150 step (2026-12-17)

Katy: "Add a 150 step." Round 4 uses brand `#112829` (L* 14.4) as 150,
about halfway between 100 (7.6) and 200 (19.0), so brand is on the scale
again.

| Role | Step | Hex | L* |
|---|---|---|---|
| Header | 150 | `#112829` | 14.4 |
| Hero | 300 | `#264A4D` | 29.0 |
| Page / body | 200 | `#1A3233` | 19.0 |
| Closing | 150 | `#112829` | 14.4 |
| Footer | 100 | `#0B191A` | 7.6 |
| Muted text · accent · headings | 800 · 900 · 1000 | as round 3 | |

- **Every band has its own step,** and the page still rises once
  (150 → 300), then only steps down (300 → 200 → 150 → 100).
- **Contrast on 150:** accent 11.15:1, muted 8.52:1, headings 14.3:1.
- **Trade-off:** header (150) and footer (100) no longer match (Q10).
- **Q10** *(Resolved 2026-12-17: footer on 150, round 5.)* Keep the footer on 100, or put it on 150 to match the header and
  split closing from footer with a 300 rule?
- **Q8 still open:** Q5 alternation needs a 250 (about L* 24), or drop Q5.

## Round 5: footer on 150 (2026-12-17)

Katy: "Footer on 150."

| Role | Step | Hex | L* |
|---|---|---|---|
| Header | 150 | `#112829` | 14.4 |
| Hero | 300 | `#264A4D` | 29.0 |
| Page / body | 200 | `#1A3233` | 19.0 |
| Closing | 150 | `#112829` | 14.4 |
| Footer | 150 | `#112829` | 14.4 |
| Rule, closing → footer | 300 | `#264A4D` | 29.0 |
| Muted text · accent · headings | 800 · 900 · 1000 | `#99C9CC` · `#B8E3E5` · `#D9FDFF` | |

- **Brand bookends every page.** Header and footer are both brand 150,
  which is round 1's "Done when" with the scale behind it.
- **Order:** 150 → 300 → 200 → 150. It rises once, then steps down. Closing
  and footer share the last step, with a 1px 300 rule between them.
- **Step 100 drops out** as a band colour. It stays on the scale for
  anything darker (shadows, overlays) design.md finds a use for.
- **Still open:** Q8 (Q5 alternation needs a 250, or drop it) and Q9
  (accent to 900). Superseded by round 6.

## Round 6: Katy's variant D colours (2026-12-17)

Katy: "look on 02.2 again - use these as the color references." Values read
from variant D (`8:2`) as she edited it in Figma.

| Role | Step | Hex | L* |
|---|---|---|---|
| Header | 100 | `#0B191A` | 7.6 |
| Hero | 200 | `#1A3233` | 19.0 |
| Body, sections A | 400 | `#386366` | 39.1 |
| Body, sections B | 450 (new) | `#457073` | 44.4 |
| Cards / panels | `#D6E6E4` at 8% over the band | | |
| Closing | 200 | `#1A3233` | 19.0 |
| Footer | 100 | `#0B191A` | 7.6 |

- **Order:** 100 → 200 → 400/450 → 200 → 100. A dark frame around a light
  body, so the body is now the brightest band, not the hero. Bookends are
  symmetric, so the closing → footer rule goes.
- **Q5 is in.** Sections alternate 400 / 450, which replaces Q8 (no 250
  needed). It still needs the `components.js` parity marker per H2.
- **Brand `#112829` (150) leaves the bands.** Header and footer move to 100.
- **Contrast, measured on the light body:**

  | Text | on 400 | on 450 | on 200 / 100 |
  |---|---|---|---|
  | Headings 1000 `#D9FDFF` | 6.18 | 5.09 | 12.56 / 16.64 |
  | Body `#D6E6E4` | 5.18 | **4.27 (fails AA)** | 10.53 / 13.95 |
  | Accent 900 `#B8E3E5` | 4.82 | **3.97 (large text only)** | 9.79 / 12.97 |
  | Muted 800 `#99C9CC` | **3.68 (fails)** | **3.03 (fails)** | 7.48 / 9.91 |

- **Q11** *(Resolved 2026-12-17: darken the body pair, round 7.)* Text on the light body: body copy moves to 1000, and muted text
  becomes 900 on 400 only? Or keep the text and darken the body pair?
- **Q12** *(Resolved 2026-12-17: drop the brand band, round 7.)* OK that brand `#112829` no longer shows as a band?

Superseded by round 7 (Q11: darken the body pair).

## Round 7: darker body pair (2026-12-17) — current direction

Katy: "Darken body pair." (Q11 resolved.)

| Role | Step | Hex | L* |
|---|---|---|---|
| Header | 100 | `#0B191A` | 7.6 |
| Hero | 200 | `#1A3233` | 19.0 |
| Body, sections A | 250 (new) | `#203E40` | 24.1 |
| Body, sections B | 300 | `#264A4D` | 29.0 |
| Cards / panels | `#D6E6E4` at 6% over the band (was 8%) | | |
| Closing | 200 | `#1A3233` | 19.0 |
| Footer | 100 | `#0B191A` | 7.6 |
| Muted text · accent · headings | 800 · 900 · 1000 | `#99C9CC` · `#B8E3E5` · `#D9FDFF` | |

- **Why 250 / 300.** It is the lightest pair where every text colour passes
  AA on the band *and* on a card. The limit is muted 800 on a card in a 300
  section: 4.63:1 at 6%. One step lighter (300 / 350) fails there (4.42 on
  300 + 8% card, 3.70 on 350 + 8% card). 250 is the midpoint of 200 and 300.
- **Measured minimums across both body steps, band and card:** muted 4.63,
  accent ≥ 5.8, body `#D6E6E4` ≥ 6.2, headings ≥ 7.5.
- **Order:** 100 → 200 → 250/300 → 200 → 100. Same shape as round 6: a dark
  frame, a lighter body, the same 5 L* gap between the two body steps.
- **Trade-off:** the hero (19) sits only 5 L* below the first body section
  (24). The step reads in Figma but is quiet; design.md can add a rule
  under the hero if it disappears on screen.
- **Brand band dropped (Q12).** `#112829` no longer appears as a band;
  header and footer stay on 100. Round 1's "brand bookends" Done-when line
  changes to "header and footer share the darkest step".
- **Accent is 900 `#B8E3E5` (Q9).** Lowest contrast across the body, band
  and card: 5.8:1.
- **Still open from round 1:** Q1–Q4.

This table supersedes rounds 1–6; specs will use it.

## Optional links

- Audit and captures: [`experiments/super-css-control/docs/band-colors-2026-12/`](../../../experiments/super-css-control/docs/band-colors-2026-12/README.md)
- Sibling change: [`portfolio-header-hero`](../portfolio-header-hero/proposal.md)
- Stylesheet: [`public/super/site.css`](../../../public/super/site.css)
- Experiment directory: `experiments/super-css-control/`
