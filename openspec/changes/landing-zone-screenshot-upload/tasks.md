## 1. User outcomes (from spec scenarios)

- [ ] 1.1 A school calendar becomes a list of events — a visitor uploads a school calendar PDF and sees one row per event with date, time or "All day", and title (carried from the first change's 1.1; a real calendar is the dogfood check, 4.4)
- [ ] 1.2 A screenshot becomes a list of events — a visitor drops or picks a PNG, JPEG or WebP screenshot or photo and sees its events as rows, the same as for a PDF
- [ ] 1.3 A pasted image or text becomes a list of events — a visitor presses Cmd+V or Ctrl+V anywhere on the page (outside a text field) with an image or text on the clipboard and gets events
- [ ] 1.4 Several screenshots of one email become one list — a visitor adds 2 to 5 overlapping screenshots, presses "Find dates", and an event shown on two screenshots is listed once
- [ ] 1.5 A sixth image is turned away — with 5 images chosen, a sixth image or a PDF is refused with a line saying why, and the 5 stay
- [ ] 1.6 A large photo is shrunk to fit — images that together are over 4 MB are shrunk in the browser and sent, not refused
- [ ] 1.7 A file over the limits is turned away before upload — an unsupported file (a `.heic` included, with a way round it), a PDF over 4 MB or 10 pages, or pasted text over 20,000 characters is refused with the limit it broke, and nothing is sent
- [ ] 1.8 A PDF with no dates says so — a PDF with no events shows *No dates found* and the upload area is ready again
- [ ] 1.9 A screenshot or paste with no dates says so — an image or paste with no events shows *No dates found* and the upload area is ready again
- [ ] 1.10 A visitor over the rate limit is told to wait — a sixth read in an hour, however many images each held, says when to try again, and the model isn't called
- [ ] 1.11 Each upload says what kind it was — `upload_started` and `upload_rejected` carry the kind (PDF, images, pasted images, pasted text) and image count, and no content
- [ ] 1.12 The page says nothing is stored — one line by the upload area says what visitors upload or paste is read to find the dates and never stored
- [ ] 1.13 No copy is kept after extraction — after a PDF, image or paste is read, nothing of it or its events is left in storage, the database or logs
- [ ] 1.14 The page's name doesn't say PDF — the heading, tab title and share card show the new name, none says "PDF to calendar", and the page is still at `/pdf-to-calendar`

## 2. Page shell

The tool stays in the hub app at `app/pdf-to-calendar/`. Dev server: `pnpm dev`; the page is at `http://localhost:3000/pdf-to-calendar`.

- [ ] 2.1 New name and copy from Figma `02.2` (`12:96`): heading, intro, upload label and hint, privacy line; `layout.tsx` title, Open Graph and Twitter titles say "Dates to calendar" (working title), description still mentions PDF (D9) (1.12, 1.14)
- [ ] 2.2 Chosen-images list under the upload area from `02.2` (`12:157`): name, size and Remove per image, a count in the hint, and a "Find dates in N images" button (D5)
- [ ] 2.3 New preview states reachable with `?preview=` outside production: `chosen`, `sixth`, `pdfmix`, `heic`, `toolong`, matching `12:157`, `12:188`, `12:233`, `12:257`, `12:264`
- [ ] 2.4 Check the shell against the `02.2` frames at 480 and 1024 with screenshots in the PR

## 3. Implementation

Tests first for each item (failing test, then code).

- [ ] 3.1 Limits in `lib/landing-zone/limits.ts`: accepted kinds (PDF, PNG, JPEG, WebP), up to 5 images, no PDF with images, text up to 20,000 characters, `.heic`/`.heif` refused with a way round it; first-bytes checks for PNG, JPEG and WebP alongside `looksLikePdf`; a test for each refusal message (D6) (1.5, 1.7)
- [ ] 3.2 Image shrink in `lib/landing-zone/shrink.ts`, reusing ELK's `shrinkSize`, `ShrinkDeps` and `browserShrink`: each image gets 3.8 MB / n, sent as is if under its share, otherwise JPEG at a long side of 2560 px stepping down 20% to no less than 1280 px; tests with injected deps for 1 and 5 images, and for an image that can't fit (D3) (1.6)
- [ ] 3.3 Page upload flow in `page.tsx`: images join the list and wait for the button; a PDF starts at once when no images are chosen; the request is `multipart/form-data` with `pdf`, `image` × n or `text`; shrink runs on "Find dates" (D2, D3, D5) (1.2, 1.4, 1.5)
- [ ] 3.4 Page-wide paste: a `paste` listener on `document` adds pasted images to the list or starts a text read, ignored in inputs and textareas, during a read and once results show (D4) (1.3)
- [ ] 3.5 Route takes the form: one PDF, up to 5 images or one text field, never mixed; re-checks count, first bytes, 4 MB in total, PDF pages and text length before the rate limit; 413, 415 or 422 as today; tests for each kind and each refusal (D2) (1.2, 1.3, 1.5, 1.7)
- [ ] 3.6 Extraction in `lib/landing-zone/extract.ts`: build the request from `input_file`, up to 5 `input_image` parts (`detail: "high"`, in order) or `input_text`; add the overlap line to the instructions; schema and `cleanEvents` unchanged; tests on the built request for each kind (D1) (1.2, 1.3, 1.4)
- [ ] 3.7 No dates for images and paste: the empty-list path shows *No dates found* for every kind, with the upload area cleared and ready (1.8, 1.9)
- [ ] 3.8 Rate limit counts one read once, whatever it holds; route test with a 5-image read then the sixth read refused (D7) (1.10)
- [ ] 3.9 Nothing stored for any kind: the no-storage route test covers an image read and a text read; the log line adds `kind` and `images` counts and nothing else (1.13)
- [ ] 3.10 Analytics: `kind` and `image_count` join the allow-list; `upload_started` and `upload_rejected` carry them, `paste_image` only when every image was pasted; tests that no content gets through (D8) (1.11)
- [ ] 3.11 Dogfood script reads PNG, JPEG and WebP; each top-level file is one read, each subfolder one read of up to 5 images; shrinks with `sharp` to the same budget; prints kind, image count, events and token use (D10)
- [ ] 3.12 Upload error copy that says "PDF" for every kind (for example the bare 413 line) is reworded to fit images and paste

## 4. QA

- [ ] 4.1 Manual walkthrough on the preview at 480 and 1024: drop a screenshot → Find dates; paste 3 overlapping screenshots → one list; paste text; drop a PDF; then a sixth image, a PDF with images, a `.heic` and over-long text are each refused (1.2–1.9, 1.14). Also the first change's steps on this page: edit and untick → download .ics and open it in a calendar app → Add to Google on one row (carried 1.6) → join the waitlist, with the email saved on the preview (carried 1.10, 4.1)
- [ ] 4.2 Automated: `pnpm test` covers limits, shrink, route (each kind, mocked OpenAI), request building, rate limit, no-storage and analytics payloads
- [ ] 4.3 GA4 DebugView on the preview: one visit with `?utm_campaign=landing-zone-burst1` shows all four funnel steps once, each with the campaign, and `upload_started` with `kind` and `image_count` (carried 1.12, 1.13, 4.3; 1.11)

### Katy's steps (not code; each only on her go; carried from the first change's 4.4–4.9)

- [ ] 4.4 Dogfood check: run 5 of your own items through `bash scripts/landing-zone/run-dogfood.sh <folder>` from your terminal, at least 2 of them screenshots (a subfolder of screenshots counts as one); pass is 4 of 5 with 2 fixes or fewer each. A fail sends the prompt back to 3.6 before anything else
- [ ] 4.5 Final copy: the tool's name, upload label, refusal lines, offer heading, and the price ($70/yr or another)
- [ ] 4.6 OpenAI: top up credit and set a monthly budget on the project
- [ ] 4.7 Google Ads: create the conversion action "Landing Zone waitlist join" importing GA4 event `waitlist_join`; then OK the BHD Labs Assets row (Hub use: Ads conversion action, Product: Landing Zone). Headlines that say "PDF to Calendar" get the same copy pass as 4.5
- [ ] 4.8 Decide whether Day 0 on the Landing Zone Notion row is the day the page goes live
- [ ] 4.9 After merge and a live check: flip `burst1.json` off draft, create burst 1 (paused), then run `start` from your terminal
