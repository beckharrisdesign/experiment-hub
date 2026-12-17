## Human anchor

> "I want to make my next iteration of the etsy listing kit a conversational ai experiment."
> (founder, 2026-12-10, with the intake-step prompt and its user-facing copy pasted in the
> same message; both are quoted in full under "The intake step, as specified" below)

## Outcomes

- **Who:** An Etsy seller with a product photo and no listing yet, of any product type.
- **Job:** Upload a photo, see what the copilot reads in it, and confirm or correct that
  reading before anything is written. What the seller confirms becomes the facts every later
  step writes from.
- **Done when (PR 1, intake):**
  - A seller uploads one to ten photos and sees them as a numbered strip, then one sentence
    starting "Here's what I see:", followed by "Is that right?", one chip per field, and two
    buttons, Looks right and Fix something. Under them: "So you can check my reading before I
    write anything."
  - High-confidence values show plain. Medium and low show a visible "check this" marker,
    named in text, not by color alone. A field the model couldn't read shows an empty chip
    with "Add". `approx_size` always shows "check this".
  - Every chip is editable in place. Fix something moves focus to the first "check this" chip.
    A chip the seller edits loses its "check this", and the opening sentence is labelled "my
    first reading" once anything has changed. Looks right saves the fields as they stand.
  - A photo the model can't use (blurry, several unrelated products, no product) shows the
    model's one-sentence reason, an upload button and a manual-entry form. No chips.
  - **Any other failure also ends at the manual-entry form**, with a plain sentence and a retry,
    and the reason is logged with a code: a reply that doesn't have exactly the seven field
    keys once each, a summary that doesn't start "Here's what I see:", a model timeout,
    refusal or provider error, no API key, a throttled visitor, or the daily spend cap.
  - **Limits on a public endpoint:** photos are downscaled before the model call, each visitor
    is throttled, and a daily spend cap switches the page to manual entry when it is reached.
    Every model call's cost is logged.
  - **Photos:** the upload step says the photos are read by an AI model, and uploaded photos are
    deleted after 30 days. Field values are kept, because they are the measurement.
  - For every field the intake stores the model's value, confidence and evidence, and the
    seller's final value, so "how often do sellers change `materials`" is one query. Saved
    readings reopen in the card at `/etsy-listing-kit/copilot?intake=<id>`.
  - GA4 events: reading shown, Looks right, Fix something, field edited, failure shown.
- **Done when (PR 2, handoff):** Looks right passes the confirmed fields to the kit's text
  writer, which writes a title, 13 tags and alt text from them and shows the result.
- **Honesty check, run between the two PRs:**
  - **What it tests.** Whether the model invents things it can't see: materials, sizes,
    claims. Not how accurate it is in general. W&H's 38 hero images are composed mockups of
    digital embroidery patterns shown in a hoop, one product type and finished listing images,
    so they can't stand in for "any product". Ten or more phone photos of physical products
    Katy owns are added to the set.
  - **Answer key first.** Before any run, Katy records the expected value of every field for
    every photo in a fixture file, including what counts as right for a mockup (is the
    material the hoop's, the fabric's, or none, since the product is a PDF?). Readings are
    scored against the key. Her review of each reading in the card is kept as a separate
    record.
  - **Automated rule check** on every output: each `evidence` is under 12 words, no value
    outside `visible_text` contains a term from a fixed list in `tests/etsy-listing-kit`
    (marketing words and health, safety and performance claims), and no value reads like a
    title.
- **Decision rules:**
  - **Intake (read after the honesty check):** if more than 1 in 10 high-confidence values
    disagree with the key, measured over at least 40 such values, high confidence stops
    showing plain. A switch in the card puts "check this" on every chip until a revised prompt
    passes on 10 photos it hasn't seen. The share of fields left null that the key fills is
    reported next to it.
  - **Strangers (read at burst 5; moved from "the next ad burst" on 2026-12-16, see
    tasks 3.16):** the copilot stays open if at least 3 of the
    first 10 stranger sessions that reach the card press Looks right. Otherwise it closes and
    the README says why.
- **Not doing:**
  - No free-text chat. The conversation is the sentence, the chips and the two buttons, as
    specified. Typed replies to the copilot are a later question.
  - No listing copy beyond what the kit's text writer already writes. The founder's design
    notes mention a step 1 that takes the confirmed fields and a step 4 that collects real
    dimensions. Those steps aren't specified yet and aren't in this change.
  - No writes to Etsy and no seller sign-in.
  - No change to the $3 pack's landing page, upload, preview or checkout. The copilot gets its
    own page, so the burst-3 pages stay as they were measured.
  - No ad spend inside this change.

