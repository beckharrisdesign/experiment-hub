# Spec: paid-asset-pack (delta)

## Outcomes

See [proposal.md](../../proposal.md#outcomes). In short: PR 2 lets the kit's text writer work
from fields a seller confirmed in the copilot, not only from a live listing. The capability
lives in `openspec/changes/elk-listing-evaluation/specs/paid-asset-pack/spec.md`; this delta
changes one of its requirements.

## MODIFIED Requirements

### Requirement: Kit wording comes from a sourced brief; text deliverables are grounded generation

A deterministic listing brief is extracted verbatim from the listing's title, description,
tags, and alt text — every phrase naming its source field — or built from the fields a seller
confirmed in the copilot, each naming `seller_confirmed` as its source. Scene-card copy quotes
the brief only. The three text deliverables (suggested title, 13 tags, per-photo alt text) are
composed by a small LLM pass grounded strictly in the brief and the photos, behind an
interface so fixtures and tests run without an API key.

**Fails until:** the brief module exists with per-phrase source attribution, a brief can be
built from a confirmed intake with no listing id, scene copy is traceable to brief entries,
the composer runs as a swappable interface (deterministic stub for tests), an intake brief
uses its own prompt with no 120-character title floor, and a wording-thin listing renders
facts-only cards regardless of the composer.

The composer SHALL make no product claim absent from the brief and the photos.

#### Scenario: Scene copy is traceable

- **WHEN** any generated template card carries a phrase
- **THEN** that phrase exists in the listing brief with a named source field (title,
  description, tag, alt text, API fact, or seller-confirmed field) — an invented phrase is a
  defect

#### Scenario: Generation is grounded

- **WHEN** the composer writes the suggested title, tags, or alt text
- **THEN** its inputs are the brief and the photos only, and its output makes no product claim
  absent from them (no materials, dimensions, or qualities the brief never stated)

#### Scenario: Tests run keyless

- **WHEN** the fixture test suite generates a kit
- **THEN** the deterministic composer stub is used and no external API is called

#### Scenario: Confirmed intake becomes a brief

- **WHEN** a seller presses Looks right on a reading
- **THEN** a brief is built from the final field values, each entry naming `seller_confirmed`,
  with no listing id, and null fields left out

#### Scenario: Intake text isn't padded

- **WHEN** the composer writes a title from an intake brief with seven short fields
- **THEN** the title is at most 140 characters, has no minimum length, and every material,
  size or quality it names is in the brief
