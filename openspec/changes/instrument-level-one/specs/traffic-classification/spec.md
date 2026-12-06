# traffic-classification

## Outcomes

See [proposal Outcomes](../../proposal.md#outcomes). Who: Katy, reading her experiments' numbers. Job: tell strangers from herself on Best Day Ever, Dither and Peace Love & Compost, as she can on the hub. Done when: item 3 of the proposal's list.

These requirements add to the `traffic-classification` capability that `instrument-from-day-one` creates. That change archives first.

## ADDED Requirements

### Requirement: Best Day Ever, Dither and Peace Love & Compost tell visitors from Katy

Every event from these three sites carries `traffic_type`, so their numbers split into visitor, internal and dev like the hub's.

**Fails until:**
- `experiment_slug` and `traffic_type` are listed as custom dimensions on property 388472804.
- The instrumentation page shows "Split by traffic: yes" for peaceloveandcompost.com, and the line saying Peace Love & Compost can't be split is gone.

SHALL label every event from these three sites `visitor`, `internal` or `dev`, and never drop an event because of who sent it.

#### Scenario: Katy's own visit to Best Day Ever is labelled internal

- **WHEN** Katy opens the Best Day Ever waitlist page with `?as=me`
- **THEN** that visit's events reach Analytics labelled `traffic_type: internal`

#### Scenario: Katy's own Dither downloads are labelled internal

- **WHEN** Katy downloads a PNG from Dither in a browser she has signed in to the hub's admin with
- **THEN** its `png_downloaded` is labelled `traffic_type: internal`

#### Scenario: Best Day Ever and Dither previews are labelled dev

- **WHEN** either site loads on a Vercel preview deploy or on localhost
- **THEN** its events go to the Labs (dev) property, labelled `dev`, and none reach the production property

#### Scenario: Katy signed in to WordPress is labelled internal on Peace Love & Compost

- **WHEN** Katy browses peaceloveandcompost.com while signed in to its WordPress admin
- **THEN** her page views and events are labelled `internal`
- **AND** a stranger's are labelled `visitor`
