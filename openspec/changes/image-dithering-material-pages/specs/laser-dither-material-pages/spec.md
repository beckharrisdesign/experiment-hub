## Outcomes

See [proposal.md](../../proposal.md) → Outcomes. In short: a laser maker searching for their material lands on a page about that material, with its starting-point settings already applied, and gets a laser-ready PNG.

## ADDED Requirements

### Requirement: Every material preset has its own page

A laser maker can land straight on a page for their material instead of the general tool.

**Fails until:** the built site has one page per entry in `presets.json` (wood, slate, acrylic, glass, leather) at the path given by that preset's `page.slug`, and adding a sixth preset with a `page` block produces a sixth page with no other code change.

Each preset with a `page` block SHALL produce a static page at its own path, generated from `presets.json` at build time.

#### Scenario: Each preset produces a page

- **WHEN** the site is built
- **THEN** there is one page for each of wood, slate, acrylic, glass and leather, each at its `page.slug` path, and a preset added to `presets.json` gets a page without code changes

### Requirement: The page opens with that material's settings applied

The tool on a material page is ready for that material without touching a control.

**Fails until:** loading the slate page shows invert on, contrast +25 and 300 DPI in Export, exactly as `?material=slate` does on the main page today.

A material page SHALL load the existing tool with that material's full preset applied (algorithm and tone included), the same as arriving with `?material=<id>`.

#### Scenario: The slate page applies the slate preset

- **WHEN** the slate page loads
- **THEN** the tool shows invert on, contrast +25 and 300 DPI, matching `?material=slate`, and the acrylic page shows mirror and invert on

### Requirement: Each page says what's different about its material, and that it's a starting point

Each page earns its place with advice specific to that material, and never presents untested settings as proven.

**Fails until:** each page shows its own H1, explanation and material questions, no two pages share the same explanation or question text, and every page shows the starting-point notice.

Each material page SHALL carry material-specific copy (H1, explanation built from the preset's `why` plus added advice, and material FAQ) that differs from every other page, and SHALL show a notice that its settings are a starting point to test on scrap.

#### Scenario: Pages don't repeat each other

- **WHEN** the five built pages are compared
- **THEN** each has a different H1, explanation and set of questions

#### Scenario: The starting-point notice shows

- **WHEN** any material page loads
- **THEN** it says the settings are a starting point to try on a scrap piece first

### Requirement: Each material page can be found on its own

Each page stands alone in search, with the same quality bar as the main page.

**Fails until:** each built material page has a ≤ 60-character title, a 120–160-character description, a canonical URL pointing at itself, one H1 and valid FAQPage JSON-LD; the sitemap lists all five; and Lighthouse mobile on a live material page scores ≥ 95 ×4.

Each material page SHALL ship its own title, meta description, self-referencing canonical, single H1 and FAQPage JSON-LD, SHALL appear in `sitemap.xml`, SHALL follow the configurable base path, and SHALL meet the existing Lighthouse ship gate and JS budget.

#### Scenario: Each material page is complete for search

- **WHEN** the site is built (with or without a base path)
- **THEN** every material page passes the title, description, canonical, single H1 and JSON-LD checks, and its canonical follows the base path

#### Scenario: Material pages are in the sitemap

- **WHEN** `sitemap.xml` is built
- **THEN** it lists the main page and all five material pages

#### Scenario: Lighthouse passes on a live material page

- **WHEN** Lighthouse mobile runs against a production material page
- **THEN** performance, accessibility, best practices and SEO are each ≥ 95, LCP < 1.5 s and CLS < 0.05
