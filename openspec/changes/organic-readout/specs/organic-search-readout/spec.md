# organic-search-readout

## Outcomes

See [proposal Outcomes](../../proposal.md#outcomes). Who: Katy, at an experiment's dated checkpoint. Job: read an experiment's search placement for a date range in one command, in the shape of its checkpoint table. Done when: items 1, 2 and 5 of the proposal's list.

## ADDED Requirements

### Requirement: Each experiment's sources are registered once

An experiment's Search Console property, GA4 property, Vercel project, key URLs and keyword family are written down in one checked-in place. The readout then needs only the experiment's name and the dates.

**Fails until:** the readout for `image-dithering` names its Search Console property and Vercel project without being told them, and the readout for a slug that isn't registered refuses.

SHALL resolve every source from the registry by experiment slug, and refuse a slug that isn't registered.

#### Scenario: Readout names the sources it read

- **WHEN** the readout runs for a registered experiment
- **THEN** its heading names the experiment, the date range, and each source it read: the Search Console property, plus the GA4 property and Vercel project when the experiment has them

#### Scenario: Readout refuses an experiment that isn't registered

- **WHEN** the readout runs for a slug that isn't in the registry
- **THEN** it stops before calling any API, and says the slug isn't registered and where the registry is

### Requirement: Search Console numbers match the Search Console UI

The readout reports what Search Console itself shows, so a saved copy can stand as the record after the dashboard moves on.

**Fails until:** for Dither, from 2026-11-12 to the last day with data, the readout's impressions, clicks and average position equal the Search Console Performance view set to the same property and dates.

SHALL report property totals, top queries, top pages and keyword-family rows for the range, with totals identical to the Performance view for the same dates.

#### Scenario: Totals match the Search Console Performance view

- **WHEN** the readout and the Performance view are set to the same property and dates
- **THEN** impressions and clicks match exactly, and average position matches to one decimal place
- **AND** when the top queries add up to less than the totals, a note under the table says Google leaves out rare searches

#### Scenario: Keyword-family terms show their position or "not seen"

- **WHEN** the readout runs for an experiment with a keyword family
- **THEN** every term in the family has a row with its impressions, clicks and average position
- **AND** a term Search Console has no data for shows "not seen", not zeros

#### Scenario: Readout names the last day with data

- **WHEN** the requested range ends after the last day Search Console has data for
- **THEN** the readout states the last day with data, and counts only up to that day

#### Scenario: A property the account can't read fails by name

- **WHEN** the Google account behind the readout can't read the registered Search Console property
- **THEN** the readout says which property and that access is missing, and prints no Search Console numbers

### Requirement: Key URLs show whether Google has indexed them

Each key URL shows whether it's on Google, the question Dither's Day 7 checkpoint asked by hand.

**Fails until:** Dither's homepage shows the same verdict and last crawl date as URL Inspection in the Search Console UI on the same day.

SHALL report each key URL's index verdict, coverage state and last crawl date from URL Inspection.

#### Scenario: Each key URL shows its verdict and last crawl

- **WHEN** the readout runs for an experiment with key URLs
- **THEN** each URL has a row with Google's verdict (for example "URL is on Google"), its coverage state and its last crawl date
- **AND** a URL Google has never crawled shows "never crawled", not a blank

### Requirement: The readout fits the experiment's checkpoint table

The numbers come out as a row of the table already in the experiment's README, and as a dated file that outlives each dashboard's retention window.

**Fails until:** Dither's Week 6 row (2026-12-24) is pasted into its README from the readout with no hand edits.

SHALL print, on request, one row in the column order the registry gives for the experiment's checkpoint table, and save the full readout as a dated file in the experiment's folder.

#### Scenario: Readout prints a checkpoint row ready to paste

- **WHEN** the readout runs with the checkpoint option and a checkpoint name
- **THEN** it prints one markdown table row with the checkpoint name, its date, and each column in the order the experiment's table uses
- **AND** a column whose source wasn't read shows "—", never 0

#### Scenario: Readout saves a dated copy in the experiment's folder

- **WHEN** the readout runs with the save option
- **THEN** it writes the full readout to the experiment's folder, in a file named for the date range
- **AND** the file records the date it was read
