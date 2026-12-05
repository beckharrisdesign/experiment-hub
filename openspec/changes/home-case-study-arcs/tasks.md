## 1. User outcomes (from spec scenarios)

Home (`home-story-arcs`):

- [ ] 1.1 A reader opening Home sees, under the "Case studies" section header, a Leadership row and a Zero to one row (heading, year span, three cards each), then an "All case studies" section with the same header style over every case study, full width
- [ ] 1.2 No case study appears in both the Leadership and Zero to one rows
- [ ] 1.3 Katy can move a case between arcs, change its Home order or a row's year span in Notion, and Home shows it after Super republishes, with no PR
- [ ] 1.4 A reader sees each arc-row card as cover (16:10), "Company · Year", title and description, with no Card outcome
- [ ] 1.5 A reader can click anywhere on a card, or tab to it once, to open the case study, and sees a focus ring around the whole card
- [ ] 1.6 A reader can click a row's arrow to open the same arc page the heading links to
- [ ] 1.7 A keyboard or screen-reader user reaches a row's heading and arrow as one tab stop, announced with the heading text Katy wrote
- [ ] 1.8 A reader sees the index filter list All and each arc (with counts, if the counts survive the path task 3.1 picks), with All pressed and no Arcs tags on the cards
- [ ] 1.9 A reader can choose an arc in the filter and see only its cases, with only that arc pressed; All brings every card back
- [ ] 1.10 Wider than 1100px, a reader sees each arc row's heading and year above its cards in the right column, the left column blank, and the arrow on the heading's line at the far right
- [ ] 1.11 At 1100px and below, a reader sees each arc row take the full width, the arrow still on the heading's line
- [ ] 1.12 At every width, a reader sees All case studies open with its section header, then the pill filter, then the cards running the full width
- [ ] 1.13 Wider than 1100px, a reader sees the index four cards across; at 1100px and below, three
- [ ] 1.14 At 820px and below, a reader sees arc rows and the index two cards across
- [ ] 1.15 On a phone (560px and below), a reader can swipe each arc row (cards about 82% wide, snapping), sees index cards with the thumbnail on the left, and can scroll the filter sideways on one line
- [ ] 1.16 A reader whose system asks for reduced motion sees cards and arrows change state with no transitions and no cover zoom

Arc pages (`arc-pages`):

- [ ] 1.17 A reader opening `/leadership`, `/zero-to-one`, `/complex-data`, `/craft` or `/process` sees the arc name as the H1, then its intro, then "n case studies · years"
- [ ] 1.18 Katy can rewrite an arc page's intro in Notion and see it after Super republishes, with no PR
- [ ] 1.19 A reader sees every case in the arc on its page, in Home order, with no "Load more"
- [ ] 1.20 A reader sees each case's Card outcome at the foot of its card, after a muted ">"
- [ ] 1.21 A reader reaching the end of an arc page sees a full-width band with a question, a paragraph and a "Book a 30-minute call" button that goes where Home's "Book a 30m call" goes
- [ ] 1.22 A reader sees arc page cases three across on desktop, two at 820px, one on a phone, and the intro at about two-thirds width on desktop and full width on a phone

## 2. Prototype shell

There is no prototype app: the site is Notion rendered by Super, styled by
`public/super/site.css` and components. The shell is a local fixture of the
target markup.

- [x] 2.1 Save today's live Home markup (case-studies section only) as a reference fixture, then hand-edit a copy into the target structure from design Decisions 1 and 6: two arc-row column lists (empty left column; linked H2, year paragraph, 3-card gallery in the right), then divider, H4 "All case studies" and a full-width 9-card gallery with Company, Year, Arcs. Fixture lives under `tests/fixtures/super/`
- [x] 2.2 Save one arc page fixture (H1, lede, meta, gallery with Card outcome, CTA block) built the same way
- [x] 2.3 A scratch page that loads a fixture with `public/super/site.css` and the components, so 1440 / 1100 / 820 / 560 / 390 can be screenshotted locally (Playwright, as for the Figma rounds) — `node scripts/super-css/preview-arcs.mjs [outDir]`: loads the live page, serves `public/super/*` from the checkout, swaps in the fixture

## 3. Implementation

- [x] 3.1 **Filter spike, first.** On a test Notion page published by Super, add a linked BHD Database gallery with two views and check whether Super renders the view tabs and switches them client-side. Report to Katy and get her pick before 3.6: Notion views (no counts) or the script filter (with counts)
  - Result 2026-12-04: Super renders only the first view. A test page under Home with a linked gallery holding two views (All, 9 cards; Leadership, a Cisco filter) published as the All gallery alone, with no tab markup, no buttons and no second view in the HTML. Notion views are out; the script filter is the path. Test page trashed in Notion afterwards.
