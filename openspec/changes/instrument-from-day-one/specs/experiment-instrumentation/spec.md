# experiment-instrumentation

## Outcomes

See [proposal Outcomes](../../proposal.md#outcomes). Who: Katy, starting or reviewing an experiment. Job: know every experiment is measured from the day it exists, and see how far its measurement goes. Done when: items 5 and 6 of the proposal's list.

## ADDED Requirements

### Requirement: Every experiment is tagged with its slug from day one

An experiment that has a Notion row and a hub route gets page views tagged with its slug, without any code written for it.

**Fails until:**
- A unit test gives the surface resolver a registry with a route that isn't in code. The page view for that route carries the route's `experiment_slug`.
- `experiment_slug` and `traffic_type` are listed as custom dimensions on the Labs property.

SHALL take each experiment's hub routes from the Notion registry and tag every event on them with that experiment's slug.

#### Scenario: A new route in Notion is tagged with no code

- **WHEN** Katy adds an Assets row with Hub use `Hub route` and path `/new-thing`, linked to experiment `new-thing`
- **THEN** after the next registry refresh, page views on `/new-thing` carry `experiment_slug: new-thing`

#### Scenario: Two experiments' events can be told apart

- **WHEN** ELK and Dropzone both send `upload_started` in the same week
- **THEN** an Analytics report filtered by `experiment_slug` shows each experiment's count separately

#### Scenario: Estate Sale Planner is on the list

- **WHEN** a visitor opens Estate Sale Planner's hub route
- **THEN** its page views and `esp_` events carry `experiment_slug: estate-sale-planner`

### Requirement: Each experiment's level is worked out from what is wired, and a campaign needs a success event

The instrumentation page shows how far each experiment's measurement goes. It reads what is actually wired, so it can't drift from the truth, and a paid campaign can't start without something to count.

**Fails until:**
- The instrumentation page has a Level column (0 Slug, 1 Funnel, 2 Success, 3 Paid) for every Notion experiment.
- An ad plan for an experiment with no `Success event` row is refused in the plan-command test fixtures.

SHALL compute each experiment's level from the registry, the code and Analytics, and refuse an ad plan for an experiment with no `Success event` row. The rest of level 2 (the event in `EVENTS`, marked as a key event) is reported on the instrumentation page, not enforced by the plan command, because checking key events needs the Analytics Admin API at plan time.

#### Scenario: The page shows each experiment's level

- **WHEN** Katy opens the instrumentation page
- **THEN** every experiment in Notion has a level from 0 to 3, worked out from its registry rows, its typed event file and Analytics
- **AND** an experiment with nothing yet shows level 0 with "no route" beside it

#### Scenario: A mismatch between Notion and the code is flagged

- **WHEN** Notion names a success event that the experiment's event file doesn't define, or that Analytics hasn't marked as a key event
- **THEN** the page shows that experiment's level as the rung below, with the missing piece named

#### Scenario: An ad plan without a success event is refused

- **WHEN** Katy runs the ad plan command for an experiment with no `Success event` row in Notion
- **THEN** the command exits without writing to the Ads account, and says the experiment needs a success event first
