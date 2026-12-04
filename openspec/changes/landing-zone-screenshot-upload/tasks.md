## 1. User outcomes (from spec scenarios)

- [~] 1.1 A school calendar becomes a list of events — a visitor uploads a school calendar PDF and sees one row per event with date, time or "All day", and title (carried from the first change's 1.1; a real calendar is the dogfood check, 4.4) — *2026-12-04: route test returns a PDF's events as rows (mocked OpenAI). A real calendar is 4.4.*
- [~] 1.2 A screenshot becomes a list of events — a visitor drops or picks a PNG, JPEG or WebP screenshot or photo and sees its events as rows, the same as for a PDF — *2026-12-04: `extract-route.test.ts` (one `input_image`, high detail, same schema); `limits.test.ts`. A real screenshot read is 4.4.*
- [~] 1.3 A pasted image or text becomes a list of events — a visitor presses Cmd+V or Ctrl+V anywhere on the page (outside a text field) with an image or text on the clipboard and gets events — *2026-12-04: page-wide paste checked in the dev browser: pasted images joined the list, pasted text started a read that reached OpenAI (401, no key there); route test for text. Real paste on the preview is 4.1.*
- [~] 1.4 Several screenshots of one email become one list — a visitor adds 2 to 5 overlapping screenshots, presses "Find dates", and an event shown on two screenshots is listed once — *2026-12-04: route test: 3 images in one call, in order, with the overlap line in the prompt. Whether the model lists an overlapping event once is 4.4.*
- [x] 1.5 A sixth image is turned away — with 5 images chosen, a sixth image or a PDF is refused with a line saying why, and the 5 stay — *2026-12-04: route 422 for a sixth image and for a PDF with images; page keeps the 5 and says why (`assets/built-sixth-480.png`, `built-pdfmix-480.png`; also checked by paste in the dev browser).*
- [x] 1.6 A large photo is shrunk to fit — images that together are over 4 MB are shrunk in the browser and sent, not refused — *2026-12-04: `shrink.test.ts` (5 large screenshots fit 4 MB together; never below 1280 px).*
- [x] 1.7 A file over the limits is turned away before upload — an unsupported file (a `.heic` included, with a way round it), a PDF over 4 MB or 10 pages, or pasted text over 20,000 characters is refused with the limit it broke, and nothing is sent — *2026-12-04: `limits.test.ts` and route tests (type, HEIC, PDF size and pages, images over 4 MB, text over 20,000); `assets/built-heic-480.png`, `built-toolong-480.png`.*
- [x] 1.8 A PDF with no dates says so — a PDF with no events shows *No dates found* and the upload area is ready again — *2026-12-04: route test empty list for a PDF; *No dates found* message reworded for every kind.*
- [x] 1.9 A screenshot or paste with no dates says so — an image or paste with no events shows *No dates found* and the upload area is ready again — *2026-12-04: route test empty list for images and for text.*
- [x] 1.10 A visitor over the rate limit is told to wait — a sixth read in an hour, however many images each held, says when to try again, and the model isn't called — *2026-12-04: route test: five 5-image reads pass, the sixth read is 429 and the model was called 5 times.*
- [~] 1.11 Each upload says what kind it was — `upload_started` and `upload_rejected` carry the kind (PDF, images, pasted images, pasted text) and image count, and no content — *2026-12-04: `analytics.test.ts` (kind and image count pass, pasted text doesn't). GA4 DebugView is 4.3.*
- [x] 1.12 The page says nothing is stored — one line by the upload area says what visitors upload or paste is read to find the dates and never stored — *2026-12-04: line under the upload area (`assets/built-idle-480.png`).*
- [x] 1.13 No copy is kept after extraction — after a PDF, image or paste is read, nothing of it or its events is left in storage, the database or logs — *2026-12-04: route test: no database or disk write for image and text reads; logs carry kind and counts only.*
- [x] 1.14 The page's name doesn't say PDF — the heading, tab title and share card show the new name, none says "PDF to calendar", and the page is still at `/pdf-to-calendar` — *2026-12-04: heading, tab title and share card say "Dates to calendar" (working title); URL unchanged. The .ics PRODID changed to match.*

## 2. Page shell

The tool stays in the hub app at `app/pdf-to-calendar/`. Dev server: `pnpm dev`; the page is at `http://localhost:3000/pdf-to-calendar`.

- [x] 2.1 New name and copy from Figma `02.2` (`12:96`): heading, intro, upload label and hint, privacy line; `layout.tsx` title, Open Graph and Twitter titles say "Dates to calendar" (working title), description still mentions PDF (D9) (1.12, 1.14) — *2026-12-04: `layout.tsx` and `page.tsx`.*
- [x] 2.2 Chosen-images list under the upload area from `02.2` (`12:157`): name, size and Remove per image, a count in the hint, and a "Find dates in N images" button (D5) — *2026-12-04: list with thumbnail, name, size and Remove; hint counts; "Find dates in N images". The Dropzone's own built-in file list is cleared after each add, so only ours shows.*
- [x] 2.3 New preview states reachable with `?preview=` outside production: `chosen`, `sixth`, `pdfmix`, `heic`, `toolong`, matching `12:157`, `12:188`, `12:233`, `12:257`, `12:264` — *2026-12-04: `?preview=chosen|sixth|pdfmix|heic|toolong`.*
- [x] 2.4 Check the shell against the `02.2` frames at 480 and 1024 with screenshots in the PR — *2026-12-04: `assets/built-*.png` at 480 (all states) and 1024 (idle, chosen).*

## 3. Implementation

Tests first for each item (failing test, then code).

- [x] 3.1 Limits in `lib/landing-zone/limits.ts`: accepted kinds (PDF, PNG, JPEG, WebP), up to 5 images, no PDF with images, text up to 20,000 characters, `.heic`/`.heif` refused with a way round it; first-bytes checks for PNG, JPEG and WebP alongside `looksLikePdf`; a test for each refusal message (D6) (1.5, 1.7) — *2026-12-04: `lib/landing-zone/limits.ts` (`classifyFile`, `checkText`, `sniff`).*
- [x] 3.2 Image shrink in `lib/landing-zone/shrink.ts`, reusing ELK's `shrinkSize`, `ShrinkDeps` and `browserShrink`: each image gets 3.8 MB / n, sent as is if under its share, otherwise JPEG at a long side of 2560 px stepping down 20% to no less than 1280 px; tests with injected deps for 1 and 5 images, and for an image that can't fit (D3) (1.6) — *2026-12-04: `lib/landing-zone/shrink.ts`, `tests/landing-zone/shrink.test.ts`.*
- [x] 3.3 Page upload flow in `page.tsx`: images join the list and wait for the button; a PDF starts at once when no images are chosen; the request is `multipart/form-data` with `pdf`, `image` × n or `text`; shrink runs on "Find dates" (D2, D3, D5) (1.2, 1.4, 1.5) — *2026-12-04: the page names files itself (`upload.pdf`, `image-1`…), so visitors' filenames still never leave the browser.*
- [x] 3.4 Page-wide paste: a `paste` listener on `document` adds pasted images to the list or starts a text read, ignored in inputs and textareas, during a read and once results show (D4) (1.3) — *2026-12-04: listener re-registers with the state it reads; ignored in fields, while reading, on results and when rate limited. Pasted text with images chosen is refused, not mixed.*
- [x] 3.5 Route takes the form: one PDF, up to 5 images or one text field, never mixed; re-checks count, first bytes, 4 MB in total, PDF pages and text length before the rate limit; 413, 415 or 422 as today; tests for each kind and each refusal (D2) (1.2, 1.3, 1.5, 1.7) — *2026-12-04: `app/pdf-to-calendar/api/extract/route.ts`.*
- [x] 3.6 Extraction in `lib/landing-zone/extract.ts`: build the request from `input_file`, up to 5 `input_image` parts (`detail: "high"`, in order) or `input_text`; add the overlap line to the instructions; schema and `cleanEvents` unchanged; tests on the built request for each kind (D1) (1.2, 1.3, 1.4) — *2026-12-04: `ExtractInput` in `lib/landing-zone/extract.ts`; instructions widened from PDFs to screenshots, photos and pasted text.*
- [x] 3.7 No dates for images and paste: the empty-list path shows *No dates found* for every kind, with the upload area cleared and ready (1.8, 1.9) — *2026-12-04: see 1.8, 1.9.*
- [x] 3.8 Rate limit counts one read once, whatever it holds; route test with a 5-image read then the sixth read refused (D7) (1.10) — *2026-12-04: see 1.10.*
- [x] 3.9 Nothing stored for any kind: the no-storage route test covers an image read and a text read; the log line adds `kind` and `images` counts and nothing else (1.13) — *2026-12-04: see 1.13.*
- [x] 3.10 Analytics: `kind` and `image_count` join the allow-list; `upload_started` and `upload_rejected` carry them, `paste_image` only when every image was pasted; tests that no content gets through (D8) (1.11) — *2026-12-04: see 1.11.*
- [x] 3.11 Dogfood script reads PNG, JPEG and WebP; each top-level file is one read, each subfolder one read of up to 5 images; shrinks with `sharp` to the same budget; prints kind, image count, events and token use (D10) — *2026-12-04: `scripts/landing-zone/dogfood.ts` with sharp in place of the canvas; also says plainly when the folder doesn't exist. Not run here (needs your key).*
- [x] 3.12 Upload error copy that says "PDF" for every kind (for example the bare 413 line) is reworded to fit images and paste — *2026-12-04: no-dates, failure, rate and bare-413 lines reworded.*

## 4. QA

- [ ] 4.1 Manual walkthrough on the preview at 480 and 1024: drop a screenshot → Find dates; paste 3 overlapping screenshots → one list; paste text; drop a PDF; then a sixth image, a PDF with images, a `.heic` and over-long text are each refused (1.2–1.9, 1.14). Also the first change's steps on this page: edit and untick → download .ics and open it in a calendar app → Add to Google on one row (carried 1.6) → join the waitlist, with the email saved on the preview (carried 1.10, 4.1)
- [x] 4.2 Automated: `pnpm test` covers limits, shrink, route (each kind, mocked OpenAI), request building, rate limit, no-storage and analytics payloads — *2026-12-04: 67 tests in `tests/landing-zone/` pass.*
- [ ] 4.3 GA4 DebugView on the preview: one visit with `?utm_campaign=landing-zone-burst1` shows all four funnel steps once, each with the campaign, and `upload_started` with `kind` and `image_count` (carried 1.12, 1.13, 4.3; 1.11)

### Katy's steps (not code; each only on her go; carried from the first change's 4.4–4.9)

- [ ] 4.4 Dogfood check: run 5 of your own items through `bash scripts/landing-zone/run-dogfood.sh <folder>` from your terminal, at least 2 of them screenshots (a subfolder of screenshots counts as one); pass is 4 of 5 with 2 fixes or fewer each. A fail sends the prompt back to 3.6 before anything else
- [ ] 4.5 Final copy: the tool's name, upload label, refusal lines, offer heading, and the price ($70/yr or another)
- [ ] 4.6 OpenAI: top up credit and set a monthly budget on the project
- [ ] 4.7 Google Ads: create the conversion action "Landing Zone waitlist join" importing GA4 event `waitlist_join`; then OK the BHD Labs Assets row (Hub use: Ads conversion action, Product: Landing Zone). Headlines that say "PDF to Calendar" get the same copy pass as 4.5
- [ ] 4.8 Decide whether Day 0 on the Landing Zone Notion row is the day the page goes live
- [ ] 4.9 After merge and a live check: flip `burst1.json` off draft, create burst 1 (paused), then run `start` from your terminal
