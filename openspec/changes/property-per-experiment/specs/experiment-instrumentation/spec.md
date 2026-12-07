# experiment-instrumentation

## Outcomes

See [proposal Outcomes](../../proposal.md#outcomes). Who: Katy, on the instrumentation dashboard. Job: one click from an experiment's card to that experiment's own analytics. Done when: item 2 of the proposal's list.

These requirements add to the `experiment-instrumentation` capability that `instrument-from-day-one` and `instrument-level-one` create. Those changes archive first.

## ADDED Requirements

### Requirement: Each card's Analytics link opens that experiment's own property

The dashboard takes Katy straight to one experiment's numbers, and the link comes from collected data, so a new experiment gets its link without anyone editing the page.

**Fails until:**
- A collector run's output gives every instrumented experiment its own property ID.
- The dashboard page has no hand-written Analytics URL for Etsy Listing Kit, Landing Zone, Estate Sale Planner, Best Day Ever or Dither.

SHALL read each experiment's property from its Notion Assets, and build that experiment's Analytics link on the dashboard from the collector's output.

#### Scenario: Estate Sale Planner's card opens its own property

- **WHEN** Katy clicks Analytics on the Estate Sale Planner card
- **THEN** Google Analytics opens on the Estate Sale Planner property's home page, with no filter to build

#### Scenario: A newly provisioned experiment gets its link with no page edit

- **WHEN** an experiment's property is provisioned and the collector runs
- **THEN** that experiment's card shows an Analytics link to its property, and the dashboard page itself was not edited

#### Scenario: Simple Seed Organizer and Peace Love & Compost keep their properties

- **WHEN** Katy clicks Analytics on the Simple Seed Organizer or Peace Love & Compost card
- **THEN** it opens property 383008267 or 388472804, as it does today
