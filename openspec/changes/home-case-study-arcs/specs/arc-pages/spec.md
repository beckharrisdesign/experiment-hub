# arc-pages

## Outcomes

(See [proposal.md](../../proposal.md): Who / Job / Done when / Not doing.)
This capability covers the five arc pages: Leadership, Zero to one, Complex
data, Craft and Process. The Home rows that link to them are in
[home-story-arcs](../home-story-arcs/spec.md).

## ADDED Requirements

### Requirement: Each arc has its own page that says what the arc is

Each of the five arcs SHALL have a page at its own slug with the arc name as its title, an intro, and a line giving the number of case studies and their years. All of that text SHALL come from Notion.

**Fails until:** No arc pages exist; `/leadership` and the other four slugs return no page.

#### Scenario: Each arc page opens at its slug

- **WHEN** a reader opens `/leadership`, `/zero-to-one`, `/complex-data`, `/craft` or `/process`
- **THEN** the page SHALL show that arc's name as its H1, then its intro, then "n case studies · years"

#### Scenario: The intro is edited in Notion

- **WHEN** Katy rewrites an arc page's intro in Notion and Super republishes
- **THEN** the page SHALL show the new intro with no change to `public/super/`

### Requirement: An arc page shows every case in the arc with its outcome

An arc page SHALL list every case study carrying that arc, with no load limit, as full cards that also show the case's Card outcome.

**Fails until:** No arc pages exist.

#### Scenario: Every case in the arc is listed

- **WHEN** an arc page opens
- **THEN** it SHALL show one card for each case study whose Arcs include that arc, in Home order, with no "Load more"

#### Scenario: Each card ends with its outcome

- **WHEN** a case on an arc page has a Card outcome in Notion
- **THEN** its card SHALL show the outcome under the description, at the foot of the card, after a muted ">" mark

### Requirement: An arc page ends with a way to book a call

Each arc page SHALL end with a full-width band holding a question, one paragraph, and a "Book a 30-minute call" button that goes to the same booking link as Home's button.

**Fails until:** No arc pages exist.

#### Scenario: The arc page ends with the booking band

- **WHEN** a reader reaches the end of an arc page
- **THEN** a full-width band SHALL show the question, the paragraph and a "Book a 30-minute call" button whose link matches Home's "Book a 30m call" button

### Requirement: Arc pages hold at every width

Arc pages SHALL follow the approved mock at desktop and phone widths, and use the same 820 and 560 breakpoints as Home.

#### Scenario: Arc page cases go from three-up to one column

- **WHEN** an arc page is narrowed from 1440 to 820 to 390
- **THEN** its cases SHALL show three per line, then two, then one, and the intro SHALL keep to about two-thirds of the width on desktop and the full width on a phone
