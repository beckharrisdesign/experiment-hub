# experiment-analytics-property

## Outcomes

See [proposal Outcomes](../../proposal.md#outcomes). Who: Katy, checking how one experiment is doing. Job: open that experiment's analytics by name in Google Analytics, with no filter. Done when: items 1, 3 and 4 of the proposal's list.

## ADDED Requirements

### Requirement: One command gives an experiment its own Analytics property

Katy runs one command for an experiment, and it appears by name in the BHD Labs account's property picker, ready to receive data and recorded in Notion.

**Fails until:**
- The property picker for the BHD Labs account lists Etsy Listing Kit, Landing Zone, Estate Sale Planner, Best Day Ever and Dither & Halftone Generator.
- A unit test gives the provisioning script an experiment whose Notion Assets already name a property, and the script exits without calling Google.

SHALL create one property per experiment, named for it, with a web stream and the `experiment_slug` and `traffic_type` dimensions, and record its IDs on the experiment's Notion Assets row.

#### Scenario: Estate Sale Planner gets its own property

- **WHEN** Katy runs the provisioning command for `estate-sale-planner`
- **THEN** a property named "Estate Sale Planner" appears in the BHD Labs account, with a web stream for labs.beckharrisdesign.com and both custom dimensions
- **AND** the experiment's BHD Labs Assets in Notion gain a row holding the property ID and measurement ID

#### Scenario: A second property for the same experiment is refused

- **WHEN** Katy runs the provisioning command again for `estate-sale-planner`
- **THEN** the command names the existing property and exits without creating anything

#### Scenario: A new experiment gets its property when it is first instrumented

- **WHEN** the experiment-creator skill reaches an experiment's first instrumentation
- **THEN** it runs the provisioning command for that experiment, and no one picks a name, filter or ID by hand

### Requirement: An experiment's production traffic reaches its own property and Labs

Every production page view and event lands in the experiment's own property and still lands in Labs, so the one-experiment view and the all-experiments view both stay true.

**Fails until:**
- A unit test of the hub tracker shows an event on an Estate Sale Planner route configured for Labs and the Estate Sale Planner property, and an event on an Etsy Listing Kit route in the same tab configured for Labs and the Etsy Listing Kit property only.
- The built Best Day Ever and Dither pages each carry both production measurement IDs.

SHALL send each production event to Labs and to the property of the experiment whose route or site it came from, and to no other experiment's property.

#### Scenario: An Estate Sale Planner page view lands in both properties

- **WHEN** a visitor opens Estate Sale Planner in production
- **THEN** the page view reaches the Estate Sale Planner property and Labs, each with `experiment_slug: estate-sale-planner`

#### Scenario: Moving between experiments in one tab doesn't carry a property along

- **WHEN** a visitor goes from Estate Sale Planner to Etsy Listing Kit without reloading
- **THEN** Etsy Listing Kit's page view and events reach the Etsy Listing Kit property and Labs, and nothing from that route reaches the Estate Sale Planner property

#### Scenario: Best Day Ever and Dither send to both

- **WHEN** a visitor joins the Best Day Ever waitlist, or downloads a PNG from Dither
- **THEN** the event reaches that experiment's own property and Labs

#### Scenario: Previews and localhost stay out of the new properties

- **WHEN** someone opens a hub preview deployment or localhost
- **THEN** events reach Labs (dev) only, and no experiment's own property

#### Scenario: Labs keeps what it has today

- **WHEN** the collector reads Labs after this change ships
- **THEN** every experiment's events are still there with `experiment_slug`, and Etsy Listing Kit's key events, Ads conversions and Measurement Protocol purchases are unchanged
