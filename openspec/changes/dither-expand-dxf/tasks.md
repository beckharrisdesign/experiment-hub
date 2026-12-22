# Tasks: dither-expand-dxf

> Approved by Katy, 2026-12-22.
>
> §1 boxes are claims: ticked only with a dated receipt (test file, saved run, live check).
>
> **Approved design:** Figma round 02, page `02 Proposed` (1:3) in
> <https://www.figma.com/design/PFCVknUGN19X9lXDnExII1/dither-expand-dxf>, approved by Katy 2026-12-22.
>
> **Order:** §2 first. §3 and §4 can run side by side. §5 starts once §2 is written up. One pull request
> each for §3, §4 and §5, so each can be read on its own numbers.
>
> **Where:** the site is `experiments/image-dithering/prototype/`, a standalone pnpm project:
> `pnpm install --ignore-workspace`, then `pnpm dev`, `pnpm test`, `pnpm test:build`. End-to-end tests,
> benchmarks and Lighthouse run in CI. The readout is hub code (`lib/organic/`).
>
> **Katy** marks steps only she can do. Nothing in Notion changes without her OK.

## 1. User outcomes (from spec scenarios)

**Converter (`laser-dither-dxf-converter`)**

- [ ] 1.1 A logo becomes a DXF: someone drops a JPG or PNG logo, presses Download, and gets a file whose outlines match the preview, inner holes kept
- [ ] 1.2 Adjusting the trace updates the preview: moving the darkness cut-off changes the outlines, and the download uses the new ones
- [ ] 1.3 An image with nothing to trace says so: a blank picture shows "No shapes found" and what to try, and Download stays off
- [ ] 1.4 The converter works without a mouse: add, adjust, size and download by keyboard, with zero axe violations before and after an image loads
- [ ] 1.5 The file measures what was set: 100 mm or 4 in wide in the file and in LightBurn and xTool Creative Space, with height in proportion and the matching unit label
- [ ] 1.6 Switching units keeps the real size: 25.4 mm becomes 1 in, and the finished size doesn't move
- [ ] 1.7 A size that looks like a unit mix-up is flagged before download: both units show, the page asks about the other unit, and Download still works
- [ ] 1.8 No image data leaves the device during a DXF export, and the page says nothing is uploaded
- [ ] 1.9 A DXF download is counted: one `dxf_downloaded` with the unit reaches Labs and Dither's own property

**Being found (`laser-dither-page`)**

- [x] 1.10 The home page names what people search for: "image dithering", "dither effect" and "halftone generator" are in the title, H1 or intro, with the title within 60 characters
- [x] 1.11 A halftone searcher reaches halftone in one click from the intro
- [ ] 1.12 The converter page is complete for search: its own title, description, canonical, one H1, valid structured data and sitemap entry, "png to dxf" and "image to dxf converter" in the copy, and a link from the home page
- [ ] 1.13 Existing pages are indexed since the move: the home page and five material pages show a crawl after 2026-12-07, or the README says which doesn't and why
- [x] 1.14 Old Dither addresses lead to the current one: `labs.beckharrisdesign.com/dither/…` answers 308 to the same page (live check, 2026-12-22)

**Readout (`site-analytics-readout`)**

- [ ] 1.15 Each page has its own views and downloads, and the rows add up to the totals
- [ ] 1.16 A page nobody visited shows 0; a source that wasn't read shows "—" and why
- [ ] 1.17 The site total still reads as before: other experiments and the checkpoint columns don't change

## 2. Firm-up checks (no code; before the converter)

- [x] 2.1 **Katy** (keys resolve only in her terminal): run the readout for Nov 12–21, and for Nov 12 to today, both with `--save`. Google may refuse the old property, retired 2026-11-30. If it does, note that instead of leaving a gap
  - Run 2026-12-22. Google refused the old property for Nov 12–21, as expected; its stored total for Nov 12–30 is 4 impressions and 1 click. Nov 12 – Dec 22: 140 impressions, 5 clicks, position 20.1
- [x] 2.2 From the saved readout, note each page's index state and last crawl date for the home page and `/wood/`, `/slate/`, `/acrylic/`, `/glass/`, `/leather/` (1.13)
  - Read by Katy 2026-12-22: **none of the six pages is on Google.** All say "Crawled - currently not indexed". Last crawl: `/slate/` 2026-12-17, the other five 2026-12-01. On 2026-12-10 all six were "Submitted and indexed" (`readouts/2026-11-12_2026-12-10.md`), so Google dropped them in between. The live site has no technical fault (2.3), so the reason isn't known; see the README
