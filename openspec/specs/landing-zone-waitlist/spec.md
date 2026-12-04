# landing-zone-waitlist Specification

## Purpose
Under the PDF to calendar tool, a priced early-access offer for the automatic version takes an email and counts as Landing Zone's one Ads conversion, and each visit records the funnel steps tagged with its campaign (landing-zone-pdf-to-calendar, 2026-12-04).

## Requirements

### Requirement: A visitor can join the priced early-access list

Under the result, a priced offer for the automatic version takes an email and counts as the experiment's one conversion.

**Fails until:** joining with a test email fires the Landing Zone conversion action once and the email appears in the waitlist.

The offer SHALL show its price and SHALL fire the experiment's single Ads conversion action once per join.

#### Scenario: The offer shows its price

- **WHEN** a visitor sees the event list
- **THEN** an early-access offer SHALL appear under it with the price ($70/yr) and one email field

#### Scenario: Joining records one conversion

- **WHEN** a visitor enters a valid email and presses "Join early access"
- **THEN** the email SHALL be saved, the page SHALL confirm the join, and the conversion action SHALL fire once

#### Scenario: A bad email is caught

- **WHEN** a visitor presses "Join early access" with an empty or invalid email
- **THEN** the page SHALL say what's wrong next to the field and SHALL NOT fire the conversion

### Requirement: Each visit records the steps of the funnel

The page records four events per visit so the burst can be read: upload start, events extracted, .ics or Google add, waitlist join.

**Fails until:** one test visit that goes all the way through shows all four events in GA4, tagged with its campaign.

Each of the four events SHALL be recorded once per occurrence, carrying `utm_campaign` when the visit came from an ad.

#### Scenario: A full visit records all four steps

- **WHEN** a visitor uploads a PDF, gets events, downloads the .ics file and joins the waitlist
- **THEN** upload start, events extracted, .ics or Google add, and waitlist join SHALL each be recorded once

#### Scenario: Ad visits carry their campaign

- **WHEN** a visitor arrives with `utm_campaign=landing-zone-burst1`
- **THEN** every event recorded on that visit SHALL carry that campaign
