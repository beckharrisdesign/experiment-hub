## Human anchor

> "approved - hand it over"
>
> — Katy, 2026-12-04, approving design test 21 ("Home case studies: v5") in the
> claude.ai thread where it was drawn, and handing the build to this session

> "Take the "— and then running it..." part out in notion as part of this prompt we send to claude code"
>
> — Katy, same thread, on the "Use the Force, Luke" card description

Her reasoning for story arcs lives in that thread, which this session cannot
read. The words above are the only ones of hers that reached this change
verbatim. If she wants a sentence on *why* here, it replaces this note.

## Outcomes

- **Who:** A hiring manager, founder or design lead on the beckharrisdesign.com
  home page, scrolling past the hero to decide which piece of work to open.
  Second: Katy, who curates which cases tell which story, in Notion.
- **Job:** See the work grouped by the story it tells (leading a team, taking
  something from zero to one) instead of one undifferentiated grid of nine,
  then open the case or the whole arc that matches what they are hiring for.
- **Done when:**
  - Home shows a **Leadership** row and a **Zero to one** row, three cards each,
    with no case repeated between them, then an **All case studies** index of
    every case with a filter by arc.
  - Each card reads "Company · Year", title, description, and the whole card is
    the link.
  - Each row has an arrow to its **arc page**. Five arc pages exist
    (Leadership, Zero to one, Complex data, Craft, Process), each with a lede,
    "n case studies · years", every case in the arc with its outcome line, and a
    "Book a 30-minute call" band.
  - Which case sits in which arc, the order, the copy and the covers are all
    set in Notion. Katy can move a case between arcs, reorder, or change a
    year span without a PR.
  - It holds at 1440, 1100, 820, 560 and 390 widths, as the mock shows.
- **Not doing:**
  - The Related projects cards at the foot of each case study (test 20,
    PR 721). They share card anatomy with these, but stay separate code.
  - Hero, Expertise, Speaking + teaching, Let's connect, Lagniappe.
  - Writing the arc intros and CTA copy. The mock's text is a draft; Katy
    rewrites it in Notion.
  - Leaving Super, or moving any content out of Notion.
  - Deciding whether arc pages replace "Projects by theme". That page stays as
    it is until Katy says otherwise.

## Why

Today Home's **Case studies** is one gallery of nine cards in a single column,
sorted by Home order. A reader has to scan all nine titles to find the kind of
work they care about, and nothing says what the cases add up to. The arcs name
the stories once, up front: Leadership for someone hiring a design leader,
Zero to one for a founder. The **All case studies** index keeps every case one
click away for the reader who wants to browse.

**Designer:** the rows give Home a rhythm (heading, three cards, arrow) instead
of a wall of cards, and the arc pages give each story a place to make its
argument. **Engineer:** the structure is Notion's own (column lists, linked
gallery views, a multi-select), so the site code only restyles and adds the
arrow and the filter. Nothing about which case goes where lives in code.
**Founder:** Katy can re-cut the story for a specific application by editing
filters in Notion, the same afternoon.

## What changes

1. **Notion content (Katy approved as part of test 21).**
   - "Use the Force, Luke" Description loses "— and then running it like a
     product".
   - A new **Arcs** multi-select on the BHD Database (Leadership, Zero to one,
     Complex data, Craft, Process), with a starting membership Katy adjusts.
2. **Notion structure on Home.** The "Case studies" section header stays
   (Katy, 2026-12-04: "bring back a section header for the two swimlanes").
   The single gallery under it gives way to one column list per featured arc:
   the left column blank, and in the right column an H2 linked to the arc page,
   a year-span line, then a linked gallery view filtered to the arc, sorted by
   Home order, three cards (Katy, 2026-12-04: "Keep the cards aligned like they
   are now, with a blank col to the left"). Zero to one
   leaves out Atlas so no case repeats. Then **All case studies**, its own
   full-width section under the same kind of section header, whose gallery
   shows every case, with Arcs as a hidden property that feeds the filter.
3. **Five arc pages** under Home, slugs `leadership`, `zero-to-one`,
   `complex-data`, `craft`, `process`: H1, lede, meta line, a gallery of the
   arc with Card outcome, and a CTA with the same booking link as Home.
4. **Site code** (`public/super/site.css`, `public/super/components/`):
   - Arc rows: card styling, and the plain arrow, drawn in CSS from the row's
     own heading link.
   - All case studies: compact cards, and the filter: Notion's own views if
     Super renders them, otherwise a small script that builds it from the Arcs
     values on the cards, with counts and `aria-pressed`.
   - Arc pages: hero, full cards with the outcome line, CTA band.
   - Breakpoints by container width (1100, 820, 560), the phone swipe row,
     and no transitions under reduced motion.
   - Rows are told apart from the index structurally, or by a marker Katy can
     see and set in Notion; design.md picks one and says why.

Where an agent cannot change Notion structure (new properties, linked views,
pages), those steps go to Katy as a numbered checklist, and the code is built
against the target structure.

## Capabilities

### New Capabilities

- `home-story-arcs`: the arc rows and the All case studies index on Home,
  including the filter and the arrow.
- `arc-pages`: the per-arc page layout: hero, cases with outcomes, CTA band.

### Modified Capabilities

None. The site.css pipeline (`super-css-control`) is used as it is.

## Impact

- **`public/super/site.css`**: a new section for Home arcs and arc pages;
  today's Home case-studies gallery rules are replaced, not layered over.
- **`public/super/components/`**: a new component for the arrow and the
  filter, registered in the loader. `VERSION` bumped in `components.js` and
  `components/loader.js`.
- **`scripts/super-css/check.mjs`**: any new Super class hooks the styles
  depend on.
- **Notion (BHD Database, Home, five new pages)**: as in What changes 1–3. No
  Notion edit happens before this proposal is approved.
- **Tests**: Vitest for the filter and the arrow (jsdom), and the CSS
  assertions the other site.css sections use. A manual pass on a preview at
  1440 and 390.
- **Figma (round 1, made 2026-12-04):** design file
  [`home-case-study-arcs`](https://www.figma.com/design/j9ZdwBIIcyFowh9zpDNrYZ)
  (a surface question, so a design file rather than a board).
  - [`01 As-is`](https://www.figma.com/design/j9ZdwBIIcyFowh9zpDNrYZ?node-id=0-1)
    (page `0:1`): the live Home case-studies section at 1440 `1:3` and 390
    `1:6`, captured 2026-12-04.
  - [`02 Proposed`](https://www.figma.com/design/j9ZdwBIIcyFowh9zpDNrYZ?node-id=1-2)
    (page `1:2`): the approved mock rendered at 1440 (top row) and 390
    (bottom row). Home `1:11` / `1:13`; Leadership `1:15` / `1:17`;
    Zero to one `1:19` / `1:21`; Complex data `1:23` / `1:25`; Craft
    `1:27` / `1:29`; Process `1:31` / `1:33`.

## Optional links

- Approved mock (not committed; local reference only):
  `openspec/changes/home-case-study-arcs/reference/home-case-studies-mock.html`,
  from Katy's Drive, "BHD site mocks". Also at
  claude.ai/artifact/AnsKT6h8kXGHdW5WQmsAsu.
- Related projects cards this must stay compatible with: PR 721,
  `public/super/site.css` §13.
- Pipeline this ships through: [`experiments/super-css-control/README.md`](../../../experiments/super-css-control/README.md)
- Experiment directory: `experiments/super-css-control/`
