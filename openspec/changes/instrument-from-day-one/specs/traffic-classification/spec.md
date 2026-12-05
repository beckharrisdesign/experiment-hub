# traffic-classification

## Outcomes

See [proposal Outcomes](../../proposal.md#outcomes). Who: Katy, testing her own experiments and reading their numbers. Job: tell strangers from herself without blocking herself. Done when: items 1–4 of the proposal's list.

## ADDED Requirements

### Requirement: Katy's browsers are recognised without a flag

Once Katy has signed in to the hub's admin in a browser, everything she does in that browser is recorded and labelled as hers, with no setting to remember and no incognito window.

**Fails until:**
- A test signs in to `/admin` and then loads an experiment page. The event it sends carries `traffic_type: internal`.
- No file in the repo reads `analytics_optout`.

SHALL label every event `visitor`, `internal` or `dev`, and never suppress an Analytics event because of who sent it.

#### Scenario: Signing in to admin marks the browser

- **WHEN** Katy signs in to `/admin` on `labs.beckharrisdesign.com`
- **THEN** the browser keeps a first-party cookie on `.beckharrisdesign.com`, set by the server, that lasts at least a year
- **AND** `/admin` shows one line saying this browser is marked as hers

#### Scenario: A marked browser's visit arrives labelled and live

- **WHEN** Katy opens any `*.beckharrisdesign.com` experiment in a marked browser
- **THEN** its page views and funnel events reach the production Analytics property with `traffic_type: internal`
- **AND** they appear in Analytics' DebugView within a minute

#### Scenario: Seed Organizer marks Katy's own account

- **WHEN** Katy signs in to Simple Seed Organizer with her own account
- **THEN** the rest of that visit is labelled `internal`

#### Scenario: Katy can walk a funnel as a stranger

- **WHEN** Katy opens an experiment URL with `?as=visitor` in a marked browser
- **THEN** that tab's session is labelled `visitor`, including any Ads conversion it fires, until the tab closes or she opens a URL with `?as=me`

#### Scenario: The opt-out flag is gone

- **WHEN** a browser still has `analytics_optout` set from before
- **THEN** it is ignored, and its events are labelled like any other browser's

### Requirement: Dev traffic never reaches the production property

Localhost and preview deploys send their events somewhere Katy can test them, but never into the property her readouts read.

**Fails until:** a unit test of the property choice gives the dev property for localhost and for a Vercel preview deploy, and the production property only for a production deploy.

SHALL use the production measurement ID only on production deploys, and the Labs (dev) property everywhere else.

#### Scenario: A preview deploy sends to the dev property

- **WHEN** a page loads on a `*.vercel.app` preview or on `localhost`
- **THEN** its events go to the Labs (dev) property, labelled `dev`
- **AND** none reach the production property

#### Scenario: Production deploys send to production

- **WHEN** a page loads from the production deploy, at `labs.beckharrisdesign.com` or any other domain that deploy serves
- **THEN** its events go to the production property

### Requirement: Only strangers' conversions reach Google Ads, and readouts count only strangers

Ads can't un-count a conversion, so Katy's are never sent there. Everything that reads Analytics leaves her and dev traffic out unless asked.

**Fails until:**
- A test fires a purchase with `traffic_type: internal`. It records the Analytics event and sends no Ads `conversion`.
- The instrumentation page's 60-day event counts match a Data API query filtered to `traffic_type = visitor`.

SHALL send Google Ads conversions only for `visitor` traffic, and filter Analytics readouts to `visitor` by default.

#### Scenario: Katy's test purchase is not an Ads conversion

- **WHEN** Katy completes an ELK checkout or joins the Dropzone waitlist in a marked browser
- **THEN** Analytics records the event, labelled `internal`
- **AND** no Ads `conversion` is sent

#### Scenario: A stranger's purchase is an Ads conversion

- **WHEN** an unmarked visitor completes the same checkout
- **THEN** the Ads `conversion` is sent with the experiment's conversion label, as it is today

#### Scenario: Readouts leave internal and dev out

- **WHEN** the instrumentation page or an experiment readout reads Analytics
- **THEN** its numbers count `visitor` traffic only, and say so beside the date range
- **AND** a switch shows internal traffic alone, for checking that the wiring works