- [x] 2.3 Check live: `sitemap.xml` lists all six pages, each canonical points to itself, nothing says `noindex`, and three `labs…/dither/` addresses answer 308 to the right page (1.14)
  - Live check run by Katy 2026-12-22: all six pages answer 200 with their own canonical and no `noindex`, the sitemap lists all six, and three labs addresses answer 308 to the right page
  - Code side, 2026-12-22: a fresh build lists six pages, each canonical points to itself, no `noindex`; `tests/lib/static-sites.test.ts` passes (17). The Dec 8 not-ready-for-search switch covers the Estate Sale Planner only, not Dither. This session's network can't open the live site
- [ ] 2.4 **Katy**, only for pages with no crawl since Dec 7: resubmit the sitemap and request indexing in Search Console
  - Read from Search Console, 2026-12-22: home, wood, acrylic and leather were last crawled Dec 1 and glass Dec 2, so all five qualify. Slate was crawled Dec 18, so it doesn't. The sitemap was last submitted Dec 1 and last read by Google Dec 14, with no errors
- [ ] 2.5 Write the findings in the README with dates, including the likely cause of the drop since Dec 14, or that it isn't known. Fill the Week 6 row from the readout on or after its date, 2026-12-24
- [x] 2.6 **Stop if the site is at fault** (blocked, wrong canonical, not indexed for a reason we can fix): fix that before starting §5. If Google just hasn't recrawled, carry on and say so
  - Neither case fits: the site has no technical fault, but Google crawled the pages and dropped them. Claude recommended holding §5 until the home page is back on Google; Katy, 2026-12-22: "Build converter anyway"

## 3. Weekly readout, page by page

The weekly run starts Tuesday, 2027-01-05, the day after the analytics digest ends, and no earlier (Katy,
2026-12-22). The code can be built before then, and the one-off readouts in §2 can happen sooner.

- [ ] 3.1 Tests first, in `tests/organic-readout.test.ts`: per-page rows that add up; 0 for an unvisited key URL; "—" with a reason when GA4 fails; two download events; today's single-event output unchanged (1.15–1.17). Save the red run
- [ ] 3.2 `lib/registry/model.ts`: read every *Tracked event* row. Today it takes only the first
- [ ] 3.3 `lib/organic/hub-ga4.ts`: page views and each download event by page path, on the Dither host, visitors only
- [ ] 3.4 `lib/organic/format.ts` and `readout.ts`: print the per-page table under the totals. Checkpoint columns stay as they are
- [ ] 3.5 Update `docs/ORGANIC_READOUT.md` with the new table and the one-command weekly run
- [ ] 3.6 **Katy**, after merge and no earlier than Tuesday, 2027-01-05: first weekly run. Run it for the last seven days with `--save`, and check that the rows add up

## 4. Home page head terms

- [x] 4.1 Tests first: the three terms, title length, the halftone link (`seo.test.ts`), and `?effect=halftone` beside `?material=` (`url.test.ts`)
- [x] 4.2 `ToolPage.astro`: title and intro as drawn. The H1 stays
- [x] 4.3 `src/lib/url.ts` and the island: `?effect=halftone#step-effect` opens step 2 with Halftone selected
- [x] 4.4 Check by hand at 1024 and 480 that the link works by mouse and keyboard, and that material pages are unchanged
  - 2026-12-22: checked with browser tests and screenshots, not by hand (`tests/e2e/halftone-link.spec.ts`). Matches the approved frames. The five material pages and the converter build to the same HTML as before
  - The link switches the tool in place, so an image that's already been added stays. In a new tab it uses its address

The two links to the converter wait for §5, so nothing points at a page that doesn't exist.

## 5. Converter page

**Prove the file first**

- [x] 5.1 Tests first for the tracer and the DXF writer: holes kept, blank image gives no outlines, specks dropped, exact width in mm and inches, right way up, unit label 4 or 1. Save the red run
- [x] 5.2 `src/engine/trace.ts`: cut-off, edge following, point reduction, 2,000 px limit
- [x] 5.3 `src/engine/dxf.ts`: AC1015, closed `LWPOLYLINE`s, `$INSUNITS`
- [x] 5.4 Make two sample files from a test logo with holes: 100 mm wide and 4 in wide
  - `experiments/image-dithering/docs/dxf-import-test/`, 2026-12-22: 14 outlines in each. ezdxf reads them back as exactly 100 × 50 mm and 4 × 2 in, with no errors ([green run](../../../experiments/image-dithering/docs/test-runs/dxf-engine-green.txt), [red run](../../../experiments/image-dithering/docs/test-runs/dxf-engine-red.txt)). That isn't LightBurn or xTool; 5.5 is