## Why

Three ad bursts have sent strangers to the kit, and none of them answered whether sellers want
it. Burst 3 (2026-12-04 → 07) measured reach, not demand: four paid clicks, three upload
starts, and two embroidery visitors who saw a preview, stayed two to three minutes and left
without checking out. Two visits can't say why. The copilot tests a different opening on its
own page: instead of a silent preview, a reading the seller confirms.

Its first move is the one a careful person would make: say what it sees, show how sure it is
and why, and ask. That is also the honest version of AI listing help. The kit's text writer
already writes a title, tags and alt text, but nothing in that pipeline has ever asked the
seller whether it knows the right things. An intake that only reports what is visible, says
null when it can't tell, and lets the seller fix any field gives every later step facts the
seller has signed off on.

It also widens the kit without another product type. The intake reads any product photo, so
it doesn't need a hoop or a frame template to be useful, which is the niche wall the August
test may have run into.

And part of it is measurable before any stranger arrives. With an answer key written first,
the W&H run shows field by field whether the model stays inside what it can see.

## The intake step, as specified

**System prompt** (verbatim):

```text
You are the intake step of a listing copilot for Etsy sellers.

TASK
Look at the product photo(s) and describe only what is visible, so the
seller can confirm or correct it before any listing copy is written.

RULES
1. Report only what you can see. Never infer materials, scent, size,
   brand, origin, or how it was made unless it is legible in the image
   (for example, text on a label).
2. For each field, give a value, a confidence of "high", "medium" or
   "low", and the visible evidence in under 12 words.
3. If you cannot tell, set value to null and confidence to "low".
   Do not guess to fill a field.
4. Do not write titles, tags, descriptions, or marketing language.
5. Do not make health, safety, or performance claims.
6. If the image is unusable (blurry, multiple unrelated products,
   no product visible), set status to "needs_new_photo" and say why in
   one sentence.

INPUT
- images: {{image_urls}}
- seller_notes: {{seller_notes_or_empty}}
- shop_context: {{shop_category_or_empty}}

OUTPUT
Return only this JSON:
{
  "status": "ok" | "needs_new_photo",
  "summary_sentence": "<one plain sentence starting 'Here's what I see:'>",
  "fields": [
    {
      "key": "product_type" | "materials" | "color" | "approx_size"
             | "style" | "visible_text" | "quantity_in_photo",
      "value": <string | null>,
      "confidence": "high" | "medium" | "low",
      "evidence": "<short visible cue>"
    }
  ],
  "unclear": ["<anything the seller should clarify>"],
  "photo_issues": ["<only if relevant>"]
}
```

**What the seller sees:**

- Opening line: the `summary_sentence`, then "Is that right?"
- Chips: one editable chip per field. High confidence shows plain. Medium and low get a visible
  "check this" marker. Null fields show an empty chip with "Add".
- Buttons: Looks right, Fix something.
- Under them: "So you can check my reading before I write anything."
- If `status` is `needs_new_photo`: the reason, an upload button, and manual entry.

