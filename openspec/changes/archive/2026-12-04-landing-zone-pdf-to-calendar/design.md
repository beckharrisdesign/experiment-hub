## Context

Landing Zone has a business case and market research but no test. This change adds one public page, `/pdf-to-calendar`, inside the hub deploy: a free PDF-to-calendar tool with a priced early-access offer under the result. The page earns the visit with the search ("pdf to calendar", 5,400 US searches a month) and the offer measures willingness to pay.

Nothing like it exists at that path today: `labs.beckharrisdesign.com/pdf-to-calendar` returns 404 (checked 2026-12-04). The closest precedent is the Etsy Listing Kit, which is also its own product surface inside the hub: it has its own layout and metadata, its own GA4 surface, typed funnel events, ad attribution and a per-IP throttle. This design follows that pattern rather than inventing a second one.

## Goals / Non-Goals

**Goals:**

- A visitor turns one PDF (up to 10 pages, 4 MB) into a reviewed list of events and takes them away as .ics or single Google Calendar adds.
- The file and its events are never stored by the hub.
- Each upload's model cost is bounded, and $10 of ads can't run up an OpenAI bill.
- The burst can be read: four funnel events and one conversion, tagged by campaign.

**Non-Goals:**

- Accounts, payments, email forwarding, newsletter parsing, Outlook (wait for a keep).
- Storing files, events or history.
- Spoke pages for other searches (follow a keep or narrow).
- Time zones: events are written at the wall-clock time the PDF states (D4).
- A hub detail-page change: Landing Zone's Notion row and hub page are untouched apart from Day 0, which is Katy's call.

## User flow / IA

1. A visitor lands on `/pdf-to-calendar` from search or an ad (`utm_campaign=landing-zone-burst1`).
2. They drop or pick a PDF. The browser checks type, size (4 MB) and page count (10) before anything is sent; a file over a limit is refused with the reason (state *File refused*).
3. While the server reads it, the upload area shows *Reading your PDF…* (about 10 seconds).
4. The server returns events. If none: *No dates found*, upload area ready again. If the visitor is over the rate limit: *Rate limited*, with the time they can try again.
5. Events appear as editable rows (date, time or "All day", title), all ticked. The visitor fixes and unticks rows.
6. They download a .ics file holding only ticked rows, or press "Add to Google" on any row.
7. Under the list, the early-access offer ($70/yr) takes an email. A bad email is caught at the field (*Bad email*); a good one shows *Joined* and fires the conversion once.

One page, no navigation of its own, no link back into the hub (an ad visitor has no use for it). The footer may carry the BHD Labs privacy and terms links once those pages exist.

## Visual design / Figma

| Item                | Value |
| ------------------- | ----- |
| Primary file URL    | https://www.figma.com/design/fpVpccqh2vOrbjB1BgMZ30 (`landing-zone-pdf-to-calendar`) |
| As-is frame(s)      | Page `01 Current state` (node `5:36`): `As-is · Desktop 1024 · /pdf-to-calendar (404)` (node `5:37`). Reconstructed, not captured: the path has no page, so it renders Next.js's default not-found screen (the hub has no `app/not-found.tsx`). |
| Proposed frame(s)   | Page `02 Proposed` (node `0:1`): `Proposed · Desktop 1024` (node `2:242`), the first rough round made with the proposal. Page `02.1 Proposed — mobile and states` (node `5:40`): `Proposed · Desktop 1024` (`5:41`, unchanged copy of 02), `Proposed · Mobile 480` (`5:124`, rows stack: checkbox + title, then date, time and "Add to Google"), and states at 480 wide: `Reading` (`5:245`), `File refused` (`5:250`), `No dates found` (`5:257`), `Rate limited` (`5:264`), `Bad email` (`5:287`), `Joined` (`5:303`). **File convention:** each proposal iteration is a new numbered page (02.1, 02.2, …), never frames appended to an approved page. |
| Libraries / version | **MVDS Core** (team default library, `source: team`, confirmed with `get_libraries` 2026-12-04). Instances: `Dropzone` (default, disabled), `Button` (default lg and default, outline sm), `Checkbox` (checked, unchecked), `Input` (sm), `Field` (default, error), `Badge` (muted), `Callout` (default, with-icon). Colors are copied from MVDS `Section` and `Card` fills; type is Inter. No local components. |
| Code Connect        | None to update: every component above already maps to `@beckharrisdesign/mvds`. |
| Breakpoints         | S · 480px mobile / L · 1024px desktop (BHD Content Types) — see `rules/design-guidelines.mdc` |
| Status              | Draft for review. All copy in the frames is placeholder; Katy owns final copy and the price. |

## Decisions

