# site-analytics-readout

## Outcomes

See [proposal Outcomes](../../proposal.md#outcomes). Who: Katy, at an experiment's dated checkpoint. Job: see whether people used the experiment over the same dates as its search numbers, from whichever analytics it has. Done when: items 3 and 4 of the proposal's list.

## ADDED Requirements

### Requirement: Usage numbers come only from a source that was read

The readout shows GA4 and Vercel Web Analytics usage where the experiment has them. Where a number couldn't be read, the readout says so instead of showing a zero that looks real.

**Fails until:**
- Seed Organizer's sessions for 2026-11-01 to 2026-11-30 equal the GA4 UI for the same property and dates.
- Dither's Vercel columns either equal the Vercel dashboard for the same dates, or are marked "read from the Vercel dashboard" with its link.

SHALL report GA4 sessions and key events, and Vercel page views and custom events, only from a successful read, and mark every other source as unread with the reason.

#### Scenario: GA4 sessions and key events match the GA4 UI

- **WHEN** the readout runs for an experiment with a GA4 property
- **THEN** it shows sessions and each key event's count for the range, in the property's time zone
- **AND** they equal the GA4 UI for the same property and dates

#### Scenario: Vercel numbers come from the API when it answers

- **WHEN** the experiment has a Vercel project and Vercel's analytics API answers for it
- **THEN** the readout shows page views and each of the experiment's custom events for the range, broken down by the event properties the registry names
- **AND** they equal the Vercel dashboard for the same dates

#### Scenario: Vercel is marked dashboard-only when the API doesn't answer

- **WHEN** the experiment has a Vercel project and Vercel's analytics API doesn't answer for it
- **THEN** the readout shows "read from the Vercel dashboard" with the dashboard link and the dates to set, in place of the numbers
- **AND** the matching checkpoint columns show "—"

#### Scenario: An experiment without GA4 or Vercel shows no usage section

- **WHEN** the registry gives the experiment neither a GA4 property nor a Vercel project
- **THEN** the readout says the experiment has no site analytics registered, and shows search numbers only
