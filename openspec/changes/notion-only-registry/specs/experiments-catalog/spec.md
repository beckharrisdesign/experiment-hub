# experiments-catalog

## ADDED Requirements

### Requirement: Experiments load from Notion, with Supabase only when Notion doesn't answer

The hub lists and looks up experiments from the Notion BHD Labs Database. It uses the Supabase copy only when Notion can't be reached, never to fill in an experiment Notion doesn't have.

**Fails until:** an experiment page whose slug is missing from Notion but present in Supabase returns not found while Notion is answering.

SHALL read experiments from the BHD Labs Database, and SHALL fall back to Supabase only when the Notion read fails, not when it succeeds without a match.

#### Scenario: A Notion miss is a miss

- **WHEN** Notion answers and has no row whose `repo` slug or slugified name matches the requested slug
- **THEN** the lookup returns null and the experiment page shows not found, even if Supabase still has a row for that slug

#### Scenario: Supabase stands in when Notion is down

- **WHEN** the Notion read fails
- **THEN** the hub lists and looks up experiments from Supabase, and logs that it fell back

## MODIFIED Requirements

### Requirement: Stable experiment identifiers

Each experiment SHALL have a persistent `id`, which is the `repo` slug on its Notion row, used for linking prototypes, documentation and routes regardless of display name changes.

#### Scenario: Lookup by id

- **WHEN** a caller requests an experiment by `id`
- **THEN** the system SHALL resolve the Notion row whose `repo` slug matches, or null when none does

## REMOVED Requirements

### Requirement: Load experiment records from repository data

**Reason**: Experiments have been read from Notion, with a Supabase fallback, since before this change. `data/experiments.json` was never read at request time, and this change deletes it.

**Migration**: Replaced by "Experiments load from Notion, with Supabase only when Notion doesn't answer" above. The "Missing data file tolerated" scenario has no successor, because there is no data file.
