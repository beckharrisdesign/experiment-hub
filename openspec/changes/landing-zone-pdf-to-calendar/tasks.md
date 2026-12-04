## 1. User outcomes (from spec scenarios)

- [ ] 1.1 A school calendar becomes a list of events — a visitor uploads a school calendar PDF and sees one row per event with date, time or "All day", and title
- [ ] 1.2 A file over the limits is turned away before upload — a visitor who picks a non-PDF, or a PDF over 10 MB or 10 pages, is told which limit it broke and nothing is sent
- [ ] 1.3 A PDF with no dates says so — a visitor whose PDF has no events is told so and can drop another file
- [ ] 1.4 A visitor over the rate limit is told to wait — a sixth upload in an hour shows when they can try again, and the model isn't called
- [ ] 1.5 Edits and unticks carry into the .ics file — a visitor's edited rows are in the download and unticked rows are not
- [ ] 1.6 One event goes to Google Calendar — "Add to Google" opens Google Calendar with that event filled in
- [ ] 1.7 The page says nothing is stored — a visitor sees one line by the upload area saying the file is read and never stored
- [ ] 1.8 No copy is kept after extraction — after an upload, no file or event text is left in storage, the database or logs
- [ ] 1.9 The offer shows its price — a visitor sees the early-access offer at $70/yr with one email field under the event list
- [ ] 1.10 Joining records one conversion — a visitor who joins sees a confirmation, their email is saved, and the conversion fires once
- [ ] 1.11 A bad email is caught — a visitor with an empty or invalid email is told what's wrong at the field and nothing fires
- [ ] 1.12 A full visit records all four steps — upload start, events extracted, .ics or Google add, and waitlist join each show once in GA4
- [ ] 1.13 Ad visits carry their campaign — every event from a visit with `utm_campaign=landing-zone-burst1` carries that campaign

## 2. Page shell

The tool lives in the hub app (design.md D1), not under `experiments/<slug>/prototype/`. Dev server: `pnpm dev`; the page is at `http://localhost:3000/pdf-to-calendar`.

- [ ] 2.1 Add `app/pdf-to-calendar/layout.tsx` with the page's own title, description and Open Graph card (copy marked placeholder until Katy's pass)
- [ ] 2.2 Add `/pdf-to-calendar` to `EXPERIMENT_SURFACES` in `lib/analytics/ga.ts` (surface "Landing Zone", type `landing`, slug `landing-zone`), with a test in the existing surface tests
- [ ] 2.3 Build `app/pdf-to-calendar/page.tsx` from Figma `02.1` (Desktop 1024 `5:41`, Mobile 480 `5:124`) on MVDS components, rendering fixture events, no network calls yet
- [ ] 2.4 Render the six states from `02.1` (Reading, File refused, No dates found, Rate limited, Bad email, Joined) from local state so each can be reached by hand
- [ ] 2.5 Check the shell against the Figma frames at 480 and 1024 with screenshots in the PR

## 3. Implementation

Tests first for each item (failing test, then code).

- [ ] 3.1 Browser checks: type, 10 MB and 10 pages (page count via `pdfjs-dist`) before upload; tests for each refusal message (1.2)
- [ ] 3.2 Extraction route `POST /pdf-to-calendar/api/extract`: server-side re-check of all three limits, OpenAI Responses API with `input_file`, `store: false`, strict JSON schema, today's date in the prompt, model from `PDF_TO_CALENDAR_MODEL` defaulting to `gpt-6.2-sol` (D2); tests with a mocked OpenAI reply, including an empty event list (1.1, 1.3)
- [ ] 3.3 Nothing stored: the route writes no file, blob, row or log line with file bytes, filename or event text; logs only page count, event count, duration and token usage; a test asserts no storage or database writes (D3, 1.8)
- [ ] 3.4 Rate limit: 5 uploads per hour per IP in module scope, refused before the OpenAI call with a retry time; tests for the sixth request and the window reset (D5, 1.4)
- [ ] 3.5 Editable rows: edit date, time, title; untick; the export button counts ticked rows (1.5)
- [ ] 3.6 `.ics` builder in `lib/landing-zone/ics.ts`: all-day as `DATE`, timed as floating local time, one-hour default when there's no end, only ticked rows; tests that the output parses and holds exactly the ticked, edited events (D4, 1.5)
- [ ] 3.7 Google Calendar link builder: one event per link with title, date and times; tests for an all-day and a timed event (D4, 1.6)
- [ ] 3.8 Privacy line next to the upload area (1.7); copy is Katy's call on whether to mention OpenAI's 30-day safety retention
- [ ] 3.9 Waitlist offer posting to `POST /api/landing-submission` with `experiment: "landing-zone"`, `source: "pdf-to-calendar"`, price and UTM fields in metadata; field error on 400, *Joined* on 200 (D6, 1.9–1.11)
- [ ] 3.10 Funnel analytics in `lib/landing-zone/analytics.ts`: `upload_started`, `events_extracted`, `events_exported`, `waitlist_join`, plus `upload_rejected` and `extract_failed`; `waitlist_join` fires only on a 200; no email, filename or event text in any event (D7, 1.10, 1.12)
- [ ] 3.11 Move `attributionFromLocation` from `lib/etsy-listing-kit/analytics.ts` to `lib/analytics/` so both experiments share it; ELK tests still pass; every Landing Zone event carries the UTM fields (1.13)
- [ ] 3.12 Dogfood script `scripts/landing-zone/dogfood.ts`: runs PDFs from a local folder through the extraction route and prints each file's events plus token usage, for Katy's 5-PDF check and the cost estimate in D5
- [ ] 3.13 Housekeeping: `git mv experiments/ai-event-landing-zone experiments/landing-zone`, fix links to it, and delete the stale "Archived" status lines in `business-case.md` and the Landing Zone row of `docs/ADS.md`
- [ ] 3.14 Ads plan `experiments/landing-zone/ads/burst1.json`: $10, 3 days, US, exact match on pdf to calendar, convert pdf to calendar, school calendar pdf to google calendar, sports schedule to calendar, pdf to ics; final URL with `utm_campaign=landing-zone-burst1`; creates paused per `docs/ADS.md`

## 4. QA

- [ ] 4.1 Manual walkthrough on the preview deploy at 480 and 1024: upload → review → edit and untick → download .ics and open it in a calendar app → Add to Google on one row → join the waitlist; then each refusal state (1.1–1.11)
- [ ] 4.2 Automated: `pnpm test` covers the limits, extraction route (mocked), no-storage check, rate limit, .ics and Google link builders, waitlist posting and analytics payloads
- [ ] 4.3 GA4 DebugView check on the preview: one full visit with `?utm_campaign=landing-zone-burst1` shows all four funnel events, each carrying the campaign (1.12, 1.13)

### Katy's steps (not code; each only on her go)

- [ ] 4.4 Dogfood check: run 5 of your own PDFs through `scripts/landing-zone/dogfood.ts`; pass is 4 of 5 with 2 fixes or fewer each. A fail sends the prompt or schema back to 3.2 before anything else
- [ ] 4.5 Final page copy and price ($70/yr, or another price)
- [ ] 4.6 OpenAI: top up credit and set a monthly budget on the project (D5)
- [ ] 4.7 Google Ads: create the conversion action "Landing Zone waitlist join" importing GA4 event `waitlist_join`; then OK the BHD Labs Assets row (Hub use: Ads conversion action, Product: Landing Zone)
- [ ] 4.8 Decide whether Day 0 on the Landing Zone Notion row is the day the page goes live
- [ ] 4.9 After merge and a live check: create burst 1 (paused), then run `start` from your terminal
