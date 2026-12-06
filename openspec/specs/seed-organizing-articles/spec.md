# seed-organizing-articles Specification

## Purpose
Peace Love & Compost publishes articles that help readers keep track of their seeds, with Simple Seed Organizer as one option among several. Each article answers the reader's question first, names competitors' prices fairly, says plainly that Katy built Simple Seed, and publishes only with Katy's approval.

## Requirements

### Requirement: Readers can compare ways to organize seeds, honestly

PL&C articles help readers pick a way to keep track of their seeds, with Simple Seed as one option among several.

**Fails until:** the comparison article is published at Yoast SEO 85 or higher after Katy approves it, and it names Simple Seed's price, competitors' prices as listed on a stated date, and Katy's connection to the app.

Each article SHALL be drafted for Katy's review, SHALL publish only after her approval at Yoast SEO ≥85, and SHALL disclose that Katy made Simple Seed wherever it is mentioned.

#### Scenario: The comparison weighs every kind of option fairly

- **WHEN** a reader opens the seed organizing comparison
- **THEN** it SHALL cover boxes and binders, spreadsheets and apps, give each app's price (Simple Seed at $15 a year), and say plainly that Katy built Simple Seed

#### Scenario: The seed viability explainer links to Simple Seed where it fits

- **WHEN** a reader opens the "how long do seeds last" article
- **THEN** it SHALL answer the question from sources first, and any Simple Seed mention SHALL carry the disclosure and the article's campaign tag

#### Scenario: Nothing publishes without Katy

- **WHEN** an article draft is ready
- **THEN** it SHALL stay a WordPress draft until Katy approves it, and SHALL publish only with Yoast SEO at 85 or higher
