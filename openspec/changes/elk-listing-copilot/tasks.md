# Tasks — elk-listing-copilot

Two PRs (proposal, approved 2026-12-10). PR 1 is the intake. The honesty run happens between the
two, and PR 2, the handoff to the text writer, starts after its decision rule has been read.
Tests run with `./node_modules/.bin/vitest run tests/etsy-listing-kit`; the app runs with
`pnpm dev` at `http://localhost:3000/etsy-listing-kit/copilot`.

## 1. User outcomes (from spec scenarios)

From `listing-intake` (PR 1):

- [ ] 1.1 **Seller sees the reading.** A seller who uploads one to ten photos sees them as a
  numbered strip, the opening sentence and "Is that right?", a chip per field with its evidence
  line, Looks right and Fix something, and the line under them.
- [ ] 1.2 **Confidence shows on each chip.** High values show plain, medium and low show "check
  this", a null field shows "Add", and `approx_size` always shows "check this".
- [ ] 1.3 **Unclear items and photo issues are placed.** An `unclear` item that names a field
  sits in that field's evidence line, one that doesn't sits in an "I couldn't tell:" line, and a
  photo issue is a note under the strip that blocks nothing.
- [ ] 1.4 **Each chip has an accessible name.** A screen reader reads the field, value,
  confidence and "check this", with the evidence line as the description.
- [ ] 1.5 **Fix something focuses the first check.** Focus moves to the first "check this" chip,
  ready to edit, and no separate edit mode opens.
- [ ] 1.6 **An edited chip loses its check.** The chip drops "check this" and the opening
  sentence is labelled "my first reading".
- [ ] 1.7 **Looks right saves every field.** Seven field rows are saved, each with the model's
  value next to the seller's and whether it changed.
- [ ] 1.8 **A saved reading reopens.** `/etsy-listing-kit/copilot?intake=<id>` shows that
  reading with its saved values.
- [ ] 1.9 **Funnel events fire.** Reading shown, Fix something, field edited, Looks right and
  failure shown each fire once, with the intake id.
- [ ] 1.10 **Photo can't be used.** The seller sees the reason, an upload button and the
  manual-entry form, and no chips.
- [ ] 1.11 **Broken reply is never shown.** Invalid JSON, a missing, duplicate or unknown key, or
  a summary without "Here's what I see:" ends at a plain sentence, a retry and manual entry,
  logged with its code.
- [ ] 1.12 **Model call fails.** A timeout, refusal, provider error or missing key ends the same
  way, logged with its code.
- [ ] 1.13 **Visitor is throttled.** Past the limit, the seller gets manual entry and no model
  call is made.
- [ ] 1.14 **Daily spend cap is reached.** Once the day's cost reaches the cap, every intake gets
  manual entry and no model call is made.
- [ ] 1.15 **Seller is told an AI reads the photos.** The upload step says so, and that photos
  are deleted after 30 days.
- [ ] 1.16 **Old photos are deleted.** Photos older than 30 days are gone from storage, and their
  intake and field rows remain.
- [ ] 1.17 **Answer key comes first.** The honesty run refuses any photo without a complete
  answer key entry.
- [ ] 1.18 **Outputs pass the rule check.** Every `evidence` is under 12 words, no value outside
  `visible_text` uses a listed term, and no value reads like a title.
- [ ] 1.19 **Run is scored against the key.** The run reports, per field, confident
  disagreements out of how many, and null fields the key fills.
- [ ] 1.20 **Too many confident misses flags every chip.** Over the threshold, the switch is on
  and every chip shows "check this" until a revised prompt passes on 10 new photos.

From `paid-asset-pack` (PR 2):

- [ ] 1.21 **Scene copy is traceable.** Every phrase on a kit card exists in the brief with a
  named source, now including seller-confirmed fields.
- [ ] 1.22 **Generation is grounded.** The text writer makes no product claim absent from the
  brief and the photos.
- [ ] 1.23 **Tests run keyless.** The fixture suite uses the deterministic stub and calls no
  external API.
- [ ] 1.24 **Confirmed intake becomes a brief.** Looks right builds a brief from the final
  values, each marked `seller_confirmed`, with no listing id and no null fields.
- [ ] 1.25 **Intake text isn't padded.** A title from an intake brief is at most 140 characters,
  has no minimum length, and names no material, size or quality outside the brief.

## 2. Prototype shell

- [ ] 2.1 N/A. The copilot is a new page inside the kit (`app/etsy-listing-kit/copilot/`), like
  every earlier kit change.

## 3. Implementation

### PR 1 — intake

Tests are written first for 3.2–3.6 and fail until the step lands.

