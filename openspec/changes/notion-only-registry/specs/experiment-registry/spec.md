# experiment-registry

## Outcomes

See [proposal Outcomes](../../proposal.md#outcomes). Who: Katy and the agents that set up readouts, campaigns and links for her. Job: record a fact about an experiment once, in Notion, and have every hub service use it. Done when: the five lines of the proposal's list, one requirement each.

## ADDED Requirements

### Requirement: A fact edited in Notion is used with no code change

Katy edits an experiment's row or its Assets rows in Notion, and the next command run (or the site, within a minute) uses the new value, with no code change or deploy.

**Fails until:** a GA4 property ID added to an Assets row for an experiment that has none is read by the organic readout's next run, and `lib/organic/registry.ts`, `lib/google-ads/registry.ts` and `PROPERTY_LINK_EXTRAS` hold no per-experiment rows.

SHALL load every experiment's facts once per run from the BHD Labs Database and its linked BHD Labs Assets rows, keyed by the `repo` slug, and SHALL hold no per-experiment values in code.

#### Scenario: A new Assets row is used on the next run

- **WHEN** Katy adds an Assets row with an experiment's GA4 property ID and then runs the organic readout for that experiment
- **THEN** the readout reads sessions from that property, with no commit in between

#### Scenario: An edit shows on the site within a minute

- **WHEN** Katy changes an experiment's Search Console property in Notion
- **THEN** within a minute, the Links card on that experiment's page (in edit mode) links to the new property

### Requirement: A missing row or value is refused before any outside call

A command given an experiment that Notion doesn't know, or one missing a value the command needs, stops before it calls Google or Vercel and says exactly what to fill in.

**Fails until:** `scripts/ads/create.ts` run for a slug with no Notion row exits without a Google Ads call and names the database to add the row to.

SHALL check the loaded registry before any external call and, on a miss, stop with a message naming the experiment's row and the missing field.

#### Scenario: An unknown experiment is refused

- **WHEN** an Ads or organic command is run for a slug with no row in the BHD Labs Database
- **THEN** it stops before calling Google or Vercel, and its message says no experiment has that `repo` slug

#### Scenario: A missing value names its field

- **WHEN** the Ads `create` command is run for an experiment whose Assets rows have no Google Ads conversion action
- **THEN** it stops before calling Google, and its message names the experiment and the missing conversion action

### Requirement: When Notion doesn't answer, nothing guesses

If Notion is down, commands stop and say so, and the experiment page loads as it does today with its Links card hidden.

**Fails until:** with Notion unreachable, the organic readout exits before any Google call with a message saying Notion didn't answer.

SHALL treat a failed registry load as a stop for commands and as "no links" for the Links card, and SHALL log the failure on the server.

#### Scenario: Commands stop before calling Google

- **WHEN** an Ads or organic command runs and the Notion read fails
- **THEN** it exits before calling Google or Vercel, with a message saying Notion didn't answer

#### Scenario: The Links card stays hidden and the miss is logged

- **WHEN** an experiment page is opened in edit mode and the Notion read fails
- **THEN** the page loads, no Links card is drawn, and the server log records that Notion didn't answer

### Requirement: Tests never call Notion

The test suite runs against a saved copy of the registry, so CI needs no Notion access.

**Fails until:** the test suite passes with `NOTION_TOKEN` unset, using a checked-in registry snapshot.

SHALL give every registry reader its registry as an input, and SHALL keep a checked-in snapshot that tests load instead of Notion.

#### Scenario: Tests pass with no Notion token

- **WHEN** the test suite runs with `NOTION_TOKEN` and the Notion data-source IDs unset
- **THEN** every Ads, organic and Links-card test passes, reading the saved snapshot

### Requirement: The Supabase fallback mirrors Notion

The Supabase copy that the site falls back to is seeded from Notion, so it never lists an experiment Notion doesn't have.

**Fails until:** `data/experiments.json` is deleted and `scripts/seed-supabase.ts` still runs.

SHALL seed the Supabase experiments table from the BHD Labs Database, one row per Notion row with a `repo` slug, with no repository file in between.

#### Scenario: One seed row per Notion row

- **WHEN** the seed script runs with `data/experiments.json` gone
- **THEN** the Supabase experiments table holds exactly one row for each Notion row that has a `repo` slug, and none for slugs Notion lacks
