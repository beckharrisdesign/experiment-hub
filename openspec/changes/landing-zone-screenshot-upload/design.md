## Context

`/pdf-to-calendar` (built on PR #714, not yet live) takes one PDF and turns it into editable events. The visitor it's for mostly holds screenshots, phone photos and copied text, not PDFs (Katy, 2026-12-04). This change widens what the upload area takes without changing what comes back: the same event list, exports and waitlist offer.

Two existing pieces set the shape. The first change's extraction route already sends the file to OpenAI's Responses API with a strict schema and `store: false`; the same call takes `input_image` and `input_text` parts, so the model, prompt and schema carry over. The Etsy Listing Kit already shrinks large images in the browser to get under Vercel's 4.5 MB request cap (`lib/etsy-listing-kit/shrink.ts`); images here use the same approach.

## Goals / Non-Goals

**Goals:**

- One read takes one PDF, up to 5 images (picked, dropped or pasted), or pasted text up to 20,000 characters, and returns one list.
- Overlapping screenshots of one email come back as one list with no repeated events.
- Images are shrunk to fit the 4 MB cap together; only PDFs and text are refused for size.
- Every read, of any kind, is still read in memory and forgotten.
- Burst 1 shows what visitors bring: each upload event carries its kind and image count.
- No visitor-facing name says "PDF to calendar".

**Non-Goals:**

- Several PDFs in a read, PDFs mixed with images, or results merged across reads.
- HEIC on desktop, direct-to-storage upload, or any rename of the URL, slugs or analytics surface.
- Changes to the results list, exports, waitlist, rate limit numbers or the ad plan's keywords and budget.

## User flow / IA

1. A visitor lands on `/pdf-to-calendar`. The heading says "Dates to calendar" (working title). The upload area says screenshots, photos, PDFs and paste all work.
2. **Images:** each image they drop, pick or paste (Cmd+V or Ctrl+V anywhere on the page, outside a text field) joins a list under the upload area, with its name, size and a Remove button. The hint counts them ("3 of 5 images"). A "Find dates in 3 images" button starts the read. A sixth image, or a PDF added to chosen images, is refused with a line saying why; the chosen images stay.
3. **PDF:** dropping or picking a PDF with no images chosen starts the read at once, as today, after the same type, size (4 MB) and page (10) checks.
4. **Pasted text:** pasting text with no images chosen starts the read at once, after the 20,000-character check.
5. A refused file says which limit it broke. A `.heic` file gets a way round it (export as JPEG on a Mac; pick from the photo library on a phone, where the browser hands over a JPEG).
6. On "Find dates", the browser shrinks the images to share the 4 MB cap, then sends them in one request. *Reading…*, *No dates found*, *Rate limited* and the results list behave as in the first change.

## Visual design / Figma

| Item                | Value |
| ------------------- | ----- |
| Primary file URL    | https://www.figma.com/design/fpVpccqh2vOrbjB1BgMZ30 (`landing-zone-pdf-to-calendar`), page `02.2 Proposed — screenshots and paste` (node `12:88`) |
| As-is frame(s)      | Page `02.1 Proposed — mobile and states` (node `5:40`): `Proposed · Mobile 480` (`5:124`) and its states `Reading` (`5:245`), `File refused` (`5:250`), `No dates found` (`5:257`), `Rate limited` (`5:264`). These are what PR #714 built, except their hint says 10 MB where the build says 4 MB. |
| Proposed frame(s)   | Page `02.2` (`12:88`), all 480 wide: `Proposed · Mobile 480 · Dates to calendar` (`12:96`, the whole page with the new name, intro, upload copy and privacy line); `State · 3 images chosen` (`12:157`); `State · Sixth image refused` (`12:188`); `State · PDF added to images` (`12:233`); `State · HEIC refused` (`12:257`); `State · Pasted text too long` (`12:264`). One local component, `Chosen image row` (`12:89`): grey thumbnail placeholder, name and size (text properties), outline sm Remove button. |
| Libraries / version | **MVDS Core**, as in 02.1: `Dropzone`, `Button` (default lg, outline sm), `Callout` (default). Colors and strokes are copied from those instances; type is Inter. |
| Code Connect        | None to update. `Chosen image row` is local to this file; in code it's a small list in `page.tsx` built from MVDS `Button`, not a new MVDS component. |
| Breakpoints         | S · 480px mobile / L · 1024px desktop (BHD Content Types) — see `rules/design-guidelines.mdc`. The chooser is a single column at both widths, so only 480 is drawn. |
| Status              | Draft for review. Copy is placeholder; the name, upload label and refusal lines are Katy's copy call. The offer heading "Never upload another PDF" is unchanged and may want the same pass. |

The proposal listed "no new Figma round" as a judgment call to overturn at design. The design pass overturns it: the chosen-images list, its Remove buttons and the "Find dates" button are new composition, not a label change, so they get a page.

## Decisions

**D1. Several images go to the model in one call.** The route sends up to 5 `input_image` parts (data URLs, `detail: "high"` so small email text stays legible) in the order chosen, plus the existing instructions with one added line: the images may be overlapping screenshots of one message, so list each event once. One call rather than one per image, because only the model can tell that the same "Picture day, Oct 3" on two screenshots is one event; merging per-image results in code would need fuzzy matching on titles. The schema and `cleanEvents` are unchanged. A PDF goes as `input_file` as now; pasted text as `input_text`.

**D2. The upload becomes a form.** The route takes `multipart/form-data` with either one `pdf` file, up to 5 `image` files, or one `text` field, and refuses a mix. This replaces the raw `application/pdf` body: a form carries several files and a kind without inventing headers. The route re-checks everything the browser checked: the count, each file's first bytes (`%PDF-`, PNG, JPEG, `RIFF…WEBP`), 4 MB for the whole request, PDF pages, text length. A request over the limits gets 413, 415 or 422 as today, before the rate limit counts it.

**D3. Images are shrunk when the read starts, to share the cap.** The budget depends on how many images there are, so shrinking waits for "Find dates". Each image gets `3.8 MB / n` (the rest leaves room for the form). One under its share goes as it is. One over it is redrawn as JPEG (screenshots and photos have nothing transparent the model needs), long side first capped at 2560 px, then stepped down by 20% at a time to no less than 1280 px, which keeps email text readable. If an image still won't fit at 1280 px the page refuses it with a plain line, though no real screenshot should get there. The new `lib/landing-zone/shrink.ts` reuses ELK's `shrinkSize`, `ShrinkDeps` and `browserShrink` and only adds the shared budget and the JPEG-only rule, so the decode and encode code isn't copied.

**D4. Paste listens on the whole page, except in fields.** A `paste` listener on `document` reads `clipboardData`: image files join the list (as `paste_image`); otherwise `text/plain` starts a text read. It does nothing when focus is in an input or textarea, so editing an event row pastes normally, and nothing while a read is running or once results show (the visitor clears them first, as with a dropped file today).

**D5. Images wait for a button; a PDF or text starts at once.** Images are the case where a visitor adds several, so they need a moment to finish adding; one image still means one click on "Find dates in 1 image". A PDF or a text paste is one per read, so waiting would add a click for nothing. The cost is a small inconsistency between kinds, which the button makes visible.

**D6. HEIC is refused with a way round.** A `.heic` or `.heif` file (by type or extension) is refused before upload with a line explaining how to get a JPEG. Converting HEIC in the browser needs a large decoder library, and iPhone browsers already convert a picked photo to JPEG, so the case is a desktop drop of an AirDropped photo. Every other non-PDF, non-image file gets the existing type refusal with the new list of accepted kinds.

**D7. One read counts once.** The per-visitor limit (5 an hour) counts requests, so a read of 5 screenshots counts the same as one PDF. Cost per read rises with images; the OpenAI monthly budget stays the hard ceiling (first change, D5).

**D8. Upload events say what kind.** `upload_started` and `upload_rejected` gain `kind` (`pdf`, `image`, `paste_image`, `paste_text`) and, for images, `image_count`. A read is `paste_image` only when every image in it was pasted; any picked or dropped image makes it `image`. Both props join the analytics allow-list; nothing about the content is sent.

**D9. A new name on the page, the old path underneath.** `layout.tsx` and the page heading use "Dates to calendar" until Katy's copy pass. The meta description keeps the word PDF ("Turn a school calendar PDF, a screenshot or a pasted email into calendar events") so the page still matches the "pdf to calendar" search burst 1 buys. URL, `EXPERIMENT_SURFACES` entry, slugs and file paths don't change.

**D10. The dogfood script reads images and folders.** Each PDF or image at the top of the folder is one read; each subfolder is one read of the images in it (up to 5), so a multi-screenshot email can be checked as the page would send it. It uses the same shrink budget (through `sharp` in Node, already a hub dependency, in place of the browser canvas) and prints token use per read. Pass stays 4 of 5 items with 2 fixes or fewer each, at least 2 of them screenshots.

## Risks / Trade-offs

- **Screenshots may read worse than PDFs.** A PDF has a text layer; a screenshot is pixels only. `detail: "high"` and the 1280 px floor are there to keep text legible, and the dogfood check requires 2 screenshots to pass before any spend.
- **Five high-detail images cost more.** Each high-detail image adds roughly 1,000 to 2,000 input tokens, so a 5-image read may cost about $0.02 more than a 10-page PDF. Logs carry the image count with token use, so the dogfood run and burst 1 give real numbers.
- **Phones have no page-wide paste.** iOS and Android only paste into a focused field, so Cmd+V is a desktop path. Phone visitors pick screenshots from their photo library through the upload area, which is the main path for them anyway. A paste field for phones waits for evidence that it's needed.
- **The model may still repeat an event across screenshots,** or drop one cut off at a screenshot's edge. Rows are editable and untickable, so a repeat costs one untick.
- **A visitor may not notice the button.** If someone drops one screenshot and waits, nothing happens. The button sits right under the list and says what it will do; burst 1's funnel (upload_started only fires on the button) shows whether people stall there.