- [x] 3.1 **Records.** Migration `040_elk_copilot_intakes.sql`: `elk_intakes` and
  `elk_intake_fields` as in design decision 8, RLS on, service role only. Private bucket
  `elk-copilot-photos`. Applied to the hub project (`ulqdjuiffpazzixnwwso`) only with Katy's OK.
  (1.7, 1.8)
  - Applied to `ulqdjuiffpazzixnwwso` 2026-12-11 with Katy's OK. Checked: both tables have RLS
    on with no anon or authenticated access, and the bucket is private.
  - Two columns beyond decision 8. `reading` (jsonb) keeps the model's reply, so its values
    survive until Looks right and the honesty run can rule-check saved outputs. `status` gains
    `manual`, for a details-entered-by-hand row with no reading.
  - The bucket refuses anything but JPEG over 2 MB.
- [x] 3.2 **The intake module** `lib/etsy-listing-kit/intake.ts` (design decisions 4–6):
  - the founder's prompt as a constant, verbatim, and `prompt_version` as its short hash
  - the zod schema: strict, seven keys each once, summary prefix on `ok`, and the
    `needs_new_photo` reason read from `photo_issues[0]`
  - the call through `lib/openrouter.ts` with experiment `etsy-listing-kit`, images as base64
    `image_url` parts, `{{image_urls}}` as "photo 1" … "photo n", and a 45s timeout
  - every outcome mapped to a reading or one of the ten failure codes
  - tests with a stubbed fetch for each code. (1.10, 1.11, 1.12)
- [x] 3.3 **Photos.** Accept up to 10 JPG, PNG or WebP files of up to 10 MB each, refusing others
  with `upload_invalid`. Downscale each with `sharp` to 1024px on the long edge, JPEG quality 80,
  and store only that copy at `elk-copilot-photos/<intake_id>/<n>.jpg`. (1.1, 1.15)
  - Vercel refuses a request body over 4.5 MB. So the browser shrinks each photo to 1024px JPEG
    before upload, and the server runs `sharp` again on what arrives.
  - The upload hint names WebP too; the Figma frame says JPG · PNG.
- [x] 3.4 **Limits** (design decision 7). A throttle of 5 intakes per visitor per hour, counted
  from `elk_intakes` by salted IP hash. A $1.00 daily cap read from today's `openrouter_calls`
  for `etsy-listing-kit` before each call. Both return their failure code without calling the
  model. (1.13, 1.14)
  - The IP hash is an HMAC keyed with the service-role key, so there's no new secret.
  - The throttle counts only rows where a model call was made, so throttled and capped attempts
    don't extend the lockout.
- [x] 3.5 **Routes.**
  - `POST /etsy-listing-kit/api/intake`: photos in, reading or failure out, intake row written.
  - `POST /etsy-listing-kit/api/intake/confirm`: final values from Looks right or Save details,
    seven field rows written, `confirmed_at` set.
  - `GET /etsy-listing-kit/api/intake/<id>`: a saved reading for `?intake=<id>`.

  Literal `id/` segment, per the hub's route convention. (1.7, 1.8)
- [x] 3.6 **The page**, matching Figma 02.1 (`6:2`, `6:71`, `6:142`, `6:155`, `6:191`):
  - **Upload step** with the AI disclosure.
  - **Reading:** the numbered photo strip and the photo-issue note; the opening sentence with
    the "I couldn't tell:" line; chips as buttons that edit in place (Enter keeps, Escape
    restores), with accessible names and `aria-describedby` on the evidence.
  - **Actions:** Fix something focuses the first check. An edited chip drops "check this", and
    the sentence gets the "My first reading" label. A sticky action bar at 480; actions inline
    at 1024.
  - **Failure state:** a plain sentence, Try again, and the manual-entry form with Save details.
  - **Other:** reopening at `?intake=<id>` (a "photos deleted" note after 30 days);
    `noindex`, and linked from nowhere; `ELK_COPILOT_CHECK_ALL=1` puts "check this" on every
    chip.
  - Tests for each chip state and each scenario in 1.1–1.12. (1.1–1.6, 1.8, 1.10–1.12, 1.20)
  - `?fixture=` (reading, check-all, needs-new-photo, bad-shape, timeout, throttled, spend-cap)
    renders each state with no model call, off production only, for QA on previews.
- [x] 3.7 **GA4 events** through the kit's analytics helper: `copilot_reading_shown`,
  `copilot_fix_something`, `copilot_field_edited` (field key), `copilot_looks_right`,
  `copilot_failure_shown` (code), each with the intake id. (1.9)
