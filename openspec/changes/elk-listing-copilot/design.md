## Context

The copilot is a new page inside the Etsy Listing Kit (`app/etsy-listing-kit/`). It ships in two
PRs ([proposal](proposal.md#what-changes)): PR 1 is the intake card, its records, its limits and
the honesty run. PR 2 hands the confirmed fields to the kit's text writer.

Two things already in the repo shape it:

- **The hub's shared OpenRouter client** (`lib/openrouter.ts`, archived as SHIPPED today,
  2026-12-10). One key, image parts, a JSON-schema check on the answer, and one ledger row per
  call with its cost (`openrouter_calls`, `openrouter_spend`). Its archive note says no
  experiment uses it yet, and the first adopter does so in its own change. This is that change.
- **The kit's look** (`app/etsy-listing-kit/elk.module.css`): Fraunces headings, Inter body,
  terracotta `#b24a2e`, ochre `#d99a2b`, accent tint `#f5e3be`, cream `#fdf3ee`. The kit doesn't
  use MVDS components, and `elk-wall-art-pack` decision 1 kept it that way.

## Goals / Non-Goals

**Goals:**

- A stranger can go from photos to a checked reading in one screen, on a phone, with Looks right
  always in reach.
- Every reading and every correction is a row, so the honesty check and a later ad burst are
  queries, not reconstructions.
- A public page with no sign-in can't run up a bill: per-visitor throttle, a daily cap, and the
  key's own cap behind both.

**Non-Goals:**

- Typed chat with the copilot.
- Steps after intake beyond PR 2's handoff.
- Changing the founder's prompt. It runs verbatim, and the gaps found in it are listed for her
  under [open questions](#open-questions).

## User flow / IA

```
/etsy-listing-kit/copilot
  Upload (photos 1–10, AI disclosure)
    → reading shown ─────────────┬─ Looks right ─→ saved (PR 1)  /  text writer output (PR 2)
    │                            └─ Fix something → focus first "check this" chip
    │                                 → edit chips in place → Looks right
    ├→ needs_new_photo → reason + upload again + manual entry
    └→ any other failure (coded) → plain sentence + Try again + manual entry
                                      → Save details → saved

/etsy-listing-kit/copilot?intake=<id>   reopens a saved reading (W&H review, support)
```

- **PR 1 ends at "saved".** After Looks right, the card stays as confirmed and a line says the
  details are saved. The page is `noindex` and linked from nowhere until PR 2 ships, so no
  stranger reaches a dead end.
- **Manual entry** saves the same seven field rows with no model value, so a failed reading still
  counts in "what did sellers say this was".
- **The honesty run** is a script, not a page. Its readings land in the same tables and reopen in
  the card at `?intake=<id>` for Katy's separate review.

## Visual design / Figma

| Item                | Value |
| ------------------- | ----- |
| Primary file URL    | [elk-listing-copilot](https://www.figma.com/design/bbgHeqnKeFEDzaNXbZZ1dQ) |
| As-is frame(s)      | Page `01 Current state`: `As-is · Desktop 1024 · Landing` (`4:5`) and `As-is · Mobile 480 · Landing` (`4:6`), screenshots of the live kit landing page taken 2026-12-10. The copilot is a new page next to this one, and burst 3's strangers started here. |
| Proposed frame(s)   | Page `02 Proposed` (round 02, rough, proposal time): the reading `1:2`, after Fix something `1:60`, needs a new photo `1:124`. Superseded on look and on editing by 02.1. Page `02.1 Proposed — review fixes, production styling, mobile`: `Mobile 480 · Reading` (`6:2`), `Mobile 480 · After an edit` (`6:71`), `Mobile 480 · Upload` (`6:142`), `Mobile 480 · Reply couldn't be read` (`6:155`), `Desktop 1024 · Reading` (`6:191`) |
| Libraries / version | None. The frames copy the kit's own values from `elk.module.css` (decision 1), like `elk-wall-art-pack`. |
| Code Connect        | N/A. The kit's components are local CSS-module markup, not MVDS components. |
| Breakpoints         | S · 480px mobile: one column, sticky action bar with Looks right and Fix something, chips at least 44px tall. L · 1024px desktop: photos left (360px selected photo and the strip), reading and chips right, actions inline under the chips. |
| Status              | Round 02.1 built 2026-12-10, waiting on Katy's review. The keychain reading is invented to show every chip state, and the upload heading and subline are draft copy. |

## Decisions

1. **The kit's look, not MVDS.** Same call as `elk-wall-art-pack` decision 1. The copilot sits
   inside the kit, and a second visual language there would read as a different product.

2. **Model calls go through `lib/openrouter.ts`.** Experiment slug `etsy-listing-kit`. This
   gives:
   - image parts
   - the schema check on the answer
   - cost per call in `openrouter_calls`
   - "nothing throws": a missing key, a refusal or a bad answer comes back as
     `{ ok: false, reason }`, which maps straight onto the failure codes (decision 6)

   The founder's 2026-08-31 rule was one product-completions key and no second provider.
   OpenRouter is now the hub's one shared key, so the rule holds. The kit's text writer keeps
   its direct OpenAI key until PR 2, which changes only its prompt, not its transport.

3. **Which model is settled by the honesty run.** Two vision candidates go through it: one
   OpenAI model and one Claude Haiku-tier model, by their OpenRouter IDs (checked against
   OpenRouter's model list when the task runs, not written from memory here). The winner is the
   one with fewer confident misses against the answer key. If they tie, the cheaper per reading
   wins. Both runs are recorded in the README.

4. **The prompt runs verbatim and is versioned.**
   - `prompt_version` is a short hash of the prompt text, stored on every intake.
   - Images go as `image_url` parts: base64 data URLs of the downscaled copies. Nothing is
     handed to the model by public URL.
   - `{{image_urls}}` is filled with "photo 1" … "photo n", so evidence can say "in photo 2".
   - `seller_notes` is empty on the page, because the page doesn't ask for notes.
   - `shop_context` is empty on the page. The honesty run passes the shop's category.

5. **The shape check.**
   - A zod schema of the founder's JSON, strict: no extra keys.
   - A refinement that the seven field keys each appear exactly once.
   - A summary-prefix check on `ok` readings.
   - On `needs_new_photo`, fields may be empty and the prefix isn't checked. The seller sees
     `photo_issues[0]` as the reason, falling back to `summary_sentence`. The prompt asks for a
     one-sentence reason but has no field for it, so this is a reading of the founder's spec
     and is listed for her in the open questions.

6. **Failure codes.** Every code ends at the manual-entry form, and every code is logged on the
   intake row:

   | Code | When |
   | --- | --- |
   | `unusable_photo` | `needs_new_photo` |
   | `bad_shape` | invalid JSON, or a missing, duplicate or unknown key |
   | `bad_summary` | an `ok` reading whose summary doesn't start "Here's what I see:" |
   | `timeout` | no answer within 45s |
   | `refused` | the provider blocked or refused the request |
   | `provider_error` | 429 or 5xx |
   | `not_configured` | no `OPENROUTER_API_KEY` |
   | `throttled` | the visitor is over the limit (decision 7) |
   | `spend_cap` | the day's cost reached the cap (decision 7) |
   | `upload_invalid` | wrong file type, too many photos, or too large |

7. **Limits.**
   - **Photos:** up to 10 photos of 10 MB each, JPG, PNG or WebP. A phone's HEIC photo is
     converted by the browser's file picker on most phones. When it isn't, it's refused with
     `upload_invalid` and a plain sentence.
   - **Downscaling:** each photo is downscaled with `sharp` (already a dependency) to 1024px on
     its long edge, JPEG quality 80. Only that copy is stored and sent.
   - **Throttle:** 5 intakes per visitor per hour. It is counted from `elk_intakes` by a salted
     hash of the IP, so it holds across serverless instances. The `evaluate` route's in-memory
     throttle doesn't, which the PRD review pointed out.
   - **Daily cap:** $1.00 a day, read from today's `openrouter_calls` for `etsy-listing-kit`
     before each call. The honesty script isn't subject to the cap.
   - **Key cap:** Katy's $10 lifetime cap on the OpenRouter key sits behind both. It doesn't
     reset, so raising it is a task before strangers arrive.

8. **Records.** Migration `040_elk_copilot_intakes.sql`, with RLS on and service-role access only,
   like `openrouter_calls`:
   - **`elk_intakes`:** `id` (uuid), `created_at`, `source` (`web` | `honesty_run`),
     `ip_hash`, `model`, `prompt_version`, `status`, `failure_code`, `summary_sentence`,
     `unclear` (jsonb), `photo_issues` (jsonb), `photo_count`, `photo_paths` (text[], emptied
     on cleanup), `confirmed_at`, `entry` (`reading` | `manual`).
   - **`elk_intake_fields`:** `intake_id`, `key`, `model_value`, `confidence`, `evidence`,
     `final_value`, `changed`. One row per key, seven per intake, written on Looks right or Save
     details.

9. **Photos.**
   - They are stored in a private bucket, `elk-copilot-photos`, at `<intake_id>/<n>.jpg`.
     Originals are never stored.
   - A daily GitHub Actions workflow, the hub's existing pattern for scheduled jobs, deletes
     objects older than 30 days and empties their `photo_paths`.
   - The intake and field rows stay, because they are the measurement.
   - `?intake=<id>` after 30 days shows the reading with a "photos deleted" note in place of
     the strip.

10. **Reopening by id.** Intake ids are random UUIDs, so the link is the access: anyone holding
    it sees that reading. That fits a page with no accounts. The fields hold what a seller
    typed about a product, nothing more, and the photos are gone after 30 days.

11. **Chips.**
    - Each chip is a button. Tapping it turns it into a text input in place. Enter or leaving
      the field keeps the value, and Escape restores it.
    - Its accessible name is "Materials: Acrylic, medium confidence, check this". The evidence
      line is linked with `aria-describedby`.
    - "check this" is a text label with a dot on the accent tint, never color alone. Its text
      uses accent ink `#7a4d12` on the tint `#f5e3be`, and evidence uses `#555555` on white;
      both pass AA.
    - Fix something moves focus to the first "check this" chip, or the first chip when there
      is none.
    - An edited chip drops "check this". The opening sentence gets a "My first reading" label
      and turns muted, and "Is that right?" stays as written.

12. **The decision-rule switch** is an env var, `ELK_COPILOT_CHECK_ALL`. Set to `1`, every chip
    shows "check this" regardless of confidence. Flipping it is a Vercel env change and a
    redeploy, which the README records when it happens.

13. **The honesty run.**
    - **Script:** `scripts/elk-copilot-honesty.ts`.
    - **Photo set:** it downloads the 38 hero images from the Notion Listing Inventory galleries
      at run time. Those URLs are signed and expire, so they are fetched, never passed on. It
      also reads Katy's phone photos from `tests/etsy-listing-kit/fixtures/copilot-photos/`,
      downscaled to 1024px before they are committed.
    - **Answer key:** `tests/etsy-listing-kit/fixtures/copilot-answer-key.json`, with an
      expected value for every field of every photo. Its `notes` field says what counts as
      right for a mockup. The script refuses any photo without a complete entry.
    - **Scoring:** values that match after normalizing (case, punctuation, word order) count as
      agreeing automatically. The rest go to a CSV where Katy marks agree or disagree, and the
      script reads that back to score.
    - **Rule check:** the term list is
      `tests/etsy-listing-kit/fixtures/copilot-banned-terms.txt`. "Reads like a title" means a
      value over 60 characters.
    - **Held-out photos:** 10 photos outside the set (5 other W&H gallery images, 5 more phone
      photos), used only to re-check a revised prompt.

14. **GA4 events**, named the kit's way (`upload_started`, `preview_viewed`):
    - `copilot_reading_shown`
    - `copilot_fix_something`
    - `copilot_field_edited`, with the field key
    - `copilot_looks_right`
    - `copilot_failure_shown`, with the code

    Each carries the intake id and goes through the kit's existing analytics helper.

15. **PR 2's handoff**, in outline:
    - `briefFromIntake()` in `brief.ts` builds a `ListingBrief` with no listing id. `what` is
      the confirmed `product_type`, and every entry's source is `seller_confirmed`. Null fields
      are left out.
    - `composer.ts` gets an intake prompt that doesn't claim the brief came from a listing.
    - The 120-character title floor is skipped for intake briefs.
    - Free or paid stays open (see below). The default drawn in PR 2 is free on the copilot
      page, with the $3 image pack offered under the text.

## Open questions

For Katy, carried from the proposal's question 4 and the design pass:

1. **Free or paid.** Whether the text writer's output after Looks right is free (the default
   above) or part of the $3 kit. It doesn't change PR 1.
2. **One unusable photo among several.** The founder's prompt judges the photo set as a whole,
   so v1 does too. A `needs_new_photo` reading shows the reason and lets the seller remove a
   photo and try again. Reading the rest past one bad photo would mean changing the prompt.
3. **The intake spec itself:**
   - Should the opening sentence state only high-confidence fields?
   - Should the prompt tell "nothing there" apart from "couldn't tell"? A product with no text
     gets an "Add" chip for `visible_text` today.
   - Should the `needs_new_photo` reason get its own field? Decision 5 reads it from
     `photo_issues[0]` for now.
   - Would "So you can check my reading before I write anything." read better as a subline
     under "Is that right?" than under the buttons?

## Risks / Trade-offs

- **The honesty set is one product type.** The phone photos are what make it say anything about
  other products, and ten photos is a small sample. The README says so next to the result.
- **Katy's corrections are the measurement and the answer key.** Writing the key before the
  run separates the two. The key still records her view of what a mockup's materials are, and
  that judgement is in the `notes` field where it can be argued with.
- **The throttle keys on IP.** Shared networks such as offices and phone carriers can
  throttle unrelated people. At five intakes an hour and today's traffic that is acceptable, and
  `throttled` failures are counted, so a problem would show.
- **A reading the seller never confirms leaves no field rows.** Abandonment then shows only as
  an intake row with no `confirmed_at`. That is enough to count it, and it can't tell which
  chip made them leave.
- **First adopter of the OpenRouter module.** `lib/openrouter.ts` has only run its probe. The
  first real images through it may turn up its edge cases, so PR 1's tests exercise it with a
  stubbed fetch, and the first production intake is Katy's.
- **The key's $10 cap doesn't reset.** The honesty run on two models over 48 photos plus the
  held-out 10 costs cents, but a burst would need the cap raised first. That is a task, not a
  surprise.
