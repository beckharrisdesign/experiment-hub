## Context

Home's case studies today are one Notion inline gallery ("Hybrid Leadership"
view of the BHD Database, block `27ab908d7b378071b533ff7d5abe5f0b`) in the
right column of a 25/75 column list, under an H4 "Case studies". Super renders
it as `.notion-collection.inline > .notion-collection-gallery.large`, nine
`.notion-collection-card.gallery` cards. Each card already has a full-card
link (`a.notion-collection-card__anchor`), a cover, a title, and one property
paragraph per visible property, classed `notion-property__<type>
property-<hash>` (Description is `property-607c6a63`). The view's title is not
shown, so there is no header element.

The approved mock ("Home case studies: v5", Katy's test 21) is the visual
reference. It is copied into `reference/` (not committed) and drawn as Figma
round 1. The build brief that came with it sets the tokens, sizes and
breakpoints quoted below; where the brief and the mock disagree, the mock wins
and the difference is listed under Risks.

Relevant BHD Database facts (fetched 2026-12-04):

- **Company** and **Year** are multi-selects. Trill has two years
  (2014, 2015) and shows "2014–2015" in the mock.
- **Card outcome** is a text property that already exists ("One-line result
  shown under the description on Home case-study cards").
- **Home order** is a number; nine rows have one.
- There is no **Arcs** property yet.


**Revised 2026-12-05 (Katy: "the new theme pages should have the same header as case studies - this is a legacy hero design").** Arc pages join §14's case-study hero scope: title, serif lede, and the meta line in the facts row's place, on the hero ground with the page's Notion cover (or the generic art) on the right. §18 no longer styles the title, lede or meta.

## Goals / Non-Goals

**Goals:**

- Notion holds every decision a reader sees: membership, order, headings,
  year spans, intros, CTA copy and covers. Katy can change any of them without
  a PR.
- The site code restyles Super's markup and nothing else, apart from the
  index filter if Super cannot render Notion's view tabs (Decision 6). The
  arrow is CSS on the heading link.
- Cards share the Related projects card anatomy (cover, Fraunces title,
  Description line) without sharing its code.

**Non-Goals:**

- Related projects (§13), the hero, other Home sections.
- Arc intro and CTA copy (Katy writes them in Notion).
- Replacing "Projects by theme".

## User flow / IA

```
Home
├─ Hero, Expertise                      (unchanged)
├─ Leadership row   ── H2 link ──┐
│   3 cards → case studies       ├──► /leadership   (arc page)
│   arrow  ──────────────────────┘
├─ Zero to one row  ── H2 link ─────► /zero-to-one
├─ All case studies
│   filter: All · Leadership · Zero to one · Complex data · Craft · Process
│   9 compact cards → case studies
└─ Speaking + teaching, Let's connect, Lagniappe (unchanged)

/leadership, /zero-to-one, /complex-data, /craft, /process
├─ page title, lede, "n case studies · years"
├─ every case in the arc, full cards with Card outcome → case studies
└─ CTA band: question, paragraph, "Book a 30-minute call"
```

Complex data, Craft and Process have no Home row; they are reached from the
index filter's arc names (see Decision 6) and from links Katy adds anywhere in
Notion.

## Visual design / Figma

| Item                | Value |
| ------------------- | ----- |
| Primary file URL    | [`home-case-study-arcs`](https://www.figma.com/design/j9ZdwBIIcyFowh9zpDNrYZ) |
| As-is frame(s)      | `01 As-is` (page `0:1`): live Home case studies, 1440 `1:3`, 390 `1:6`, captured 2026-12-04 |
| Proposed frame(s)   | `02 Proposed` (page `1:2`), round 1 = the approved mock at 1440 / 390: Home `1:11` / `1:13`, Leadership `1:15` / `1:17`, Zero to one `1:19` / `1:21`, Complex data `1:23` / `1:25`, Craft `1:27` / `1:29`, Process `1:31` / `1:33`. **Round 2:** [`02.1 Proposed — heading above the row`](https://www.figma.com/design/j9ZdwBIIcyFowh9zpDNrYZ?node-id=6-2) (page `6:2`): arc headings above the cards at every width, arrow on the heading's line, the mock at 1080: `5:2`. **Round 3:** [`02.2 Proposed — label above the cards, blank left column`](https://www.figma.com/design/j9ZdwBIIcyFowh9zpDNrYZ?node-id=7-2) (page `7:2`): the "Case studies" section header, the left column left blank, the arc label and arrow above the cards in the right column; 1440 `7:3`, 390 `7:4`. **Round 4:** [`02.3 Proposed — All case studies stacked, pill filter`](https://www.figma.com/design/j9ZdwBIIcyFowh9zpDNrYZ?node-id=9-2) (page `9:2`): round 3, with All case studies in 02.1's treatment (heading, pill filter, cards below) in the same right column; 1440 `9:3`, 390 `9:4`. **Round 5:** [`02.4 Proposed — All case studies full width, matching section header`](https://www.figma.com/design/j9ZdwBIIcyFowh9zpDNrYZ?node-id=11-2) (page `11:2`): Katy's Group 1 (`8:6`, round 3's rows over 02.1's full-width index), with "All case studies" as a divider + H4 section header like "Case studies"; 1440 `11:3`, 390 `11:4`. **Round 6:** [`02.5 Proposed — All case studies four across`](https://www.figma.com/design/j9ZdwBIIcyFowh9zpDNrYZ?node-id=13-2) (page `13:2`): round 5 with the index four across; 1440 `13:3`, 390 `13:4` |
| Libraries / version | None. The portfolio runs on Super, not MVDS: frames use the live site's values (Fraunces / Roboto, the `--th-*` greens), as `portfolio-header-hero` rounds 1–2 did |
| Code Connect        | N/A — Super markup, no component code to map |
| Breakpoints         | By container width: arc rows keep the 25/75 columns down to 1100, with the label above the cards in the right column; the index is full width at every width, 4-up, 3-up at ≤1100; ≤1100 the rows' blank column collapses, ≤820 two-up, ≤560 phone. Round 1 shows 1440 and 390 only; the in-between widths are checked on a preview build, not drawn |
| Status              | Round 1 approved as test 21 (2026-12-04). Round 2 (`02.1`) records Katy's change to the arc rows, 2026-12-04. Round 3 (`02.2`) keeps the cards where they are today, with a blank left column. Round 4 (`02.3`) put the index in the right column; Katy rejected that and drew Group 1 (`8:6`): the index full width, as in 02.1, "except the section headers are consistent". Round 5 (`02.4`) is that. Round 6 (`02.5`) sets the index four across, and is the one this design describes |

## Decisions

### 1. Notion structure: rows are column lists, the index is one more

**The section header stays.** The divider and H4 "Case studies" above the rows
are kept as they are today, the same header every Home section has (Katy,
2026-12-04: "bring back a section header for the two swimlanes"; the brief had
dropped it). Under it, 32px of space, not a rule, then the first row.


Each featured arc is a Notion column list, 25/75 like every other Home section,
and the cards stay where today's gallery is: in the right column, with the
**left column left blank** (Katy, 2026-12-04: "Keep the cards aligned like they
are now, with a blank col to the left. But the larger label above w/ button
looks good."). Everything in the row is a Notion block:

- **Left:** empty.
- **Right, top to bottom:**
  - H2 with the arc name, linked to the arc page. The arrow sits on this line
    at the far right (Decision 5).
  - A plain paragraph with the year span.
  - A linked view of the BHD Database, gallery layout, filter
    `Arcs contains <arc>` (Zero to one also `Page is not Atlas…`), sort
    Home order, load limit 3, card preview Cover Image (fit cover), visible
    properties Company, Year, Description.

Spacing: 32px from the H2 block to the cards. At ≤1100 the empty column
collapses, as Super's columns already do, and the row takes the full width.

**All case studies is its own Home section, full width.** It opens with the
same section header as "Case studies" (divider, H4 "All case studies", 32px of
space), so the two section headers match (Katy, 2026-12-04: "like this. except
the section headers are consistent"). Under the header, not in a column list:
the filter, then a full-width gallery of `Home order is not empty`, visible
properties Company, Year, Arcs.

*Why:* Katy asked that this be "in notion to the biggest extent we can -- not
custom coded displays". The label, the year, the link, the cases, their order
and the limit are all Notion blocks and view settings she already edits. The
site only restyles them; it never needs to know which case is in which arc.

### 2. Telling rows from the index: where the heading sits

The two shapes are already different in Notion, so CSS tells them apart with
no marker and no script:

- **Arc row:** a column whose first block is a heading containing a link,
  followed by a gallery in the same column:
  `.notion-column:has(> .notion-heading a):has(.notion-collection-gallery)`.
- **Index:** the gallery on Home that is not inside a column:
  `main.page__index .notion-collection:not(.notion-column *)`.

The difference is visible in Notion (a gallery in a column under a linked
heading, or one straight under a section header), with no block IDs and no hidden marker. `check.mjs` asserts that Home
has exactly two arc rows and one index, so a moved block fails the check
rather than silently falling back to Super's default gallery.

### 3. Card kicker: restyle Super's property pills

Company and Year render as multi-select pills. CSS turns the two property
paragraphs into one inline "Company · Year" line: no pill ground, muted
14/20, each value `nowrap`, a middle dot between the two properties, and an
en dash between two Year values (Trill's "2014–2015"). The title moves below
the kicker with `order`, since Super puts it first.

Which property is which is found by type and order, not by `property-<hash>`:
the first multi-select paragraph is Company, the second Year, and on the
index the third is Arcs. `scripts/super-css/check.mjs` gains a check that
those three paragraphs exist on Home, so a renamed or reordered property
fails loudly. *Alternative:* `property-<hash>` classes are stable per
property but opaque; they stay a fallback if order proves fragile.

### 4. Whole-card link and hover

Super's `a.notion-collection-card__anchor` already spans the card, so no
extra link is added and there is one tab stop per card. Hover: card ground
`#1a3c3f` → `#1f4447`, cover `scale(1.03)` inside its 16:10 box, title
underline. Focus draws the ring on the card (`:focus-within`), like §13.
Reduced motion: no transitions and no cover scale.

### 5. The arrow: drawn from the heading link, no script

The arrow is the H2's own link, styled in CSS. Nothing is inserted:

- The heading link stretches across the heading line (`display:flex`,
  `justify-content:space-between`), and its `::after` draws the arrow at the
  far right, top-aligned with the H2. Clicking the label or the arrow opens
  the same arc page, with one tab stop.
- Look: 44px circle, `#112829`, 1px `#2c5558` border, 20px chevron with a 2px
  stroke. Hover and focus fill it `#a3dadf` with a `#112829` chevron; focus
  also draws a 2px title-colour outline around the whole heading link.
- The accessible name is the heading text Katy writes ("Leadership"). The
  earlier "All n <arc> case studies" label is dropped: it needed a script and
  a fetch of the arc page to count cases, which is a coded display. If Katy
  wants the count read out, she writes it into the year line in Notion.
- At every width the arrow stays on the heading's line (Katy, 2026-12-04).

### 6. The filter: Notion views first, a script only if Super can't

**First choice: Notion's own views.** The index gallery gets one view per arc
(All, Leadership, Zero to one, Complex data, Craft, Process), each a filter
Katy sets in Notion. If Super renders a linked database's view tabs, CSS moves
and restyles that tab bar into the pills below, and the filter is
Notion's. The counts are the one part Notion's tabs do not carry; with this
path they are dropped unless Katy writes them into the view names.

Super does not render view tabs. Task 3.1 (2026-12-04) published a test page
with one linked gallery holding two views: Super served the first view alone,
with no tab bar and no trace of the second view in the HTML. So the filter is
the script below.

**Fallback: a small script.** If Super renders only the default view, a
component (`public/super/components/arcs.js`) builds `ul.bhd-arc__filter`
between the "All case studies" section header and its gallery:

- All, plus one button per arc value found on the cards, in the order the
  values first appear on the cards (Home order). Super's markup does not
  carry Notion's option-list order, so that order is not available. Each
  shows its count.
- `aria-pressed` on the active one. Choosing an arc sets `hidden` on cards
  without it.
- The Arcs pills themselves are visually hidden but stay in the DOM as the
  filter's source.

The filter does not link to arc pages. Arc pages are reached from the rows,
and Katy can add links elsewhere in Notion. Linking every pill was considered
and dropped, because a pressed state and a navigation on one control conflict.

**It is the mock's pill filter, at every width.** The source is the mock's
"All case studies" section (`ul.filters#filters`, labelled "Show case studies
in") as it renders at 1100 and below, which Katy chose for desktop too
(round 02.1; 2026-12-04: "still use this treatment for all case studies from
2.1"). The mock's desktop vertical list is not built.

- **Placement:** under the "All case studies" section header, above the
  cards, full width, 32px to the cards.
- **Pills:** a wrapping row with 8px gaps.
  - Each pill: 1px `#2c5558` border, fully rounded, Roboto 400 16/24 in ink,
    the count 14px muted, 8px between label and count.
  - Hover: the tint ground.
  - Pressed: card ground `#1a3c3f`, label and count in the title colour,
    border the card ground.
  - Focus: a 2px title-colour outline.
- **≤560:** one horizontally scrolling line. It runs edge to edge (24px bleed
  each side), the scrollbar is hidden, and each pill is `nowrap`.
- **List markup:** `ul` with `aria-label="Show case studies in"`. The script
  builds one `li > button[data-f]` per entry, holding the label span and a
  `span.n` count.
- **Behaviour:**
  - Pressing a button sets `aria-pressed` on it alone.
  - Cards without that arc get `hidden`.
  - Cards that stay replay a .35s fade-up (6px), which reduced motion turns
    off.
- **Index cards:** the same anatomy as the row cards, one step smaller, with
  no description.
  - 4-up, 16px gap (Katy, 2026-12-04: "fitting four across instead of
    three").
  - ≤1100: three-up.
  - Body padding 16 / 18 / 20px; title 18px with no bottom margin.
  - ≤820: two-up.
  - ≤560: one column with 12px gaps, each card turned sideways: a 104px
    cover on the left at full card height, body padding 12 / 16 / 14px,
    title 16px.

**Where Katy's frontend-design rules adjust the mock.** These are the only
departures; everything else above is the mock's own value.

- **Pressed state needs a 3:1 cue.** In the mock, the pressed item differs
  from the rest only by the card ground and the title colour:
  - card ground `#1a3c3f` vs page `#142f32` is 1.19:1;
  - title `#a3dadf` vs ink `#e6f0f0` is 1.32:1.
  Neither reaches 3:1, so the pressed pill also gets a 1px
  inset ring in the title colour (9.2:1 on the ground), drawn with
  `box-shadow` so nothing shifts.
- **4px grid.** Values are the mock's at its 16px root, snapped to 4px:
  - pill padding 6 × 14px → 8 × 16px;
  - index card body 16 / 18 / 20px → 16 / 20 / 20px;
  - sideways card body 12 / 16 / 14px → 12 / 16 / 16px.
  The gaps (8px, 16px) and the 104px thumb are already on the grid.
- **Even counts.** The counts use `font-variant-numeric: tabular-nums`, so
  pills keep the same width when a count changes digits.
- **Contrast checked.** Every text pair passes AA:
  - ink on the page ground, 12.2:1;
  - muted count on the ground, 7.5:1;
  - title on the card, 7.75:1.
  The unpressed pill's `#2c5558` border is 1.72:1, so it is decoration only;
  the label identifies the control.

### 7. Arc pages: Notion pages, styled by page class

Each arc page is a plain Notion page under Home: its page title (which
Super renders in the page header, as on every Home child page, so the page
carries no H1 block of its own), lede paragraph, meta
paragraph, a gallery (filter `Arcs contains <arc>`, sort Home order, no load
limit, visible Company, Year, Description, Card outcome), then a column list
or callout for the CTA with an H2, a paragraph and a Notion button.

CSS targets the five page classes Super gives them (`.page__leadership`, …)
through one shared selector list at the top of the section, so adding a sixth
arc is a one-line change. The meta line ("n case studies · years") is typed by
Katy in Notion, not computed.

Card outcome sits under the description: a muted ">" glyph inset 12px, the
text at 32px, pinned to the card foot with `margin-top: auto`. The CTA band
breaks out full width (`#112829`, 96px padding), H2 Fraunces 600 28/34
`#a3dadf` (max 20em), paragraph max 36rem, and the button is a pill,
`#a3dadf` on `#112829`, 12×24px padding, 32px above.

### 8. Tokens and type

The section adds these custom properties at its top, from the brief:

- Grounds: card `#1a3c3f`, hover `#1f4447`, line `#2c5558`, band `#112829`.
- Text: title `#a3dadf` (7.75:1 on the card), ink `#e6f0f0` (10.3:1),
  muted `#a7c2c2` (6.3:1 on the card).

Type follows the brief:

- Row H2: Fraunces 600 28/34.
- Card title: Fraunces 600 22/28, `text-wrap: balance`.
- Description: 16/24, `text-wrap: pretty`.
- Kicker: 14/20.

Spacing is on the 4px grid: 96px between rows, a 32px row gap and 16px
between cards. Sizes are in px because the site's rem is 18px.

### 9. Notion edits: what this session does, and what goes to Katy

After design approval, and with Katy's OK before each write:

- **This session, through the Notion API:**
  - Trim the "Use the Force" Description.
  - Add the Arcs multi-select.
  - Set the starting membership on nine rows.
- **Attempted here, then checked against the rendered page:**
  - Create the five arc pages and their galleries.
  - Restructure Home: keep the divider and H4 "Case studies", replace the
    single column list under it with two arc-row column lists, then add a
    divider, H4 "All case studies" and the full-width index view.
  - Anything the API cannot do (linked-view filters, card preview, load
    limit, the Notion button) goes to Katy as a numbered checklist with deep
    links.

The code is built against the target structure first, and tested against a
local fixture of it, so it does not wait on Notion.

### 10. Tests

- **Vitest (jsdom), on a fixture of the target Home markup:**
  - If the fallback filter is built: it lists the arcs found, with counts, and toggles `aria-pressed`
    and `hidden`.
  - A section with no gallery or no heading is left alone.
- **CSS assertions:** rows and the index are selected by structure
  (Decision 2), the arrow is the heading link's `::after`, no `#block-` selectors, and reduced motion turns off the
  transitions and the cover scale.
- **`check.mjs`:** the property paragraphs and page classes this relies on.
- **Manual:** a preview at 1440, 1100, 820, 560 and 390, compared with Figma
  round 6 (`02.5`) for Home and round 1 (`02 Proposed`) for the arc pages.

## Risks / Trade-offs

- **Property order.** Decision 3 reads Company, Year and Arcs by position. If
  Katy reorders visible properties in a view, the kicker shows the wrong
  value. `check.mjs` catches it on the next run; the hash classes are the
  fallback.
- **`:has()` support.** Decision 2 needs `:has()`, which every current browser
  supports. Older browsers fall back to Super's default gallery, which still
  works, just unstyled.
- **No count on the arrow.** Dropped to keep the row Notion-only (Decision 5).
- **Super rebuilds Home only when Home itself is edited.** A change to an arc
  row's filter is part of Home, so it rebuilds. A change to a case's Arcs
  value is not, and Home can show the old membership until Home is
  republished. This is the same staleness PR 721 met on `/projects-by-company`.
  The mitigation is Super's per-page rebuild, noted in the Katy checklist.
- **Mock vs brief.** The rounds show desktop and phone only; the 1100 / 820
  layouts follow the brief and are checked on a preview, not drawn.
- **Section header vs arc labels.** The H4 "Case studies" (22px) is smaller
  than the arc H2s (28px), as Home's section headers are smaller than its
  body headings today. Round 3 shows it as built; it is not restyled here.
- **Zero to one excludes Atlas by name.** If Atlas is renamed, the exclusion
  is a Notion filter Katy can see and fix, but it fails silently.
