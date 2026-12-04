## Human anchor

> "so a dumb realization - in this format I'm not likely to have PDFs but screenshots or images or
> things on the clipboard." (founder, 2026-12-04, after the PDF to calendar page was built)

> "actually lets ship a wider acceptance dropzone" (founder, 2026-12-04)

## Outcomes

- **Who:** the same working parents as `landing-zone-pdf-to-calendar`. Their dates often aren't in a PDF
  at all. They're in a screenshot of a school app or email, a photo of a flyer on the fridge, or text
  they've copied.
- **Job:** get the dates out of whatever they have in hand, check them, and take them away as a .ics
  file or Google Calendar adds, without first turning it into a PDF.
- **Done when:**
  - The upload area on `/pdf-to-calendar` takes a PDF, a screenshot or photo (PNG, JPEG or WebP), an
    image pasted from the clipboard, or text pasted from the clipboard. Paste works anywhere on the
    page.
  - One read can hold up to 5 images, picked, dropped or pasted one after another, because a long
    school email is usually several overlapping screenshots. They go to the model together, so an
    event that shows on two screenshots comes back once. The chosen images show under the upload
    area, each removable, with a button that starts the read. A PDF or pasted text is still one per
    read, and isn't mixed with images.
  - Images are shrunk in the browser before they're sent, so a phone photo, or 5 screenshots
    together, fit under the 4 MB cap. PDFs keep their 4 MB and 10-page limits; pasted text gets its own length limit.
  - Whatever the source, the visitor gets the same editable event list, exports and waitlist offer.
    Nothing is stored, for images and text as for PDFs.
  - The upload-start event says which kind it was (PDF, image, pasted image, pasted text), with no
    content, so burst 1 shows what visitors actually bring.
  - No user-facing text calls the tool "PDF to calendar", since it isn't only PDFs anymore. The
    page heading, browser title and share card use a new name (working title "Dates to calendar";
    the final name is Katy's copy call), and the upload area's label says PDFs, screenshots and
    paste all work.
  - The URL `/pdf-to-calendar`, the analytics surface, the ad plan's keywords and other slugs keep
    "pdf" for this validation run (Katy, 2026-12-04), so burst 1 still buys the "pdf to calendar"
    search and the readout lines up with the first change. The search description still mentions
    PDFs so the page can match that search.
  - Before any spend, 4 of 5 of Katy's own items, at least 2 of them screenshots, give events she'd
    keep with 2 fixes or fewer each.
- **Carried over from `landing-zone-pdf-to-calendar`** (archived 2026-12-04, built on PR #714), now
  checked on the wider page:
  - partly verified outcomes: a real school calendar becomes events; Add to Google opens a filled-in
    event; a join saves the email and fires one conversion; a full visit records all four funnel
    steps; ad visits carry their campaign
  - preview QA: the full walkthrough at 480 and 1024, and a GA4 DebugView visit tagged
    `landing-zone-burst1`
  - Katy's launch steps: dogfood check, final copy and price, OpenAI top-up and budget, the Ads
    conversion action and its Assets row, Day 0, and burst 1 (paused, then `start`)
- **Not doing:**
  - No several PDFs in one read, and no PDFs mixed with images: a PDF can't be shrunk, so two would
    break the 4 MB cap.
  - No merging results across separate reads; each read gives its own list.
  - No HEIC from desktop. iPhone browsers already hand over a JPEG when a visitor picks a photo; a
    `.heic` file dropped on a computer is refused with a plain way round it.
  - No direct upload to storage to lift the 4 MB cap for PDFs (left open in the first change's
    design D5).
  - No change to the decision rule, the $10 burst or its keywords. Burst 1 runs on this wider page.
  - No rename of the URL, slugs, analytics surface or file paths; that waits for a keep.
  - No new Figma round. This changes the upload area's label and what it accepts, not the layout;
    the `02.1` frames stand and the copy difference is noted on the PR (Katy, 2026-12-04: "no need to
    mock up such a small thing"). A judgment call to overturn if the design pass says otherwise.

## Why

The first change built the page around the search: people type "pdf to calendar", so the page took
PDFs. The person it's for mostly doesn't have one. School dates reach parents as app notifications,
email bodies and flyers, and what a parent has on their phone is a screenshot of them. A page that
refuses those turns away the visitors most like the paid product's customer, the one who'd forward
school emails.

It also makes the burst more useful. Logging which kind each upload is shows what people bring
when they search for a PDF tool, and that is exactly what the paid product has to handle.

Images help with the 4 MB cap too. A PDF can't be shrunk in the browser without losing its text, but
an image can, the way the Etsy Listing Kit already shrinks design files. The model call stays the
same: OpenAI's Responses API takes images and text as it takes PDFs, with the same prompt, schema
and `store: false`.

## What changes

- **Name:** the heading, browser title and Open Graph card drop "PDF" for a new name (working title
  "Dates to calendar"). The URL and slugs stay.
- **Upload area:** accepts PDF, PNG, JPEG and WebP by drop or pick, up to 5 images at once; listens
  for paste on the whole page (image or text); new label and hint copy. Chosen images list under it,
  each removable, with a button that starts the read.
- **Browser:** images are shrunk to share the cap before upload (smaller each when there are more); pasted text is checked for length.
  PDFs keep their page and size checks.
- **Extraction route:** takes up to 5 images, or one PDF, or text, as a form upload; re-checks each
  kind's limits; and sends them to the model in one call as `input_image` parts, `input_file` or
  `input_text`, with the prompt told that several images may overlap. One read counts once against
  the rate limit. The same rate limit, `store: false` and
  count-only logs.
- **Analytics:** `upload_started` and `upload_rejected` carry the kind (`pdf`, `image`,
  `paste_image`, `paste_text`) and, for images, how many.
- **Dogfood script:** also reads PNG, JPEG and WebP files, and treats a subfolder of images as one
  read, so a multi-screenshot email can be checked.
- **Ads plan:** keywords and budget unchanged. Headlines that promise "PDF to Calendar" are left for
  Katy's copy pass, since the ad now leads to a page with a different name.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `pdf-to-calendar-tool`: the upload requirement widens from one PDF to one PDF, up to 5 images, or
  a paste; the
  "read and forgotten" requirement covers images and pasted text.

## Impact

- Edited: `app/pdf-to-calendar/layout.tsx` (title, description, share card), `app/pdf-to-calendar/page.tsx`, `app/pdf-to-calendar/api/extract/route.ts`,
  `lib/landing-zone/limits.ts`, `lib/landing-zone/extract.ts`, `lib/landing-zone/analytics.ts`,
  `scripts/landing-zone/dogfood.ts`, tests in `tests/landing-zone/`
- New: an image-shrink helper in `lib/landing-zone/` (ELK's `lib/etsy-listing-kit/shrink.ts` as the
  pattern)
- Spec: `openspec/specs/pdf-to-calendar-tool/spec.md` (modified)
- Notion and spend: unchanged from the first change; every step still waits for Katy's OK

## Optional links

- Previous change: `openspec/changes/archive/2026-12-04-landing-zone-pdf-to-calendar/` (PR #714)
- Specs it modifies: `openspec/specs/pdf-to-calendar-tool/spec.md`
- Figma: [landing-zone-pdf-to-calendar](https://www.figma.com/design/fpVpccqh2vOrbjB1BgMZ30), page
  `02.1 Proposed — mobile and states` (node `5:40`). No new round for this change (see Not doing).
- Image shrink precedent: `lib/etsy-listing-kit/shrink.ts`
