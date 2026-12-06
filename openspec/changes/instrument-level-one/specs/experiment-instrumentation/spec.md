# experiment-instrumentation

## Outcomes

See [proposal Outcomes](../../proposal.md#outcomes). Who: Katy, reading the instrumentation page. Job: trust that Best Day Ever, Dither and Peace Love & Compost are measured the same way, in the same tool, as the hub experiments. Done when: items 1, 2 and 4 of the proposal's list.

These requirements add to the `experiment-instrumentation` capability that `instrument-from-day-one` creates. That change archives first.

## ADDED Requirements

### Requirement: An experiment off the hub reaches level 1 from its own code

Best Day Ever and Peace Love & Compost list the events they send in their own code, and the instrumentation page counts them exactly as it counts a hub experiment's.

**Fails until:** a collector run shows Best Day Ever and Peace Love & Compost at `1 Funnel`, each with at least one of its events seen in 60 days.

SHALL read an experiment's event list from its own code and its counts from the Analytics property that code sends to.

#### Scenario: Best Day Ever's waitlist events count toward its level

- **WHEN** a visitor opens the Best Day Ever waitlist form and joins
- **THEN** both events reach the BHD Labs Analytics property with `experiment_slug: best-day-ever`
- **AND** the next collector run lists them under Best Day Ever's events seen, and shows it at level 1

#### Scenario: Peace Love & Compost's own events count toward its level

- **WHEN** a visitor on peaceloveandcompost.com clicks through to Simple Seed from the Tools menu or the closing call to action
- **THEN** the event reaches property 388472804 with `experiment_slug: peace-love-and-compost`
- **AND** the next collector run shows Peace Love & Compost at level 1

#### Scenario: Estate Sale Planner keeps its level

- **WHEN** the collector runs after this change ships
- **THEN** Estate Sale Planner is still at level 1 or higher

### Requirement: Every experiment's web analytics is Google Analytics

Dither moves from Vercel Analytics to the BHD Labs Google tag, so every site Katy runs is counted in one place and the instrumentation page can read all of it.

**Fails until:**
- A collector run shows Dither & Halftone Generator at `1 Funnel`, with `png_downloaded` seen in 60 days.
- After 24 December, no package in the repo depends on `@vercel/analytics`.

SHALL send every experiment site's web analytics to Google Analytics, and load no other web analytics tool.

#### Scenario: A Dither download shows on the instrumentation page

- **WHEN** a visitor downloads a PNG from Dither
- **THEN** `png_downloaded` reaches the BHD Labs Analytics property with `experiment_slug: image-dithering` and the download's mode and export choice
- **AND** the next collector run shows Dither at level 1

#### Scenario: Vercel Analytics comes out after Dither's Week 6 row

- **WHEN** the organic readout has read Dither's Week 6 checkpoint on 24 December
- **THEN** Dither stops loading Vercel Analytics, and its download count comes only from Google Analytics
