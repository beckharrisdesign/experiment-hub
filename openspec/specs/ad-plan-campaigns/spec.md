# ad-plan-campaigns Specification

## Purpose
An experiment's checked-in ad plan becomes a capped, paused Google Search campaign in the one hub account (671-160-6591), built the same way for every experiment. Plans or account settings that break the convention are refused before anything is written, and a campaign only starts spending when Katy runs the start command.

## Requirements

### Requirement: A plan becomes a paused, capped campaign by the convention

An experiment's checked-in ad plan becomes a paused Search campaign in 671-160-6591. It is built the same way for every experiment, so nothing about its shape depends on who set it up.

**Fails until:** running the create command on the Etsy Listing Kit burst 2 plan leaves a paused campaign in the account. The Ads UI shows:
- the conventional name
- the UTM URL suffix
- a total budget
- Presence-only targeting on the plan's locations (the United States, for burst 2)
- AI Max off
- the kit's purchase action as its only goal

SHALL create every campaign paused, with a total budget and Presence-only locations, from the plan alone.

#### Scenario: Plan creates a paused campaign with the hub convention

- **WHEN** the create command runs on a valid plan for experiment `<slug>`, run `<run>`
- **THEN** the account has a campaign named `<slug>-<run>`, status Paused, with:
  - final URL suffix `utm_source=google&utm_medium=cpc&utm_campaign=<slug>-<run>`
  - a total budget equal to the plan's
  - the plan's locations with Presence-only targeting and its language
  - exact and phrase keywords only
  - AI Max off
- **AND** the command prints the campaign ID

#### Scenario: Campaign goal is the experiment's own conversion action

- **WHEN** the create command finishes for experiment `<slug>`
- **THEN** the campaign's goal is set at campaign level to the one conversion action the registry maps to `<slug>`, and no account-default goals apply to it

### Requirement: Plans and accounts that break the convention are refused

A plan that would make a careless campaign is stopped before anything is written to the account, with the rule it broke named in plain words.

**Fails until:** each bad plan in the test fixtures is refused with its rule named, and none of them creates anything in the account.

SHALL refuse, before any write to the account, any plan or account state that breaks a convention rule, naming the rule.

#### Scenario: Plan missing a cap, locations or registered goal is refused

- **WHEN** a plan has any of these:
  - no total budget
  - no locations
  - fewer than 3 or more than 89 days (Google's total-budget limits; see design.md)
  - a broad-match keyword
  - an experiment with no conversion action in the registry
- **THEN** the command exits without writing to the account, and names each rule the plan broke

#### Scenario: Landing page that is already tagged or doesn't load is refused

- **WHEN** a plan's landing URL already contains a `utm_` parameter, or a request to it doesn't return 200
- **THEN** the command exits without writing to the account and says which of the two it found

#### Scenario: Account with keyword auto-apply on is refused

- **WHEN** the account's auto-apply is on for adding keywords, broad match or match-type changes
- **THEN** the command exits without writing to the account, and names the auto-apply types that are on

### Requirement: A run starts only when Katy starts it

Turning a campaign on is a separate command that Katy runs. It sets the run's dates from that moment, so a campaign that waited paused still gets its full run.

**Fails until:** running the start command on a paused service-created campaign enables it, with a start date of today and an end date of today plus the planned days in the account's time zone.

SHALL change a campaign from paused to enabled only through the start command, which sets start and end dates when it runs.

#### Scenario: Start command dates and enables a paused run

- **WHEN** Katy runs the start command on a paused campaign the service created
- **THEN** the campaign is enabled with start date today and end date today plus the plan's days
- **AND** the command prints the dates and the total budget it will spend up to

#### Scenario: Start command refuses a campaign it didn't create

- **WHEN** the start command is given a campaign with no plan file, such as a legacy campaign
- **THEN** it exits without changing the campaign and says the campaign has no plan
