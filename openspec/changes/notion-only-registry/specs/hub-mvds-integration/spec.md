# hub-mvds-integration

## ADDED Requirements

### Requirement: The site map lists every public experiment in Notion

The Figma site-map tooling sees every public experiment route, read straight from Notion, without inventing experiments that were deliberately kept out.

**Fails until:** `scripts/site-map/routes.js` runs with `data/experiments.json` deleted.

SHALL build the site map's experiment routes from the BHD Labs Database: one `/experiments/<slug>` route per row with `Public` checked and a `repo` slug.

#### Scenario: Every public Notion experiment has a route

- **WHEN** the site map's experiment routes are compared against the Notion rows with `Public` checked
- **THEN** each row has its `/experiments/<slug>` route, `etsy-listing-kit` and `openspec-change-visualizer` included, and no route exists for a slug Notion lacks

#### Scenario: keyword-explorer stays out by prior decision

- **WHEN** the site map is checked for an experiment route for `keyword-explorer`
- **THEN** none exists, because it has no Notion row, matching the decision recorded in that page's own header: *"it might end up an experiment but not today"*

## REMOVED Requirements

### Requirement: The registry seed lists every real experiment

**Reason**: `data/experiments.json` is deleted by this change. Notion is the only experiment registry.

**Migration**: Replaced by "The site map lists every public experiment in Notion" above, which keeps both of its guarantees (every experiment is visible to the site-map tooling, and keyword-explorer stays out) without the file.