- [x] 3.2 `site.css` §18 "HOME STORY ARCS AND ARC PAGES": tokens from Decision 8; remove the old Home case-studies gallery rules (§6 "Galleries & cards": the Home case-study card rules and the Card outcome rule) rather than layering over them
- [x] 3.3 Arc rows: structural selectors from Decision 2 (`:has()`), right-column layout with blank left column, collapse at ≤1100, 3-up cards, swipe row at ≤560
- [x] 3.4 Card anatomy shared by rows and index: kicker from the Company/Year multi-select paragraphs by order (Decision 3), title moved under it, whole-card link and focus ring, hover, reduced motion (Decision 4)
- [x] 3.5 Arrow: H2 link stretched across the heading line with the 44px circle chevron as `::after`, hover/focus states (Decision 5). No script
- [x] 3.6 Index: full-width gallery under its section header, 4-up / 3-up ≤1100 / 2-up ≤820 / sideways cards ≤560, Arcs pills hidden; filter per 3.1 (restyled Notion tabs, or `public/super/components/arcs.js` registered in the loader), pill styles and pressed ring from Decision 6
- [x] 3.7 Arc pages: shared page-class selector list, hero, full cards with Card outcome, CTA band (Decision 7)
- [x] 3.8 `scripts/super-css/check.mjs`: Home has two arc rows and one index; the Company/Year/Arcs property paragraphs exist; the five arc page classes exist
- [x] 3.9 If any component file changed: bump `VERSION` in `public/super/components.js` and `public/super/components/loader.js`
- [x] 3.10 Notion, with Katy's OK before each write (Decision 9): trim the "Use the Force" Description; add the Arcs multi-select; set the nine rows' starting membership
  - Done 2026-12-05, each with Katy's OK: Arcs multi-select added to the BHD Database (five options, sidebar hide-if-empty); the nine Home rows set to the mock's membership (Leadership: Rebuilding, Atlas, Use the Force, Unified Data Protection; Zero to one: Atlas, BHD Labs, Unified Data Protection, Trill; Complex data: Memento, Connected China, Datlas; Craft: BHD Labs, Memento, Connected China, Datlas; Process: Rebuilding, BHD Labs, Use the Force, Unified Data Protection, Trill); "— and then running it like a product" cut from Use the Force's Description
- [ ] 3.11 Notion structure, with Katy's OK before each write: the five arc pages, and Home's new rows and index. Whatever the API can't set (linked-view filters, sorts, load limit, card preview, view tabs, the Notion button) goes to Katy as a numbered checklist with deep links
  - 2026-12-05, with Katy's OK: the five arc pages exist under Home (Leadership 42db908d7b37811ea39cdd979480d977, Zero to one 42db908d7b37812ebd29c253f7730c5d, Complex data 42db908d7b3781e8bff2e80a2f42124b, Craft 42db908d7b37818eaf15d7c957c9f655, Process 42db908d7b3781cca6c6cbaf58ddf723), each with the mock's draft lede, a typed meta line, a gallery (Arcs contains the arc, Home order, Company, Year, Description, Card outcome) and a callout with the mock's draft CTA. The title is the page title in Super's header, not an H1 block. Still to do: the booking button in each callout (Katy), Super picking the pages up at their slugs, and Home's rows and index
  - 2026-12-05, with Katy's OK: Home restructured. Under "#### Case studies" sit two column lists (blank 25% column; 75% column with an H2 linking the arc page, the year span, and a new linked gallery: Leadership = Arcs contains Leadership, Published; Zero to one = Arcs contains Zero to one, Published, Atlas excluded by title; both Home order, Page/Company/Year/Description, large, Cover Image). Then a divider, "#### All case studies", and the existing Hybrid Leadership view moved full width and reconfigured (adds Home order is not empty; shows Page, Company, Year, Arcs). Still by hand (Katy): load limit 3 on the Leadership row (it matches 4), booking buttons, then merge and Super resync

## 4. QA

- [ ] 4.1 Manual walkthrough on the fixture, then on the live preview after 3.11: every §1 outcome at 1440, 1100, 820, 560 and 390, compared with Figma `02.5` (Home) and `02 Proposed` (arc pages); keyboard pass (one tab stop per card and per heading line, visible focus); reduced motion on
- [ ] 4.2 Automated: Vitest CSS assertions in `tests/scripts/` (structural selectors, arrow as `::after`, no `#block-` selectors, reduced-motion rules, 4-up index); jsdom tests for `arcs.js` if it is built (lists arcs with counts, toggles `aria-pressed` and `hidden`, leaves a section without a gallery alone); `check.mjs` run against the live site. Run with `NODE_OPTIONS=--no-experimental-webstorage ./node_modules/.bin/vitest run tests/scripts/`
- [ ] 4.3 Screenshots of the built result on a new numbered Figma page, and in the PR (one hero, the rest collapsed)
