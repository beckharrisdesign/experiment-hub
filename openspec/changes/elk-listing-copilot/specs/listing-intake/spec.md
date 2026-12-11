# Spec: listing-intake

## Outcomes

See [proposal.md](../../proposal.md#outcomes). In short: a seller uploads product photos, sees
what the copilot reads in them, and confirms or corrects that reading before anything is
written. The intake prompt and its copy are the founder's, quoted verbatim in the proposal.

This spec is PR 1. The handoff to the text writer (PR 2) is in
[`paid-asset-pack`](../paid-asset-pack/spec.md).

## ADDED Requirements

### Requirement: The seller sees a reading they can check

After uploading, the seller sees their photos, one sentence saying what the copilot sees, and a
chip for each field showing how sure it is and why.

**Fails until:** `/etsy-listing-kit/copilot` renders the intake card from a fixture reading,
with one chip per field in each of the three confidence states, the evidence line under every
chip, and the copy from the founder's spec.

The card SHALL show one chip for each of the seven field keys, and SHALL mark every medium,
low or `approx_size` value "check this" in text, not by color alone.

#### Scenario: Seller sees the reading

- **WHEN** a seller uploads one to ten photos and the model returns an `ok` reading
- **THEN** the photos show as a numbered strip, then the `summary_sentence` followed by "Is that
  right?", one chip per field with its evidence line, the buttons Looks right and Fix
  something, and "So you can check my reading before I write anything."

#### Scenario: Confidence shows on each chip

- **WHEN** the reading has fields at high, medium and low confidence, and one null field
- **THEN** high values show plain, medium and low values show "check this", the null field
  shows an empty chip with "Add", and `approx_size` shows "check this" whatever its confidence

#### Scenario: Unclear items and photo issues are placed

- **WHEN** an `ok` reading has an `unclear` item that names a field, another that names none,
  and a `photo_issues` entry
- **THEN** the first appears in that field's evidence line, the second in one "I couldn't
  tell:" line before "Is that right?", and the photo issue as a note under the photo strip
  that blocks nothing

#### Scenario: Each chip has an accessible name

- **WHEN** a screen reader reaches a chip
- **THEN** it reads the field, the value, the confidence and "check this" where shown, and the
  evidence line is attached to the chip as its description

### Requirement: The seller corrects the reading in place and confirms it

Any chip can be changed where it is, and Looks right saves the fields as they stand, keeping
the model's reading next to the seller's.

**Fails until:** chips edit in place, Fix something moves focus, Looks right writes the intake
and its field rows, and a saved reading reopens at `?intake=<id>`.

For every field the intake SHALL store the model's value, confidence and evidence, and the
seller's final value with whether it changed.

#### Scenario: Fix something focuses the first check

- **WHEN** a seller presses Fix something
- **THEN** focus moves to the first chip marked "check this" (or the first chip, if none is),
  ready to edit, and no separate edit mode opens

#### Scenario: An edited chip loses its check

- **WHEN** a seller changes a chip's value
- **THEN** that chip no longer shows "check this", and the opening sentence is labelled "my
  first reading"

#### Scenario: Looks right saves every field

- **WHEN** a seller presses Looks right after changing `materials` from "Acrylic" to "Resin"
- **THEN** seven field rows are saved: `materials` with model value "Acrylic", final value
  "Resin" and changed true, and the other six with final value equal to model value and
  changed false

#### Scenario: A saved reading reopens

- **WHEN** someone opens `/etsy-listing-kit/copilot?intake=<id>` for a saved intake
- **THEN** the card shows that reading and its saved final values

#### Scenario: Funnel events fire

- **WHEN** a seller sees a reading, presses Fix something, edits a chip, presses Looks right, or
  sees a failure
- **THEN** the matching GA4 event fires once, carrying the intake id, so stranger sessions can
  be read at the next ad burst

### Requirement: Every failure ends at manual entry

When the model can't read the photos, or anything else goes wrong, the seller gets a plain
reason and can still enter the details themselves. A broken reply is never shown.

**Fails until:** the intake route returns a coded failure for each case below, the page renders
the manual-entry form for every code, and each failure is logged with its code.

A reply that does not have exactly the seven field keys, each once, SHALL be treated as a
failure and never rendered.

#### Scenario: Photo can't be used

- **WHEN** the model returns `needs_new_photo` with a reason
- **THEN** the page shows that reason, an upload button and the manual-entry form, and no chips

#### Scenario: Broken reply is never shown

- **WHEN** the model's reply is not valid JSON, has a missing, duplicate or unknown field key,
  or has a summary that doesn't start "Here's what I see:"
- **THEN** no chips render, the page shows a plain sentence, a retry and the manual-entry form,
  and the failure is logged with its code

#### Scenario: Model call fails

- **WHEN** the model call times out, is refused, returns a provider error, or no API key is set
- **THEN** the page shows a plain sentence, a retry and the manual-entry form, and the failure
  is logged with its code

### Requirement: A public page stays within its cost and keeps photos briefly

Anyone can use the copilot without an account, so every call is limited, costed and logged,
and photos are not kept.

**Fails until:** the route downscales photos before the call, throttles by visitor, stops at a
daily spend cap, logs each call's cost, and a scheduled cleanup deletes photos older than 30
days.

Uploaded photos SHALL be deleted 30 days after upload.

#### Scenario: Visitor is throttled

- **WHEN** one visitor sends more intake requests than the throttle allows
- **THEN** further requests get the throttled failure and the manual-entry form, and no model
  call is made

#### Scenario: Daily spend cap is reached

- **WHEN** the day's logged model cost reaches the cap
- **THEN** every further intake that day gets the spend-cap failure and the manual-entry form,
  and no model call is made

#### Scenario: Seller is told an AI reads the photos

- **WHEN** a seller opens the upload step
- **THEN** it says the photos are read by an AI model and deleted after 30 days

#### Scenario: Old photos are deleted

- **WHEN** the cleanup runs
- **THEN** copilot photos uploaded more than 30 days ago are gone from storage, and their intake
  and field rows remain

### Requirement: The honesty check decides how far confidence is trusted

Before strangers see it, the intake runs on a fixed set of photos against an answer key
written in advance, and the result decides whether high confidence may show plain.

**Fails until:** the answer-key fixture holds an expected value for every field of every photo
in the set (W&H's 38 hero images plus at least 10 photos of physical products), the run script
scores readings against it, and the rule check runs on every saved output.

If more than 1 in 10 high-confidence values disagree with the key, over at least 40 such
values, the card SHALL show "check this" on every chip until a revised prompt passes.

#### Scenario: Answer key comes first

- **WHEN** the honesty run starts
- **THEN** it refuses to run any photo that has no complete entry in the answer key

#### Scenario: Outputs pass the rule check

- **WHEN** the rule check runs on the saved outputs
- **THEN** every `evidence` is under 12 words, no value outside `visible_text` contains a term
  from the fixed list in `tests/etsy-listing-kit`, and no value reads like a title

#### Scenario: Run is scored against the key

- **WHEN** the run finishes
- **THEN** it reports, per field, how many high-confidence values disagree with the key out of
  how many, and how many null fields the key fills

#### Scenario: Too many confident misses flags every chip

- **WHEN** more than 1 in 10 of at least 40 high-confidence values disagree with the key
- **THEN** the switch is turned on, and every chip in the card shows "check this" until a
  revised prompt scores within the rule on 10 photos outside the set