**D1. Its own product surface inside the hub, like the Etsy Listing Kit.** `app/pdf-to-calendar/` gets a segment `layout.tsx` with its own title, description and Open Graph card (so the search result, the shared link and GA4's page title all say "PDF to calendar", not "BHD Labs"), and `lib/analytics/ga.ts` gets an `EXPERIMENT_SURFACES` entry: `/pdf-to-calendar` → surface "Landing Zone", type `landing`, slug `landing-zone`. Alternative considered: a standalone static landing under `public/landing/`. Rejected because the tool needs a server route anyway, and a second deploy means a second analytics setup.

**D2. The model reads the PDF directly; no separate OCR.** The extraction route (`POST /pdf-to-calendar/api/extract`, co-located as ELK's routes are) sends the file to OpenAI's Responses API as `input_file`, the same path `lib/pdf-suggest.ts` uses. OpenAI passes the model both the text layer and an image of each page, so text PDFs and scanned or photographed calendars work in one pass. Model: `gpt-6.2-sol` by default, overridable with `PDF_TO_CALENDAR_MODEL`. The answer comes back through a strict JSON schema: a list of `{ title, date (YYYY-MM-DD), start (HH:MM or null), end (HH:MM or null), allDay }`. The prompt includes today's date so the model can supply the year a school calendar leaves out, choosing the next occurrence.

**D3. Nothing stored, by construction.** The route reads the upload into memory, sends it, returns the events and drops both. It writes no file, blob, database row or log line containing file bytes, the filename or event text; logs carry only page count, event count, duration and token usage. The OpenAI request sets `store: false`. A route test asserts that an extraction writes nothing to storage or the database.

**D4. Export is built in the browser.** The .ics file is generated client-side from the ticked, edited rows (RFC 5545: all-day events as `DATE` values; timed events as floating local times with no time zone, so 8:15 AM on the PDF lands at 8:15 AM in the visitor's calendar; a timed event with no end gets one hour). "Add to Google" opens `calendar.google.com/calendar/render?action=TEMPLATE` with the same title, date and times. There's no bulk Google add, because a Google Calendar link carries one event; the .ics file is the bulk path.

**D5. Limits and cost.** The browser checks type, size and page count (via `pdf-lib`, already a dependency, so the browser and the route count pages the same way; changed from `pdfjs-dist` during apply) before sending; the route checks all three again. Size is capped at **4 MB**, not the 10 MB first proposed: Vercel refuses any function request over 4.5 MB before the route runs, and a PDF can't be shrunk in the browser without losing the text the model reads (Katy, 2026-12-04, "lets do 1 to start"). Uploading straight to a bucket and deleting after extraction would lift the cap but breaks D3, so it waits until 4 MB turns visitors away. Per-visitor limit: **5 uploads per hour per IP**, kept in module scope as ELK's evaluate route does (per warm instance, so a soft limit). The hard ceiling is a monthly budget on the OpenAI project, set by Katy, so ad traffic can't run past it. Estimated cost per upload, at the hub's recorded `gpt-6.2-sol` rates ($2 per million input tokens, $10 per million output): about $0.03 to $0.06 for 10 pages. That puts the $3 left at roughly 50 to 100 uploads, so the top-up comes before `start`. This is an estimate; the first dogfood runs report actual token usage.

**D6. The waitlist reuses the shared signup API.** The offer posts to the existing `POST /api/landing-submission` with `experiment: "landing-zone"`, `source: "pdf-to-calendar"`, and the price and UTM fields in metadata. No new route and no new table. On a 200 the page shows *Joined* and fires the GA4 event `waitlist_join` once; on a 400 it shows the field error and fires nothing. The Ads conversion action ("Landing Zone waitlist join") imports that GA4 event, the way ELK's "checkout started" imports `FormSubmit`. Katy creates the action in Google Ads; its ID goes into a BHD Labs Assets row (Hub use: Ads conversion action, Product: Landing Zone), written only with her OK. Until that row exists the ads service refuses to create the campaign, which is the safeguard `docs/ADS.md` already provides.

**D7. Funnel events follow ELK's typed pattern.** `lib/landing-zone/analytics.ts` defines the events and sends them through the hub's existing GA helper: `upload_started`, `events_extracted` (with an event count), `events_exported` (method `ics` or `google`) and `waitlist_join`, plus `upload_rejected` and `extract_failed` so drop-off at the two failure points can be seen. Every event carries the visit's UTM fields (ELK's `attributionFromLocation` moves to `lib/analytics/` so both experiments share it). No email, filename or event text is sent to GA4.

## Risks / Trade-offs

- **Extraction quality is the product.** A wrong date breaks trust faster than a missing one. Katy's 5-PDF dogfood check (4 of 5 with 2 fixes or fewer each) runs before any spend; if it fails, the prompt or schema changes before the page goes live.
- **"Nothing is stored" is the hub's promise, not OpenAI's.** With `store: false`, OpenAI still keeps API inputs for up to 30 days for abuse monitoring unless the account has zero data retention. The page line says *we* don't store the file, which is true; whether to add "the AI provider may keep it briefly for safety checks" is a copy call for Katy.
- **The rate limit is soft.** Module-scope counts reset when an instance recycles, and a determined visitor can spread across instances. The OpenAI budget is what actually caps spend.
- **Year guessing.** A calendar without a year can be read into the wrong one near a school-year boundary. Rows are editable and the date is shown in full, so a wrong year is visible before export.
- **Floating times.** A visitor in another time zone from the school gets the wall-clock time, which is right for school events but means no time-zone conversion at all.
- **Busy results page.** Free converters already rank (Taskade, App Store apps, a Product Hunt launch), so organic traffic is slow; the $10 burst is the fast read, and about 10 clicks gives a direction, not proof.
