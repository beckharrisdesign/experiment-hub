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

## Goals / Non-Goals

**Goals:**

- Notion holds every decision a reader sees: membership, order, headings,
  year spans, intros, CTA copy and covers. Katy can change any of them without
  a PR.
- The site code restyles Super's markup and adds two small behaviours (the
  arrow and the filter), and nothing else.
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
├─ H1, lede, "n case studies · years"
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
| Proposed frame(s)   | `02 Proposed` (page `1:2`), round 1 = the approved mock at 1440 / 390: Home `1:11` / `1:13`, Leadership `1:15` / `1:17`, Zero to one `1:19` / `1:21`, Complex data `1:23` / `1:25`, Craft `1:27` / `1:29`, Process `1:31` / `1:33` |
| Libraries / version | None. The portfolio runs on Super, not MVDS: frames use the live site's values (Fraunces / Roboto, the `--th-*` greens), as `portfolio-header-hero` rounds 1–2 did |
| Code Connect        | N/A — Super markup, no component code to map |
| Breakpoints         | By container width: ≤1100 heading stacks, ≤820 two-up, ≤560 phone. Round 1 shows 1440 and 390 only; the in-between widths are checked on a preview build, not drawn |
| Status              | Round 1 approved as test 21 (2026-12-04). No round 2 planned unless the build departs from the mock |

## Decisions

### 1. Notion structure: rows are column lists, the index is one more

Each featured arc is a Notion column list, 25/75 like every other Home section:

- **Left:** H2 with the arc name, linked to the arc page; under it a plain
  paragraph with the year span.
- **Right:** a linked view of the BHD Database, gallery layout, filter
  `Arcs contains <arc>` (Zero to one also `Page is not Atlas…`), sort
  Home order, load limit 3, card preview Cover Image (fit cover), visible
  properties Company, Year, Description.

The index is a third column list: H2 "All case studies" (not a link) on the
left, a gallery of `Home order is not empty` on the right, visible properties
Company, Year, Arcs.

*Why:* every choice is something Katy already edits in Notion (filters,
sorts, limits, which properties show). The site never needs to know which
case is in which arc.

### 2. Telling rows from the index: the heading's link

The site finds a column list in `main.page__index` whose right column holds a
`.notion-collection` gallery, then reads its left column's first heading:

- **Heading contains a link → arc row.** The link is the row's destination.
- **Heading without a link → the index.**

This is structural and visible in Notion (linking a heading is something
Katy does, and sees), with no block IDs and no hidden marker. The alternative,
showing the gallery view's title as a marker, puts a visible header on the
page that CSS then has to hide, and a rename silently breaks it.

The component adds `data-bhd-arc-row` or `data-bhd-arc-index` to the column
list; all CSS keys off those attributes, so the styles never depend on the
heading test directly. Until the script runs, Super's default gallery shows.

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

### 5. The arrow: built from the heading, inserted by script

A new component (`public/super/components/arcs.js`, registered in the loader)
inserts one `a.bhd-arc__more` per arc row:

- `href` copied from the heading link.
- `aria-label` "All n <arc> case studies", where n comes from the arc page's
  case count. The arc page is fetched once, like `closing.js` reads linked
  pages, and cached in `sessionStorage`. Until it loads, or if the fetch
  fails, the label falls back to "All <arc> case studies".
- Look: 44px circle, `#112829`, 1px `#2c5558` border, 20px chevron with a 2px
  stroke. Hover fills `#a3dadf` with a `#112829` chevron.
- Placement: desktop, absolute on the row's right edge (`right: -22px`),
  centred on the covers (`top` = card width × 0.3125, set as a custom
  property by the script). At ≤1100 it moves into the stacked heading, which
  becomes a `[1fr auto]` grid.

### 6. The filter: built from the cards' Arcs values

The same component builds `ul.bhd-arc__filter` in the index's left column:

- All, plus one button per arc value found on the cards, in the order the
  values first appear in Notion's option list. Each shows its count.
- `aria-pressed` on the active one. Choosing an arc sets `hidden` on cards
  without it.
- The Arcs pills themselves are visually hidden but stay in the DOM as the
  filter's source.

The filter does not link to arc pages. Arc pages are reached from the rows,
and Katy can add links elsewhere in Notion. Linking every pill was considered
and dropped, because a pressed state and a navigation on one control conflict.

### 7. Arc pages: Notion pages, styled by page class

Each arc page is a plain Notion page under Home: H1, lede paragraph, meta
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
  - Restructure Home: delete the H4, add three column lists and their linked
    views.
  - Anything the API cannot do (linked-view filters, card preview, load
    limit, the Notion button) goes to Katy as a numbered checklist with deep
    links.

The code is built against the target structure first, and tested against a
local fixture of it, so it does not wait on Notion.

### 10. Tests

- **Vitest (jsdom), on a fixture of the target Home markup:**
  - Rows and the index are told apart by the heading link.
  - The arrow copies its href and builds its label.
  - The filter lists the arcs found, with counts, and toggles `aria-pressed`
    and `hidden`.
  - A section with no gallery or no heading is left alone.
- **CSS assertions:** no `#block-` selectors, and reduced motion turns off the
  transitions and the cover scale.
- **`check.mjs`:** the property paragraphs and page classes this relies on.
- **Manual:** a preview at 1440, 1100, 820, 560 and 390, compared with Figma
  round 1.

## Risks / Trade-offs

- **Property order.** Decision 3 reads Company, Year and Arcs by position. If
  Katy reorders visible properties in a view, the kicker shows the wrong
  value. `check.mjs` catches it on the next run; the hash classes are the
  fallback.
- **The arrow's count needs a fetch.** One request per arc row, cached for the
  session. Without it the label still names the arc.
- **Super rebuilds Home only when Home itself is edited.** A change to an arc
  row's filter is part of Home, so it rebuilds. A change to a case's Arcs
  value is not, and Home can show the old membership until Home is
  republished. This is the same staleness PR 721 met on `/projects-by-company`.
  The mitigation is Super's per-page rebuild, noted in the Katy checklist.
- **Mock vs brief.** Round 1 shows desktop and phone only; the 1100 / 820
  layouts follow the brief and are checked on a preview, not drawn. If Katy
  wants them drawn, that is round 2.
- **Zero to one excludes Atlas by name.** If Atlas is renamed, the exclusion
  is a Notion filter Katy can see and fix, but it fails silently.
