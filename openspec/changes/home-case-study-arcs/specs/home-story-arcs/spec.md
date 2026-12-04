# home-story-arcs

## Outcomes

(See [proposal.md](../../proposal.md): Who / Job / Done when / Not doing.)
This capability covers the Home page: the arc rows and the All case studies
index. The arc pages are in [arc-pages](../arc-pages/spec.md).

## ADDED Requirements

### Requirement: Home groups its case studies into story arcs that Katy sets in Notion

Home SHALL show a Leadership row, then a Zero to one row, each with three case studies and no case in both, then an All case studies index of every case study. Which cases appear, in what order, and each row's heading and year span SHALL come from Notion.

**Fails until:** Home shows a "Case studies" heading over a single gallery of nine cards, with no arcs (live, 2026-12-04).

#### Scenario: Home shows the Leadership and Zero to one rows, then All case studies

- **WHEN** Home opens
- **THEN** the page SHALL show, under the "Case studies" section header (the same divider and heading style as Expertise and Speaking + teaching), a Leadership row and a Zero to one row, each with its heading, its year span and three cards, then an All case studies section header (the same divider and heading style) over every case study, full width

#### Scenario: No case appears in both arc rows

- **WHEN** Home opens with the starting Arcs membership
- **THEN** no case study SHALL appear in both the Leadership row and the Zero to one row

#### Scenario: Moving a case between arcs needs no pull request

- **WHEN** Katy changes a case's Arcs value, its Home order, or a row's year span in Notion and Super republishes
- **THEN** Home SHALL show the change with no change to `public/super/`

### Requirement: Each card is one link that reads company, year, title and description

Every arc-row card SHALL show its cover, a "Company · Year" line, the title and the description, and the whole card SHALL be one link to the case study. Arc-row cards on Home SHALL NOT show Card outcome.

**Fails until:** Home cards show no company or year.

#### Scenario: A card reads company, year, title and description

- **WHEN** an arc-row card renders
- **THEN** it SHALL show the cover at 16:10, then "Company · Year", then the title, then the description, and no Card outcome

#### Scenario: The whole card is one link

- **WHEN** a reader clicks anywhere on a card, or tabs to it
- **THEN** the card SHALL be a single link to its case study, with one tab stop and a visible focus ring around the card

### Requirement: Each arc row leads to its arc page

Each arc row SHALL have a plain round arrow on its heading's line that opens the arc page its heading links to. The arrow SHALL be part of the heading's own link in Notion, not a separate control added by code.

**Fails until:** Home has no arc rows and no arc pages.

#### Scenario: The arrow opens the arc page the heading links to

- **WHEN** a reader activates a row's arrow
- **THEN** the browser SHALL open the same page as the row's heading link, and the arrow's link SHALL be read from that heading rather than written into code

#### Scenario: The heading and the arrow are one link

- **WHEN** a reader tabs through an arc row's heading line
- **THEN** the heading and the arrow SHALL be a single tab stop, announced with the heading text Katy wrote in Notion

### Requirement: All case studies can be filtered by arc

The All case studies index SHALL list every case study as a compact card and offer a filter of All plus each arc, built from the cards' Arcs values, with a count for each.

**Fails until:** Home has no index and no filter.

#### Scenario: The filter lists All and each arc, with counts

- **WHEN** the index renders
- **THEN** the filter SHALL list All and each arc present on the cards, each with its count, with All selected and marked `aria-pressed="true"`, and the cards' own Arcs tags SHALL NOT be shown

#### Scenario: Choosing an arc shows only its cases

- **WHEN** a reader chooses an arc in the filter
- **THEN** only the cards carrying that arc SHALL remain, that arc SHALL be the only one marked pressed, and choosing All SHALL show every card again

### Requirement: The arc rows and the index hold at every width

The arc rows and the index SHALL follow the approved mock at desktop and phone widths, change layout at container widths of 1100, 820 and 560 as the brief sets, and SHALL not animate under reduced motion.

#### Scenario: Each arc row's heading sits above its cards in the right column

- **WHEN** an arc row renders wider than 1100px
- **THEN** the left column SHALL be blank, and the right column SHALL hold the heading and year span above the cards, with the arrow on the heading's line at the far right, the cards in the same place as today's gallery

#### Scenario: At 1100 and below the arc row takes the full width

- **WHEN** the section is 1100px wide or less
- **THEN** the blank column SHALL collapse and the heading, year span and cards SHALL take the full width, the arrow still on the heading's line

#### Scenario: All case studies is a full-width section with the pill filter above its cards

- **WHEN** the index renders at any width
- **THEN** it SHALL open with the same section header as "Case studies", the filter SHALL sit under it as a row of wrapping pills, and the cards SHALL run the full width of the section below the filter

#### Scenario: The index shows four cards per line on desktop

- **WHEN** the section is wider than 1100px
- **THEN** the All case studies index SHALL show four cards per line, and three per line at 1100px or less

#### Scenario: At 820 and below the cards go two-up

- **WHEN** the section is 820px wide or less
- **THEN** arc rows and the index SHALL show two cards per line

#### Scenario: On a phone the rows swipe and the index cards turn sideways

- **WHEN** the section is 560px wide or less
- **THEN** each arc row SHALL be a horizontal swipe row of cards about 82% wide that snap into place, the index cards SHALL show a thumbnail on the left with the text beside it, and the filter SHALL be one horizontally scrolling line

#### Scenario: Reduced motion turns off hover motion

- **WHEN** the reader's system asks for reduced motion
- **THEN** cards and arrows SHALL change state without transitions or the cover zoom
