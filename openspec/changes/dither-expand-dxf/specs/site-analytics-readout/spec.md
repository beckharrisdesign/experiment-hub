## Outcomes

See [proposal.md](../../proposal.md) → Outcomes. This delta lets the weekly readout say which Dither page people used, not only the site's total.

## ADDED Requirements

### Requirement: Usage is shown page by page for a site the hub serves

Katy can see which page earned its views and downloads, so the DXF page is judged on its own numbers.

**Fails until:** a readout for `image-dithering` shows a row per page whose views add up to the page-view total for the same dates.

SHALL report page views and each tracked download event per page from GA4 Labs, visitors only, for a site the hub serves.

#### Scenario: Each page has its own views and downloads

- **WHEN** the readout runs for `image-dithering` over any seven days since the hub took it over
- **THEN** each page has a row with its page views, `png_downloaded` and `dxf_downloaded` counts, and the rows add up to the totals shown

#### Scenario: A page nobody visited is told apart from one that wasn't read

- **WHEN** GA4 answers and a key URL has no visits, or GA4 doesn't answer
- **THEN** the unvisited page shows 0, and an unread source shows "—" with the reason

#### Scenario: The site total still reads as before

- **WHEN** the readout runs for an experiment with one download event, or prints a checkpoint row
- **THEN** its totals and checkpoint columns are the same as before this change
