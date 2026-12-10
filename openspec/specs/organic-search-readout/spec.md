# organic-search-readout Specification

## Purpose
One command, `scripts/organic/readout.ts`, reads an experiment's search placement for a date range: Search Console totals, queries, pages and keyword-family terms, and whether its key URLs are indexed. It prints them in the shape of the experiment's checkpoint table and saves a dated copy, so the numbers outlive each dashboard's retention window (organic-readout, 2026-12-01 to 2026-12-10). The experiment's facts come from Notion (see `experiment-registry`).

## Requirements

### Requirement: The readout needs only the experiment's slug and the dates

An experiment's Search Console property, key URLs, keyword family and checkpoints are registered once, in Notion. The readout then needs only the experiment's slug and either the dates or a checkpoint name.

**Fails until:** the readout for `image-dithering` names its Search Console property and Vercel project without being told them, and the readout for a slug that isn't registered refuses. *(Met 2026-12-01.)*

SHALL resolve every source from the registry by experiment slug, and refuse a slug that isn't registered before calling any API.

#### Scenario: Readout names the sources it read

- **WHEN** the readout runs for a registered experiment
- **THEN** its heading names the experiment, the date range, and each source it read: the Search Console property, plus the GA4 property and Vercel project when the experiment has them

#### Scenario: Readout refuses an experiment that isn't registered

- **WHEN** the readout runs for a slug that has no row in the BHD Labs Database
- **THEN** it stops before calling any API, and names the database where the row is missing

### Requirement: Search Console numbers match the Search Console UI

The readout reports what Search Console itself shows, so a saved copy can stand as the record after the dashboard moves on.

**Fails until:** for Dither, Nov 12–30, the readout's impressions, clicks and average position equal the Search Console Performance view set to the same property and dates. *(Met 2026-12-01: 4 / 1 / 115.)*

SHALL report property totals, top queries, top pages and keyword-family rows for the range, with totals identical to the Performance view for the same dates, fresh days included.

#### Scenario: Totals match the Search Console Performance view

- **WHEN** the readout and the Performance view are set to the same property and dates
- **THEN** impressions and clicks match exactly, and average position matches to one decimal place
- **AND** when the top queries add up to less than the totals, a note under the table says Google leaves out rare searches

#### Scenario: Keyword-family terms show their position or "not seen"

- **WHEN** the readout runs for an experiment with a keyword family
- **THEN** every term in the family has a row with its impressions, clicks and average position
- **AND** a term Search Console has no data for shows "not seen", not zeros

#### Scenario: Readout says how fresh the numbers are

- **WHEN** the requested range runs past today in Pacific Time
- **THEN** the readout counts only up to today and says the range was cut there
- **AND** it names the first day Search Console is still processing, and the last day with any impressions

#### Scenario: A property the account can't read fails by name

- **WHEN** the Google account behind the readout can't read a Search Console property the range needs
- **THEN** the readout says which property and that access is missing, and prints no Search Console numbers
- **AND** the other sources still print

### Requirement: A site that moved keeps its history

When a site moves to a new Search Console property, its old numbers still count toward ranges that span the move, even after Google stops letting the account read the old property.

**Fails until:** Dither's Day 28 row (Nov 12 – Dec 10) counts both its `vercel.app` property's November days and its own domain's December days. *(Met 2026-12-10: 113 = 4 stored + 109 live.)*

SHALL read days through a retired property's Retired on date from that property and later days from the current one, and combine them. SHALL use the retired property's stored reading, kept in its Assets row's Text, instead of calling Google when a range asks for exactly the reading's days.

#### Scenario: A range across the move combines both properties

- **WHEN** the range starts before a retired property's Retired on date and ends after it
- **THEN** impressions and clicks add up, average position is weighted by impressions, and the heading names both properties

#### Scenario: A stored reading stands in for a property Google won't read

- **WHEN** the retired property's Assets row holds a stored reading, and the range asks for exactly its days
- **THEN** the readout uses the reading without calling Google for that property
- **AND** the impressions and clicks cells say how much was stored, and the Search Console section says those days are totals only, left out of queries, pages and keyword-family rows

#### Scenario: Other days of the old property are still read live

- **WHEN** the range asks for days of the retired property other than exactly the stored reading's
- **THEN** the readout reads that property live, and fails it by name if Google refuses

#### Scenario: A malformed stored reading is refused

- **WHEN** a Search Console Assets row's Text isn't in the stored-reading form, or holds one on a property that isn't retired
- **THEN** the registry refuses before any call, naming the row and showing the form

### Requirement: Key URLs show whether Google has indexed them

Each key URL shows whether it's on Google, the question Dither's Day 7 checkpoint asked by hand.

**Fails until:** Dither's homepage shows the same verdict and last crawl date as URL Inspection in the Search Console UI on the same day. *(Met 2026-12-01.)*

SHALL report each key URL's index verdict, coverage state and last crawl date from URL Inspection, against the current property.

#### Scenario: Each key URL shows its verdict and last crawl

- **WHEN** the readout runs for an experiment with key URLs
- **THEN** each URL has a row with Google's verdict (for example "URL is on Google"), its coverage state and its last crawl date
- **AND** a URL Google has never crawled shows "never crawled", not a blank

### Requirement: The readout fits the experiment's checkpoint table

The numbers come out as a row of the table already in the experiment's README, and as a dated file.

**Fails until:** a Dither checkpoint row is pasted into its README from the readout with no hand edits. *(Met 2026-12-10: Day 28.)*

SHALL print, on request, one row in the column order the registry gives for the experiment's checkpoint table, and save the full readout as a dated file in the experiment's folder.

#### Scenario: Readout prints a checkpoint row ready to paste

- **WHEN** the readout runs with `--checkpoint` and a checkpoint name
- **THEN** it prints one markdown table row with the checkpoint name, its date, and each column in the order the experiment's table uses, for the range from day 0 to the checkpoint's date
- **AND** a column whose source wasn't read shows "—", never 0

#### Scenario: Readout saves a dated copy in the experiment's folder

- **WHEN** the readout runs with `--save`
- **THEN** it writes the full readout to `experiments/<slug>/readouts/<from>_<to>.md`, with the date it was read
- **AND** it refuses, rather than create the folder, when `experiments/<slug>/` doesn't exist
