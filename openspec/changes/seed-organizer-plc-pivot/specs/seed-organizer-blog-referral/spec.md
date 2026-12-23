## Outcomes

- **Who:** Home gardeners on the organizer's landing page, whether or not they want another app.
- **Job:** Get something useful from Katy's gardening writing, even if they never sign up.
- **Done when:** A signed-out visitor sees Peace Love & Compost (PL&C) on the landing page and can open it. Each visit it sends can be counted.
- **Not doing:** New links on the blog, publishing seed data to the blog, or choosing a new address. The address gets its own spec after Katy decides.

**Design:** the approved Figma round, page [`02.6 Proposed — landing with matched pair`](https://www.figma.com/design/Vqr6VBy0O2D30LnymVIIC9?node-id=28-73), blog section `28:484`.

## Approved copy

Katy edited this copy in Figma on 2026-12-23. It is final at every screen width. The section has no intro paragraph, because she removed it.

| Element              | Copy                                                                                          |
| -------------------- | --------------------------------------------------------------------------------------------- |
| Small line above     | Peace Love & Compost                                                                          |
| Heading              | I write about gardening, too.                                                                 |
| Button               | Visit the blog                                                                                |
| Month card title     | What to plant in December in Central Texas                                                    |
| Month card text      | The few cool-season crops still worth sowing, plus frost dates and seeds to order for spring. |
| Month card link      | Read this month's guide                                                                       |
| Seed life card title | How long do seeds last?                                                                       |
| Seed life card text  | A chart of how long vegetable seeds stay good, from university extension sources.             |
| Seed life card link  | See the seed chart                                                                            |

The month card's title and text are December's. `design.md` lists the other 11 months' titles, texts and pictures for Katy to approve before they ship.

## ADDED Requirements

### Requirement: The landing page points visitors to Peace Love & Compost

A signed-out visitor meets the blog just before the signup form, in Katy's own words.

**Fails until:** the signed-out landing page shows "I write about gardening, too." above the signup form.

The landing page SHALL show the blog section between "Stop struggling with your seed collection." and the signup form, using the approved copy exactly.

#### Scenario: A visitor sees the blog section before signing up

- **WHEN** a signed-out visitor scrolls past "Stop struggling with your seed collection."
- **THEN** they SHALL see the approved heading, the "Visit the blog" button and two article cards, followed by the signup form

#### Scenario: The section says the same thing on a phone

- **WHEN** a visitor opens the landing page on a 390px phone
- **THEN** the section SHALL show the same copy as desktop, with the month card above the seed life card in one column

#### Scenario: Each link opens the right blog page

- **WHEN** a visitor follows "Visit the blog", "Read this month's guide" or "See the seed chart"
- **THEN** the blog's home page, this month's planting guide or "How long do seeds last" SHALL open

### Requirement: The planting guide card keeps up with the month

The first card always offers the guide for the month the visitor is in, so it never goes stale.

**Fails until:** with the date set to January 1, the card shows and links to the January guide.

The month card SHALL show the title, text, picture and link for the current month in Central time.

#### Scenario: The card changes on the first of the month

- **WHEN** a new month starts in Central time
- **THEN** the card SHALL show that month's guide without anyone editing or deploying the site

#### Scenario: Every month leads to a real guide

- **WHEN** the card is checked for each of the 12 months
- **THEN** each link SHALL open that month's live guide, including July, whose address follows a different pattern

### Requirement: Visits sent to the blog can be counted

Every link to the blog says where the reader came from, and each click is counted once.

**Fails until:** a test click on each blog link shows up in the organizer's analytics, and PL&C's analytics records the visit with source `simple-seed`.

Every organizer link to PL&C SHALL carry `utm_source=simple-seed&utm_medium=referral&utm_campaign=<spot>`, where the spot is `landing` for the blog section or `footer` for the footer, and SHALL send one `blog_click` event naming the link.

#### Scenario: The blog can tell where the reader came from

- **WHEN** a visitor follows a blog link from the section or the footer
- **THEN** PL&C's analytics SHALL record source `simple-seed`, medium `referral` and that spot's campaign

#### Scenario: Katy can compare the links

- **WHEN** a visitor clicks any blog link
- **THEN** the organizer's analytics SHALL record one `blog_click` that says which link it was, with the same visitor or internal label as its other events

#### Scenario: A blocked tracker never blocks the link

- **WHEN** a visitor's browser blocks analytics
- **THEN** every blog link SHALL still open
