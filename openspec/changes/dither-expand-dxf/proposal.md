## Human anchor

> "ok so help me define the tasks to expand dithering now that we've passed this test"

Katy, 2026-12-22. The test is the week-6 rule, as her Notion task "Week 6 decision: Dither & Halftone Generator — stop or expand" states it:

> "≥ 100 impressions with any clicks → build the per-material pages (from presets.json), then the DXF converter."

The material pages shipped early, on 2026-12-01 ([`image-dithering-material-pages`](../image-dithering-material-pages/)), so the DXF converter is what's left of that rule.

## Outcomes

- **Who:** Laser makers and small shops who search by file format ("jpg to dxf", "png to dxf"), and designers who search for the look ("dither effect", "halftone generator").
- **Job:** Turn a photo or logo into a file their machine or layout accepts as-is, at the right size, without uploading it anywhere.
- **Done when:**
  - Search Console shows impressions again on the existing Dither pages, after the near-zero run since Dec 14. URL Inspection reports the home page and the five material pages indexed on `dither.beckharrisdesign.com`, with a crawl date after the Dec 7 move to the hub.
  - A weekly readout gives page views and downloads per page from GA4 (Labs property).
  - The home page targets "image dithering", "dither effect" and "halftone generator" in its title, H1 and opening copy, and the halftone mode it already has is easy to find from a halftone search.
  - A visitor can drop a JPG or PNG on `/jpg-to-dxf/`, trace it in the browser, set units (mm or inches) with a size check, and download a DXF. A `dxf_downloaded` event fires.
  - Nothing is uploaded, and the page says so in one line.
- **Decision rule at week 6 of this phase** (day 0 = `/jpg-to-dxf/` live):
  - **Keep building:** the DXF page gets 100+ impressions with any clicks, and any head term reaches the top 50.
  - **Hold:** 100+ impressions, but no clicks or no head term in the top 50. Pages stay up, no new pages.
  - **Stop:** under 100 impressions on the DXF page. The reason goes in the README, and Katy sets the status in Notion.
- **Not doing:**
  - More material pages (wood, slate, acrylic, glass and leather are live).
  - Accounts, payments, paid batch or ads. Spend waits for a keep and Katy's yes.
  - SVG to DXF, PNG to SVG or stencil pages yet.
  - Setting status anywhere but Notion.

## Why

The week-6 rule passed: **136 impressions and 4 clicks** (Search Console, Nov 23 – Dec 20; Nov 12–21 not yet read). Three things make that a thin pass:

- 105 of the 136 came in one week (Dec 3–9).
- Most days since Dec 14 show zero.
- None of the three head terms ranks.

Adding pages on top of an indexing or ranking problem would hide it, so the firm-up checks come first. The last saved readout ([Dec 10](../../../experiments/image-dithering/readouts/2026-11-12_2026-12-10.md)) had all six pages indexed, but Google last crawled them on Dec 1, before the hub started serving the site. Nothing saved in the repo yet shows a crawl since.

The DXF converter is the bigger prize. Notion keyword work (Nov 11) puts "jpg to dxf" at 1,300 US searches a month, difficulty 47, CPC $1.35, with weak sites on page 1. Its unique value is the unit check, so the file doesn't import far too big or too small.

## What changes

- **Firm-up checks.** Read Search Console for Nov 12–21. Run URL Inspection on the home and material pages. Confirm the sitemap, the canonicals and the 308 from `labs.beckharrisdesign.com/dither/*` (in `lib/static-sites.ts`).
- **Weekly readout, by extending the one we have.** `scripts/organic/readout.ts` already reads Dither's page views, sessions and download total from GA4 Labs. It doesn't split them by page, and it tracks one download event. This adds per-page rows and `dxf_downloaded` beside `png_downloaded`. Vercel Web Analytics isn't an option: it came out of Dither when the hub took the site over.
- **Head-term pass on the home page.** Title, H1, intro and FAQ. "Halftone generator" is nearly there in "Dither & Halftone Generator". "Image dithering" isn't in the title, H1 or intro, and "dither effect" appears only in the meta description. A halftone preset page follows only if the home page can't carry the term.
- **DXF converter page at `/jpg-to-dxf/`**, also written for "png to dxf" and "image to dxf converter": in-browser trace, units and size check, DXF export, one new event.

**Figma: deferred to the design step, approved by Katy 2026-12-22.** The schema asks for a first Figma round before or alongside a UI proposal. This one goes without, because the go-ahead was for the proposal only. The `/jpg-to-dxf/` round comes next, on a new page, and stops for approval before any build. The schema also requires approved frames in `design.md` before `tasks.md` is written, so the round has to happen at the design step rather than as a task inside `tasks.md`. The home page copy change needs an as-is and proposed pair there too.

## Capabilities

### New Capabilities

- `laser-dither-dxf-converter`: a page that traces a JPG or PNG in the browser, checks its real-world size in mm or inches, and downloads a DXF.

### Modified Capabilities

- `laser-dither-page`: home page title, H1, intro and FAQ target the head terms, and the page links to the converter. Its spec is still in the unarchived changes `image-dithering-build` and `image-dithering-material-pages`, not in `openspec/specs/`.
- `site-analytics-readout`: page views and downloads per page for a site the hub serves, with more than one download event.

## Impact

- **Site code:** `experiments/image-dithering/prototype/` — a new Astro page, the trace and the DXF writer, `src/lib/analytics-events.json`, `src/pages/sitemap.xml.ts`, and the home page copy in `src/components/ToolPage.astro` and `src/data/faq.ts`. `public/_sites/image-dithering/` is build output, made at deploy and gitignored, so nothing is edited there.
- **Readout code:** `lib/organic/` and `tests/organic-readout.test.ts`.
- **Tests:** unit tests for the trace, units and DXF writer. The existing SEO, sitemap, privacy, accessibility and JS-budget (60 KB gzipped) checks extend to the new page.
- **Docs:** the experiment README. Its Week 6 row is still blank and gets filled from the readout.
- **Notion, only with Katy's OK:** the new page in Key URLs, the DXF terms in Keyword family, `dxf_downloaded` as a tracked event, and this phase's checkpoints. The readout takes all of these from Notion, so it can't cover the DXF page without them.
- **Deploy:** the hub deploys Dither on merge to main. No hand deploy.
- **Spend:** none.

## Optional links

- Brief: [`experiments/image-dithering/docs/intent.md`](../../../experiments/image-dithering/docs/intent.md)
- Experiment directory: [`experiments/image-dithering/`](../../../experiments/image-dithering/)
- Readout: [`docs/ORGANIC_READOUT.md`](../../../docs/ORGANIC_READOUT.md)
- Earlier Dither changes, all still unarchived: [`image-dithering-build`](../image-dithering-build/) (the tool), [`image-dithering-material-pages`](../image-dithering-material-pages/) (the five pages), [`bde-dither-on-hub`](../bde-dither-on-hub/) (the move to the hub)