- [x] 5.5 **Katy:** open both in LightBurn and xTool Creative Space. Record the measured width, the program version, and whether "auto-detect units" was on. **If either fails, stop:** the fallback changes the spec and needs her approval
  - Katy, 2026-12-22: "go ahead and deploy and I will test in production". So the page was built before this test, and 6.5 does the job of both. The "if either fails" rule still holds
  - xTool, 100 mm: **passes.** Katy, 2026-12-22, from the live page: 3.937 in wide, which is 100 mm
  - The rest: **passes.** Katy, 2026-12-22, when asked for 4 in in xTool and both sizes in LightBurn: "the import test is good to go". She gave no measurements, versions or auto-detect setting, so those aren't recorded

**Then the page**

- [x] 5.6 Tests first: unit switching, both size-check limits and when the one-click fix shows (unit); page head, copy, sitemap, links (build); load to download, no shapes, wrong file type, keyboard, axe, privacy (end-to-end)
  - [Red run](../../../experiments/image-dithering/docs/test-runs/dxf-page-red.txt), [green run](../../../experiments/image-dithering/docs/test-runs/dxf-page-green.txt)
- [x] 5.7 Move the head, hero and image picker out of `ToolPage.astro` so both pages share them. Home and material output stays the same
- [x] 5.8 `src/pages/jpg-to-dxf.astro` and its island, as drawn at 1024 and 480, with a sample logo. Tracing runs in the worker
- [x] 5.9 The states: size check, no shapes found, tracing, not a JPG or PNG
- [x] 5.10 `dxf_downloaded` with the unit only: `analytics-events.json`, `analytics-events.ts`, `analytics.ts`, and the hub's instrumentation test
- [x] 5.11 Copy, FAQ and structured data from one source, plus the sitemap entry. Name LightBurn and xTool Creative Space only if 5.5 passed in both
  - "Which laser software is it for?" was held back until 5.5 passed. Added 2026-12-22 with the wording from the approved frames
- [x] 5.12 Home page: the line under the explainer and the new question, both linking to the converter
- [x] 5.13 Extend the JS budget test to the new page (60 KB gzipped), and run Lighthouse on it in CI (`.github/workflows/image-dithering.yml`)

## 5b. Site header (asked for by Katy, 2026-12-22)

- [x] 5b.1 Figma round 02.1 on its own page, from round 02
- [x] 5b.2 Tests first: both tools on every page and the current one marked (build); one click each way, stays in view and fits at 1024, 480 and 320, focus never hidden, axe (end-to-end)
- [x] 5b.3 `SiteHeader.astro` on every page; the converter's breadcrumb removed
- [x] 5b.4 **Katy** approves the round by merging the pull request
  - PR #787, merged 2026-12-22 at her request

## 6. QA and launch

- [x] 6.1 Compare the built page with the Figma frames at 1024 and 480
  - Matches at both sizes, apart from the browser's own slider and the question held back in 5.11
- [ ] 6.2 Walk through by hand at both sizes: drop a logo → move the cut-off → switch units → trip the size check → download. Repeat with a transparent PNG and a photo
- [ ] 6.3 CI green on each pull request. **Katy** merges; the hub deploys on merge
- [ ] 6.4 Live check: `/jpg-to-dxf/` answers 200 with its own canonical, and one real download made with `?as=me` arrives in Labs as internal traffic
- [x] 6.5 **Katy:** repeat 5.5 with a file downloaded from the live page
- [ ] 6.6 Notion, **only with Katy's OK and after 3.2 is live:** add the page to Key URLs, the DXF terms to Keyword family, `dxf_downloaded` as a tracked event, and this phase's checkpoints
- [ ] 6.7 **Katy:** resubmit the sitemap and request indexing for `/jpg-to-dxf/`
  - 2026-12-22: Google doesn't know this address yet
- [x] 6.8 Record day 0, the launch date, in the README, with the week-6 date (day 0 + 42 days)

## 7. Week 6 call

- [ ] 7.1 Weekly from 3.6 until the week-6 date: **Katy** runs the readout with `--save`
- [ ] 7.2 On the week-6 date, read the DXF page's impressions and clicks, and the best position of each head term
- [ ] 7.3 Apply the rule in [proposal.md](proposal.md) and write the result in the README, with the reason: **keep building** (100+ impressions with clicks, and a head term in the top 50), **hold** (100+ impressions but one of those missing), or **stop** (under 100)
- [ ] 7.4 **Katy** makes the call and sets the status in Notion
