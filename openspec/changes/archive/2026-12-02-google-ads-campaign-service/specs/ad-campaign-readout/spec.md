# ad-campaign-readout

## Outcomes

See [proposal Outcomes](../../proposal.md#outcomes). Who: Katy. Job: see every experiment's Google Ads spend and results in one place. Done when: item 4 of the proposal's list.

## ADDED Requirements

### Requirement: One readout covers every campaign in the account

One command shows every campaign in the account for a date range, each tied to its experiment or marked legacy, so nothing runs unseen.

**Fails until:** the readout for 2026-06-01 through 2026-11-30 shows `etsy-listing-kit-test1` and `SSO-validation-phase1` as legacy, along with the seven removed campaigns, and no campaign in the account is missing from it.

SHALL list every campaign in the account for the requested dates, with experiment or legacy, status, cost, cap, clicks and conversions.

#### Scenario: Readout lists every campaign with its experiment or legacy

- **WHEN** the readout runs for a date range
- **THEN** every campaign in the account appears once, with its experiment slug when the name follows the convention, or "legacy" when it doesn't
- **AND** each row shows status, cost, clicks and the "Conversions" column for those dates

#### Scenario: Readout shows cost against cap

- **WHEN** a campaign has a total budget
- **THEN** its row shows cost to date against that total budget
- **AND** a campaign without one shows "no cap"

### Requirement: Readout numbers match the Ads UI

The readout uses the same numbers Katy would see in Google Ads, so a dated copy in the ads doc can stand as the record.

**Fails until:** for one date range, every row's cost and clicks equal the Ads UI Campaigns view, set to the same dates.

SHALL report cost and clicks identical to the Ads UI Campaigns view for the same campaign and dates, in the account's time zone.

#### Scenario: Cost and clicks match the Ads UI to the cent

- **WHEN** the readout and the Ads UI Campaigns view are run for the same dates
- **THEN** each campaign's cost matches to the cent and its clicks match exactly

#### Scenario: Readout writes a dated copy for the ads doc

- **WHEN** the readout runs with the option to save
- **THEN** it writes a markdown table headed with the date range and the date it was read, ready to paste into the hub ads doc