- [x] 3.8 **Photo cleanup.** A script that deletes copilot photos older than 30 days and empties
  their `photo_paths`. A daily GitHub Actions workflow runs it, the hub's existing pattern for
  scheduled jobs. (1.16)
- [x] 3.9 **Honesty run tooling** (design decision 13):
  - `tests/etsy-listing-kit/fixtures/copilot-answer-key.json`, an empty template with one entry
    per photo and a `notes` field, for Katy to fill.
  - `tests/etsy-listing-kit/fixtures/copilot-banned-terms.txt`.
  - `scripts/elk-copilot-honesty.ts`. It downloads the 38 Notion hero images at run time, reads
    the phone photos, refuses any photo without a complete key entry, writes readings as
    `source = honesty_run`, and runs the rule check. It auto-matches normalized values, writes
    the rest to a CSV for Katy to mark, and reads her marks back to score.
  - Tests for the refusal, the rule check and the scoring. (1.17, 1.18, 1.19)
  - Built as three commands: `init` (adds a key entry per W&H hero and per phone photo), `run`
    and `score`. Each run is saved in `experiments/etsy-listing-kit/honesty/<date-set-model>/`.
  - The hero is the `Images` file named `…-hero`. "Reads like a title" means a value over 60
    characters.
- [x] 3.10 **README.** A "Listing copilot" section in `experiments/etsy-listing-kit/README.md`:
  what it tests, both decision rules, and where the honesty results will go.

### Needs Katy (between the PRs)

- [ ] K.1 **Photos.** Fifteen or more phone photos of physical products you own, downscaled to
  1024px into `tests/etsy-listing-kit/fixtures/copilot-photos/`: ten for the set, five held out.
- [ ] K.2 **Answer key.** Fill in `copilot-answer-key.json` for every photo in the set, including
  what counts as right for a mockup, before any run.
- [ ] K.3 **Review.** Open each honesty-run reading at `?intake=<id>` and confirm or correct it.
  This is the separate review record. Mark the CSV the script writes.

### Between the PRs

- [ ] 3.11 **Run the honesty check** on both candidate models (OpenRouter IDs checked against its
  model list on the day). Pick the model by design decision 3. Read the intake decision rule,
  flip `ELK_COPILOT_CHECK_ALL` if it says to, and record both runs, the choice and the rule's
  reading in the README. (1.19, 1.20)

### PR 2 — handoff

- [ ] 3.12 **Brief from intake.** `briefFromIntake()` in `brief.ts`: no listing id, `what` from
  the confirmed `product_type`, every entry sourced `seller_confirmed`, null fields left out.
  The `seller_confirmed` source is added to `BriefSource`. (1.21, 1.24)
- [ ] 3.13 **Intake prompt.** In `composer.ts`, an intake variant of the system prompt that
  doesn't claim the brief came from a listing, and no 120-character title floor for intake
  briefs. The deterministic stub covers both. (1.22, 1.23, 1.25)
- [ ] 3.14 **Handoff on the page.** Looks right shows the title, 13 tags and alt text written
  from the confirmed fields. Free by default (design decision 15), unless Katy decides otherwise
  before this task.
- [ ] 3.15 **Open the page.** Drop `noindex` and link the copilot from the kit's landing page.
- [ ] 3.16 **Before strangers.** Katy raises the OpenRouter key's $10 cap. This lands before any
  ad burst points at the copilot.
  - 2026-12-16: the stranger read moves to **burst 5**. Katy approved in chat 2026-12-16:
    "Approve, burst 4 here" (`elk-photo-size-page` design decision 6, PR #779). Burst 4 runs on the
    photo-size page and sends visitors to the kit, not the copilot; the honesty run (K.1, K.2,
    3.11) isn't done, so the copilot isn't ready for strangers yet.

## 4. QA

- [ ] 4.1 **Manual walkthrough per PR.** Previews carry no model keys by the hub's rule, so:
  - Locally and on the Vercel preview, every card state runs from fixture readings: each chip
    state, Fix something, an edit, Looks right, reopen, each failure, and manual entry. Checked
    at 480 and 1024.
  - On production (the page is `noindex` and unlinked until 3.15), Katy's own first intake runs
    a real model call, and its ledger row shows in `openrouter_spend`.
  - For PR 2, a confirmed reading shows the text writer's output.
- [ ] 4.2 **Automated.** The `tests/etsy-listing-kit` suite is green with no key set, including
  the intake module, routes, limits, chip states, cleanup, honesty tooling, and PR 2's brief and
  prompt tests.
- [ ] 4.3 **Matches Figma.** Screenshots of the built page at 480 and 1024, placed beside the
  02.1 frames on a new numbered page for Katy to compare.
