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
    footer. The colour rises once (header to hero), then only steps down.
  - **Header and footer are both brand `#112829`**, so every page is
    bookended by the same green.
  - **Every hero uses one ground**, on Home, Consulting, About, arc pages and
    case studies alike. No hero is darker than the header.
  - **Four band grounds and one accent** cover the site, each a named token in
    `site.css` §1. The section-scoped hex sets (`--close-*`, `--rb-*`, `--th-*`,
    `--ab-*`, `--arc-*`) point at them instead of carrying their own greens.
  - **One aqua, `#A3DADF`.** `#ADDFE3` is retired.
- **Not doing:**
  - Card, chip and panel colours *inside* a band (arc cards, About panels,
    tag pills). They follow later, or in design.md if they clash.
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
4. **One closing band.** Related projects and the CTA share the closing step,
   with the 72px page-colour gap removed. The jump up to `#204243` goes.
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

## Open questions (for Katy)

- **Q1** Header to brand `#112829`: Super's navbar setting, or a CSS override?
- **Q2** One light hero everywhere, or keep case studies dark and lift the
  header instead?
- **Q3** Related + CTA as one closing band, or Related on page colour and only
  the CTA banded?
- **Q4** OK to retire `#2F3636` and `#173638` outright?

## Optional links

- Audit and captures: [`experiments/super-css-control/docs/band-colors-2026-12/`](../../../experiments/super-css-control/docs/band-colors-2026-12/README.md)
- Sibling change: [`portfolio-header-hero`](../portfolio-header-hero/proposal.md)
- Stylesheet: [`public/super/site.css`](../../../public/super/site.css)
- Experiment directory: `experiments/super-css-control/`
