# portfolio-band-progression

## Outcomes

See [proposal Outcomes](../../proposal.md#outcomes). **Who:** a hiring
manager or founder moving Home → arc page → case study → Consulting; second,
Katy adding the next band. **Job:** feel one site, with bands that say where
you are, not what page type you're on. **Done when:** the proposal's six
items, with the round 7 values. **Not doing:** chip colours, warm accents,
type/layout, leaving Super.

Values (round 7, from proposal.md):

| Role | Step | Hex |
|---|---|---|
| Header, footer | 100 | `#0B191A` |
| Hero, closing | 200 | `#1A3233` |
| Body sections, in turn | 250 / 300 | `#203E40` / `#264A4D` |
| Cards and panels | `#D6E6E4` at 6% over the band | |
| Muted text · accent · headings | 800 · 900 · 1000 | `#99C9CC` · `#B8E3E5` · `#D9FDFF` |

Proposal Q1–Q4 are Katy's answers (2026-12-17): one hero ground
everywhere (Q2), the CTA alone is the closing band and Related sits on the
page ground (Q3), `#2F3636` and `#173638` retire (Q4). Q1 (the header via a
CSS override) is carried out in design.md.

## ADDED Requirements

### Requirement: Every page climbs and steps down in the same order

A visitor moving between any two pages sees the same band order, so the
colour tells them where they are on the page, not what kind of page it is.

**Fails until:** a 1440px live capture of Home, Consulting, About, an arc
page and a case study shows header 100, hero 200, body 250/300, closing 200,
footer 100 on all five. Today the case-study and arc heroes are darker than
the header.

SHALL paint header and footer 100, and every hero and every CTA band 200. Related projects SHALL sit on the page ground.

#### Scenario: Header and footer are the same darkest green on every page

- **WHEN** a visitor opens Home, Consulting, About, an arc page or a case study
- **THEN** the header and the footer are both `#0B191A`, and nothing on the page is darker

#### Scenario: Every hero uses the same ground

- **WHEN** a visitor clicks from Home into an arc page and then a case study
- **THEN** each hero, including the case-study summary panel, is `#1A3233`, lighter than the header above it

#### Scenario: The closing steps back down to the hero's green

- **WHEN** a visitor reaches the end of a case study
- **THEN** Related projects sits on the page ground `#203E40`, the CTA alone is a `#1A3233` band, and the footer follows it directly

### Requirement: Body sections alternate two steps, edge to edge

Each H2 section in the body takes 250 or 300 in turn, so long pages read in
chunks without rules doing all the work.

**Fails until:** on the live Consulting page, "How it works" and "Support at
any scale" have different full-width grounds.

SHALL alternate body H2 sections 250, 300, 250 … from the first, full viewport width, without moving any block Super rendered.

#### Scenario: Sections alternate in turn

- **WHEN** a visitor scrolls the body of Consulting, an arc page or a case study
- **THEN** the first H2 section is `#203E40`, the next `#264A4D`, and so on, ending before the closing band

#### Scenario: The tint runs the full width at any size

- **WHEN** the page is viewed at 1440px, 1024px and 390px wide
- **THEN** each section's ground reaches both edges of the viewport, behind both columns

#### Scenario: Super's blocks stay where Super put them

- **WHEN** the section grouping runs on a page
- **THEN** every Notion block keeps its parent and order (it is marked, not wrapped or moved), and a page with no H2 shows no alternation and no error

### Requirement: Text stays readable on every band and card

The darker body pair exists so every text colour passes; nothing on a band
should need squinting.

**Fails until:** a contrast check over every text colour × band × card
pairing reports nothing under 4.5:1.

SHALL keep body text, muted text, accent and headings at 4.5:1 or more on every band and on a card over every band.

#### Scenario: Every text colour passes on every ground

- **WHEN** the contrast check runs over headings 1000, body `#D6E6E4`, accent 900 and muted 800 against 100, 200, 250, 300, and 6% cards over 250 and 300
- **THEN** every pair is 4.5:1 or more; the lowest is muted on a card over 300, at about 4.63:1

### Requirement: One named set of band tokens and one accent

Katy adds the next band by picking a token, not a hex.

**Fails until:** `site.css` holds a band green outside §1, or any of
`#ADDFE3`, `#A3DADF`, `#2F3636`, `#173638`, `#143639`, `#163031`, `#204243`.

SHALL define the four band grounds, the card overlay and accent 900 once in `site.css` §1, and point every section-scoped set at them.

#### Scenario: Section sets point at the shared tokens

- **WHEN** someone reads `--close-*`, `--rb-*`, `--th-*`, `--ab-*` and `--arc-*` in `site.css`
- **THEN** each colour is a `var()` of a §1 band or accent token, with no hex of its own

#### Scenario: One aqua across the site

- **WHEN** a visitor looks at links, buttons and accent titles on any page
- **THEN** they are all 900 `#B8E3E5`, and `node scripts/super-css/check.mjs` passes
