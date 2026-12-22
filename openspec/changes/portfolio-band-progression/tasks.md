## 1. User outcomes (from spec scenarios)

Each item is one spec scenario, with the same title. Ticked only when seen on
the live site, or in the `--local` preview of it, at the widths named.

- [ ] 1.1 Header and footer are the same darkest green on every page. A visitor sees `#0B191A` top and bottom on Home, Consulting, About, an arc page and a case study, with nothing darker on the page.
- [ ] 1.2 Every hero uses the same ground. A visitor clicking Home → arc page → case study sees one `#1A3233` hero each time, lighter than the header, including the case-study summary.
- [ ] 1.3 The closing steps back down to the hero's green. At the end of a case study, a visitor sees Related on the page ground `#203E40`, then the CTA alone on a `#1A3233` band, then the footer.
- [ ] 1.4 Sections alternate in turn. A visitor scrolling Consulting, an arc page or a case study sees body sections go `#203E40`, `#264A4D`, `#203E40` … and stop at the closing band.
- [ ] 1.5 The tint runs the full width at any size. At 1440, 1024, 480 and 390px, each section's colour reaches both edges of the window, with no stripes between blocks.
- [ ] 1.6 Super's blocks stay where Super put them. Every Notion block keeps its parent and order, and a page with no H2 shows no alternation and no error.
- [ ] 1.7 Every text colour passes on every ground. Headings, body text, accent and muted text are all 4.5:1 or more on every band and card; the lowest is muted on a card over 300, at about 4.63:1.
- [ ] 1.8 Section sets point at the shared tokens. Katy can recolour a band by changing one §1 token and see every section that uses it follow.
- [ ] 1.9 One aqua across the site. Links, buttons and accent titles are all `#B8E3E5` on every page, and the site check passes.

## 2. Prototype shell

No `experiments/<slug>/prototype/`: this change edits the live site's CSS
and components. The prototype is the live pages wearing this repo's
`public/super/` through the existing harness.

- [ ] 2.1 *(Blocked in this cloud session: the proxy refuses beckharrisdesign.com.)* Confirm the harness runs: `pnpm super:preview -- --local --only consulting,caseStudy` writes screenshots at 1440 / 1024 / 390. It needs network access to beckharrisdesign.com; this cloud session's proxy blocks it, so run from Katy's machine or use the Super MCP `preview_site` as the fallback.
- [x] 2.2 Add 480px to `VIEWPORTS` in `scripts/super-css/harness.mjs` (S breakpoint, design.md table). Keep the existing three.
- [ ] 2.3 Capture a "before" set to `experiments/super-css-control/docs/band-colors-2026-12/before/` for 4.1's side-by-side.

## 3. Implementation

Tests first for each script and component (`rules/vitest-conventions.mdc`).
Decision numbers are from design.md.

