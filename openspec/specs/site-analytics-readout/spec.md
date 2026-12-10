# site-analytics-readout Specification

## Purpose
The usage half of the organic readout: whether people used an experiment over the same dates as its search numbers, from whichever site analytics it has, GA4 or Vercel Web Analytics. A number that couldn't be read is marked unread, never shown as a zero (organic-readout, 2026-12-01 to 2026-12-10). Counting a site the hub took over from its Vercel project belongs to `hub-hosted-experiments`.

## Requirements

### Requirement: Usage numbers come only from a source that was read

The readout shows GA4 and Vercel Web Analytics usage where the experiment has them. Where a number couldn't be read, the readout says so instead of showing a zero that looks real.

**Fails until:**
- Seed Organizer's sessions for 2026-11-01 to 2026-11-30 equal the GA4 UI for the same property and dates. *(Met 2026-12-01: 12 sessions, no key events.)*
- Dither's Vercel columns either equal the Vercel dashboard for the same dates, or are marked "read from the Vercel dashboard" with its link. *(Met 2026-12-01: equal.)*

SHALL report GA4 sessions and key events, and Vercel page views and downloads, only from a successful read, and mark every other source as unread with the reason.

#### Scenario: GA4 sessions and key events match the GA4 UI

- **WHEN** the readout runs for an experiment with a GA4 property
- **THEN** it shows sessions and each key event's count for the range, in the property's time zone
- **AND** they equal the GA4 UI for the same property and dates

#### Scenario: Vercel numbers come from the API when it answers

- **WHEN** the experiment has a Vercel project and Vercel's analytics API answers for it
- **THEN** the readout shows page views outside the experiment's download path, each tracked download's count from its download page views, and the tracked custom event's total as a cross-check
- **AND** they equal the Vercel dashboard for the same dates, Production only

#### Scenario: Vercel is marked dashboard-only when the API doesn't answer

- **WHEN** the experiment has a Vercel project and Vercel's analytics API doesn't answer for it, or answers without counts
- **THEN** the readout shows "read from the Vercel dashboard" with Vercel's status, the dashboard link and the dates to set, in place of the numbers
- **AND** the matching checkpoint columns show "—"

#### Scenario: An experiment without GA4 or Vercel shows no usage section

- **WHEN** the registry gives the experiment neither a GA4 property nor a Vercel project
- **THEN** the readout says the experiment has no site analytics registered, and shows search numbers only
