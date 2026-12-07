# landing-pages

## Outcomes

See [proposal Outcomes](../../proposal.md#outcomes). Who: Katy, adding or editing an experiment's landing page. Job: one source for each landing, served by the hub, with no copies to keep in step. Done when: Best Day Ever's landing is served from its own folder and its copy in `public/landing/` is gone.

## MODIFIED Requirements

### Requirement: Repository layout for experiments

A landing's source lives with its experiment, and the hub serves it from there instead of from a copy.

**Fails until:** `public/landing/best-day-ever/` no longer exists, and the hub's `/best-day-ever` route is built from `experiments/best-day-ever/landing/`.

SHALL keep a landing's source under `experiments/<slug>/landing/`, and a landing the hub serves through a route SHALL be built from that source; copies under `public/landing/` remain only for landings not yet moved to a route.

#### Scenario: Locating assets

- **WHEN** a maintainer adds or edits a landing for an experiment in the hub repo
- **THEN** its source is under `experiments/<slug>/landing/`, and the hub page that serves it changes with no copy to update

#### Scenario: No stale copy of a moved landing

- **WHEN** a landing is served by a hub route
- **THEN** no copy of it remains under `public/landing/`
