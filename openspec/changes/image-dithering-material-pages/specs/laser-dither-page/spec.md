## Outcomes

See [proposal.md](../../proposal.md) → Outcomes. This delta covers only how the main page leads to the new material pages.

## ADDED Requirements

### Requirement: The main page leads to the material pages

Someone on the main page can reach the page for their material in one click, and search engines can follow the same links.

**Fails until:** the built main page contains a plain link to each of the five material pages, following the base path.

The main page SHALL link to every material page with ordinary crawlable links (not only script-driven chips), and the link list SHALL be generated from `presets.json`.

#### Scenario: The main page links every material page

- **WHEN** the main page is built (with or without a base path)
- **THEN** it contains a crawlable link to each material page, and a preset added to `presets.json` adds a link without code changes