- [x] 3.1 **Contrast script (D9).** Write `tests/scripts/super-contrast.test.ts` first, failing. Then add `scripts/super-css/contrast.mjs`: it reads §1 tokens from `site.css`, checks 1000 / body / 900 / 800 against 100 / 200 / 250 / 300 and the 6% card over 250 / 300, and exits 1 below 4.5:1. Call it from `check.mjs`.
- [x] 3.2 **Retired-colour test (spec 4, "Fails until").** Write `tests/scripts/super-band-tokens.test.ts` first, failing. It fails if `site.css` contains `#ADDFE3`, `#A3DADF`, `#2F3636`, `#173638`, `#143639`, `#163031`, `#204243`, `#102D2F`, `#1E474B`, or `rgb(30 71 75`, anywhere but a comment. It also fails if a `--close-*`, `--rb-*`, `--th-*`, `--ab-*` or `--arc-*` colour isn't a `var()`.
- [x] 3.3 **§1 scale (D1).** Add `--band-100/200/250/300`, `--band-200-rgb`, `--ink-800/900/1000`, `--ink-body`, `--card-overlay` (6%) and `--card-overlay-hover` (10%). Remap the MVDS roles, `--accent-rgb` and `--primary-1…5`, and add `html:root { --color-bg-default: var(--band-250) }`.
- [x] 3.4 **Header (D2).** Add `.super-navbar { background: var(--band-100) }` in §3, and point the frosted breadcrumb strip at `--band-100`.
- [x] 3.5 **Heroes (D3).** Point `--hero-band` / `--home-hero-bg` at 200, `--rb-ground` at 200, and `--rb-panel` and `--hero-bg` at `--card-overlay`. Move the §16 scrim to `rgb(var(--band-200-rgb) / …)`.
- [x] 3.6 **Closing and footer (D4).** In §13, point `--close-band` / `--close-page` at 200, `--close-ink` at 100, and aqua and muted at 900 / 800. Remove the 72px gap between Related and the CTA (margin only).
- [x] 3.7 **Section sets (D8).** Point every remaining `--rb-*`, `--th-*`, `--ab-*` and `--arc-*` colour at a §1 token by role. 3.2 goes green.
- [x] 3.8 **sections.js (D5).** Write `tests/scripts/super-sections.test.ts` first, against fixture DOMs: Consulting-shaped, case-study-shaped (with the closing blocks), and a no-H2 page. Assert the odd-section marks, that it stops at the closing, and that no node is moved or wrapped. Then add `components/sections.js` exporting `sectionsPass`, and run it from `loader.js` after `closingPass`.
- [ ] 3.9 **Paint and gaps (D5, D6).** *(Paint shipped with `--band-gap-half: 0.75rem`, the hero band's outset. The measurement and the divider decision wait on the preview: see 2.1.)* Paint `[data-bhd-band="b"]` with the §4 border-image at `--band-300`, with a vertical outset of `--band-gap-half`. Measure Super's block gap in the preview and set the value. If seams remain, use the padding fallback. Remove §4's between-section rules (D7).
- [x] 3.10 **Figma brand preset (D10).** *(Katy: add a new mode. Mode `Round 7 bands` (`137:0`) on `Portfolio — MVDS brand preset`. The `Dark` mode is untouched, so earlier rounds keep their colours. Adds `Band/100–300`, `Ink/500–1000`, `Ink/body`, `Card/overlay`; the MVDS roles alias them in the new mode.)* Update the "Portfolio — MVDS brand preset" collection in the `portfolio-header-hero` Figma file to the 3.3 values.
- [x] 3.11 *(Done 2026-12-17 after #782 merged, on Katy's go-ahead: theme "BHD Sep 23" dark background `#143639` → `#203E40`, navbar `#0B191A` written through `update_theme_raw`. Undo: background back to `#143639`.)* **Super dashboard (D2). Needs Katy's go-ahead before running**, because it's live on save. Use the Super MCP `set_colors` to set the navbar to `#0B191A` and the page background to `#203E40`, then check the first paint has no flash.
- [x] 3.12 **CTA-only closing (D4, Q3).** `--close-band` → 250, `--close-seam` removed, CTA band no longer reaches up to Related. `super-closing.test.ts` updated.
- [x] 3.13 **Fix: live alternation (D5).** On the live site only the H2 anchors were marked: a mark is painted by site.css, so `paintedBand()` read the pass's own paint as another band and counted each H2 twice. `markSections` now reads every block's paint before marking. Regression test added; components VERSION 25.
- [ ] 3.14 **Fix: clipped first line under some H2s (D6).** *(Proposed 2026-12-22 on draft PR, awaiting Katy's approval.)* On the live Use the Force page, the first line under "Build it together" and "Design for governance" is cut off (seen by the 2026-12-18 portfolio review, confirmed in the browser 2026-12-22). Both are odd-section H2s followed directly by a text block. Super positions its headings, so the H2's band paint (its downward `--band-gap-half` outset) is drawn after the next block's text and covers its top 0.75rem. Odd-section H2s followed by a column list (Rebuilding, "Don't reinvent the wheel") don't show it. Fix: a marked H2 keeps its upward outset only (`border-image-outset: var(--band-gap-half) 100vmax 0`); the next block's own upward outset still covers the gap. Test: `tests/scripts/super-band-heading.test.ts`. After deploy, recheck both headings and one odd section on Consulting for a 250 seam under the heading.

## 4. QA

- [ ] 4.1 **Manual walkthrough (Outcomes).** Home → an arc page → Voltron → Consulting → About in the `--local` preview at 1440, 1024, 480 and 390. Tick 1.1–1.6 and 1.9 by eye against Figma `04 Proposed` (`28:171`). Put the before / after screenshots side by side in `band-colors-2026-12/`.
- [ ] 4.2 **Checks that matter at this width.**
  - **Hero step (D7):** check the 200 → 250 hero step at 1440. Add the 1px `--band-300` rule under the hero only if it merges.
  - **Super UI on 250:** check that the search popover and dialogs on the new 250 ground still read.
- [ ] 4.3 **Automated smoke.** `pnpm test tests/scripts/super-` (contrast, band tokens, sections, plus the existing super-* suites, which still pass), then `node scripts/super-css/check.mjs` exits 0. That covers 1.7 and 1.8.
- [ ] 4.4 **After deploy.** `node scripts/super-css/check.mjs` reports FRESH, and the Super MCP `preview_site` `source: live` shows the 04 colours on Consulting and Voltron.