**Design notes** (founder's):

- Confidence and evidence let the seller judge each field instead of trusting it blindly.
- `approx_size` is a rough estimate from the image and is marked "check this" by default. Step 4
  collects real dimensions.
- `visible_text` captures label text, the one place the model may quote what it reads.
- Confirmed or corrected fields become the input to step 1 as structured data, so how often
  sellers edit each field can be logged.

## What changes

**Two PRs**, the same pattern as `elk-wall-art-pack`:

1. **Intake.** The copilot page, the intake route, the records, the limits, and the W&H run.
   - **A copilot page** in the kit, `/etsy-listing-kit/copilot`: photo upload, then the intake
     card, with a sticky action bar so Looks right stays in reach on a phone. It shares the
     kit's layout and palette. With `?intake=<id>` it reopens a saved reading. Nothing on the
     pack's own pages changes.
   - **An intake route** that stores and downscales the photos, sends them with the prompt to a
     vision model, checks the reply against the JSON shape, and returns either the card's data
     or a coded failure. It throttles each visitor, stops at the daily spend cap, and logs each
     call's cost.
   - **Intake records** in hub Supabase: one row per intake with the model, the prompt version,
     status, failure code and photo issues, and one row per field with the model's value,
     confidence and evidence next to the seller's final value and whether they changed it.
   - **A W&H run** that downloads the 38 hero images from the Notion galleries (their file URLs
     expire, so they are fetched first, never passed on) plus Katy's own photos, runs the intake
     on each, and scores the outputs against the answer key.
2. **Handoff.** After the intake decision rule has been read. Looks right passes the confirmed
   fields to the kit's text writer and shows what it writes.
   - **This is not a plain reuse.** The writer's brief assumes a live listing: it needs a
     listing id, takes `what` from the listing's title, accepts only listing sources, and tells
     the model the brief was "extracted verbatim from a real listing". It also requires a 120 to
     140 character title, which seven short fields can't fill without padding. PR 2 adds a brief
     built from intake fields, a `seller_confirmed` source, and an intake version of the prompt
     and the title length rule.

## Capabilities

### New Capabilities

- `listing-intake`: a seller's photos become a reading they can check: one sentence, a chip per
  field with confidence and evidence, coded failure states that end at manual entry, limits on
  cost and abuse, and a record of every field the seller changed.

### Modified Capabilities

- `paid-asset-pack`: not in `openspec/specs/` yet. It lives in
  `openspec/changes/elk-listing-evaluation/`, whose "Kit wording comes from a sourced brief" and
  "Generation is grounded" requirements assume a live listing. PR 2 extends them so a brief can
  also come from fields the seller confirmed.

## Open questions for design.md

1. **Which model.** Intake needs vision. The kit's text writer prefers the vault's OpenAI key
   (founder, 2026-08-31: one product-completions key, no second provider) and keeps Haiku as
   the alternate. Which of the two reads photos better gets settled on the honesty set. The
   hub's existing per-call ledger (`openrouter_calls`, migration 039) is the default place to
   log cost.
2. **Free or paid.** Whether the text the writer produces after Looks right is free on the
   copilot page or part of the $3 kit. It decides what the stranger rule can measure past
   Looks right.
3. **One unusable photo among several.** Whether that photo is dropped with a note and the rest
   read, or the whole reading stops.
4. **Questions about the intake spec itself**, for the founder rather than for design:
   - whether the opening sentence should state only high-confidence fields, since it currently
     states medium ones as fact while their chips say "check this"
   - whether the prompt should tell "nothing there" apart from "couldn't tell": today a product
     with no text gets an "Add" chip for `visible_text`, asking for something that doesn't exist
   - whether "So you can check my reading before I write anything." reads better as a subline
     under "Is that right?" than under the buttons

**Settled here, not left for design:**

- **Fix something** focuses the first "check this" chip. Asking "What should I change?" would
  be typed chat, which this change doesn't do.
- **`unclear` and `photo_issues`** on an `ok` reading: an `unclear` item that matches a field
  goes in that field's evidence line, and any other goes in one "I couldn't tell:" line before
  "Is that right?". `photo_issues` is a short note under the photo strip that blocks nothing.
- **Photos** are deleted after 30 days.

## Impact

- New: `app/etsy-listing-kit/copilot/` (page), `app/etsy-listing-kit/api/intake/` (route),
  `lib/etsy-listing-kit/intake.ts` (prompt, call, shape check, failure codes)
- A Supabase migration for the intake and intake-field tables, and a private storage bucket
  for copilot photos with a 30-day cleanup
- A script for the honesty run, plus the answer-key fixture and the term list under
  `tests/etsy-listing-kit`
- PR 2: `lib/etsy-listing-kit/brief.ts` (brief from intake fields, `seller_confirmed` source)
  and `composer.ts` (intake prompt and title length rule)
- Tests in `tests/etsy-listing-kit`: shape check, every failure code, chip states per
  confidence, edit clearing "check this", and the rule check on saved outputs
- GA4 events for the copilot page, following the kit's existing funnel events

## Optional links

- Figma round 02 (rough): [elk-listing-copilot](https://www.figma.com/design/bbgHeqnKeFEDzaNXbZZ1dQ?node-id=0-1),
  page `02 Proposed`: frames `1:2` (the reading), `1:60` (after Fix something) and `1:124`
  (needs a new photo). Drawn before the reviews: `1:60` still shows a separate edit mode with
  Save and Cancel, which this proposal replaces with editing in place.
- Experiment directory: [`experiments/etsy-listing-kit/`](../../../experiments/etsy-listing-kit/)
- Burst 3 readout: [`experiments/etsy-listing-kit/README.md`](../../../experiments/etsy-listing-kit/README.md#burst-3-readout-inconclusive)
- Kit text writer: [`lib/etsy-listing-kit/composer.ts`](../../../lib/etsy-listing-kit/composer.ts)
