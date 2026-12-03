# experiment-property-links Specification

## Purpose
In edit mode, an experiment's page carries a Links card: one click to every place the experiment lives or is measured (live site, Search Console, analytics, Google Ads, hosting and admin). Visitors never see it, and an experiment with nothing registered shows no card.

## Requirements

### Requirement: Edit mode lists every registered property

In edit mode, an experiment's page shows a Links panel. It groups every property the experiment has under Site, Search, Analytics, Ads, and Hosting & admin.

**Fails until:** in edit mode, Seed Organizer's page shows five links (live site, Search Console, GA4, Google Ads, Vercel) and Peace Love & Compost's shows WordPress admin and IONOS hosting.

SHALL render, in edit mode only, one labelled link per registered property, grouped in a fixed order, with empty groups left out.

#### Scenario: Seed Organizer shows its five links

- **WHEN** Katy opens `/experiments/simple-seed-organizer` in edit mode
- **THEN** the Links panel shows Live site, Search Console, Google Analytics, Google Ads and Vercel, each with the property's name or ID alongside its label

#### Scenario: Peace Love & Compost shows its admin links

- **WHEN** Katy opens `/experiments/peace-love-and-compost` in edit mode
- **THEN** the Hosting & admin group shows WordPress admin (`/wp-admin/`) and IONOS hosting, and there is no Ads group

### Requirement: Each link opens the property itself

A link lands on that property's own page in the service, not on the service's home page or an account picker.

**Fails until:** the Search Console link for `sc-domain:simpleseedorganizer.app` opens that property's overview, and the GA4 link for property 383008267 opens that property's home report.

SHALL build each service's URL from the property's identifier: Search Console by its exact property string, GA4 by property ID, Vercel by team and project, Google Ads by account and campaign.

#### Scenario: Search Console link opens the property, not the picker

- **WHEN** Katy follows an experiment's Search Console link
- **THEN** Search Console opens on that property's overview, for both URL-prefix and `sc-domain:` properties

#### Scenario: Dither shows its current and previous Search Console property

- **WHEN** Katy opens Dither's page in edit mode
- **THEN** the Search group links both `dither.beckharrisdesign.com` and the previous `dither-halftone-generator.vercel.app` property, with the previous one labelled as previous

### Requirement: Links come from data, not components

The panel reads the organic readout's registry and a small table of extras. The live site comes from the Notion row's `URL`, or the first key URL when that's empty. Adding a property is a data change only.

**Fails until:** registering a new Search Console property for an experiment makes its link appear with no change to the page or panel component.

SHALL resolve every link from the readout registry, the extras table or the Notion `URL`; no URL is written in a component.

#### Scenario: A newly registered property appears with no component change

- **WHEN** a test registry gives an experiment a Search Console property and a GA4 property
- **THEN** the resolved links include both, labelled and pointing at those properties, with no component edited

#### Scenario: Live site falls back to the first key URL

- **WHEN** an experiment's Notion `URL` is empty
- **THEN** the Live site link uses the experiment's first registered key URL

### Requirement: Visitors never see it

Property IDs and admin addresses stay off public pages, including the pages of public experiments.

**Fails until:** the public HTML of `/experiments/simple-seed-organizer` contains no Search Console, GA4, Google Ads, Vercel dashboard or `wp-admin` URL.

SHALL render the panel and resolve its links only when the edit-mode cookie is present.

#### Scenario: A visitor sees no Links panel or admin URL

- **WHEN** a visitor without the edit-mode cookie opens a public experiment that has registered properties
- **THEN** the page has no Links panel, and its HTML contains none of the panel's URLs

### Requirement: No empty panel

An experiment with nothing registered looks the same as it does today, in edit mode too.

**Fails until:** in edit mode, an experiment with no registry entry, no extras and no Notion `URL` shows no Links heading.

SHALL leave the panel out when an experiment resolves to no links.

#### Scenario: An experiment with no properties shows no panel

- **WHEN** Katy opens, in edit mode, an experiment with no registered properties and no Notion `URL`
- **THEN** no Links panel renders
