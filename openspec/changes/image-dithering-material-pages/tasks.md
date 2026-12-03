# Tasks: image-dithering-material-pages

> §1 checkboxes are claims: ticked only with a dated receipt (test file, saved run, live check).
> Approved design: Figma round **02.1**
> (<https://www.figma.com/design/MXOIDNkrCkvzfD0VIq3uFJ/image-dithering-material-pages>, page `4:3`).
> Work happens in `experiments/image-dithering/prototype/`, a standalone pnpm project:
> `pnpm install --ignore-workspace`, then `pnpm dev`, `pnpm test`, `pnpm test:build`. E2E, Lighthouse and
> benchmarks run in CI (review queue #13), not on Katy's machine.

## 1. User outcomes (from spec scenarios)

**Material pages (`laser-dither-material-pages`)**

- [x] 1.1 Each preset produces a page — a laser maker can open `/wood/`, `/slate/`, `/acrylic/`, `/glass/` or `/leather/`, and a sixth preset would get a page with no code change — `tests/build/material-pages.test.ts` ("every preset produces a page"), generated from `presets.json` via `getStaticPaths` — 2026-12-01 (`material-green.txt`)
- [x] 1.2 The slate page applies the slate preset — opening `/slate/` shows Laser export with invert on, contrast +25 and 300 DPI, matching `?material=slate`; `/acrylic/` shows mirror and invert on — `tests/unit/url.test.ts` (page material fallback; `?material=` still wins), build test (`data-page-material`); browser pane — 2026-12-01: `/slate/` reached Export with Laser + Slate pressed, invert on, mirror off, 300 DPI, URL stayed `/slate/`. E2E `tests/e2e/material-pages.spec.ts` runs in CI
- [x] 1.3 Pages don't repeat each other — each page has its own H1, explanation and questions — `material-pages.test.ts` ("no two pages share an H1, advice or question") — 2026-12-01
- [x] 1.4 The starting-point notice shows — every material page tells the reader to try the settings on scrap first — `material-pages.test.ts` (notice text: "starting point" + "scrap" on every page) — 2026-12-01; seen in the browser pane at desktop and 480 px
- [x] 1.5 Each material page is complete for search — title, description, self-canonical, one H1 and FAQPage JSON-LD pass, with and without a base path — `material-pages.test.ts` (title, description, canonical, og:url, one H1, WebApplication + FAQPage) and `seo.test.ts` (base path) — 2026-12-01
- [x] 1.6 Material pages are in the sitemap — `sitemap.xml` lists the main page and all five material pages — `seo.test.ts` (six `<loc>` entries, base path too) — 2026-12-01
- [ ] 1.7 Lighthouse passes on a live material page — mobile ≥ 95 ×4, LCP < 1.5 s, CLS < 0.05 on a production material page

**Main page (`laser-dither-page`)**

- [x] 1.8 The main page links every material page — each heading in "Settings by material" is a crawlable link to its page, generated from `presets.json` — `seo.test.ts` ("each heading in Settings by material is a plain link") — 2026-12-01; browser pane: five links `/wood/` … `/leather/`

## 2. Tests first (red)

- [x] 2.1 `tests/build/material-pages.test.ts`: one built page per preset with a `page` block (1.1); per-page title ≤ 60, description 120–160, canonical = main canonical + `<slug>/`, one H1, valid FAQPage JSON-LD, starting-point notice present (1.4, 1.5); pairwise-different H1, advice and FAQ text (1.3); base path variant (1.5)
- [x] 2.2 Extend `tests/build/seo.test.ts`: `sitemap.xml` lists six URLs (1.6); the main page has an `<a href>` to each material page inside "Settings by material" (1.8)
- [x] 2.3 Extend `tests/unit/url.test.ts`: with no query, `stateFromSearch` falls back to the page's `data-material`; a `?material=` query still wins on the main page (1.2)
- [x] 2.4 Extend `tests/unit/presets.test.ts` (ajv): every `page` block has `advice` and exactly 3 `faq` entries; schema rejects a page block without them
- [ ] 2.5 E2E (`tests/e2e/`, runs in CI): `/slate/` loads in Laser export with invert on and contrast +25; `/acrylic/` with mirror and invert on (1.2)
- [x] 2.6 Save the red run under `experiments/image-dithering/docs/test-runs/` (`material-red.txt`)

## 3. Implementation (green)

- [x] 3.1 Move the main page body into `src/components/ToolPage.astro` (props: title, description, canonical, h1, intro, notice, explainer, faq, material); `index.astro` renders it with today's content and output unchanged (`seo.test.ts` and `budget.test.ts` stay green)
- [x] 3.2 Add `src/pages/[material].astro`: `getStaticPaths` over `MATERIALS` with a `page` block; breadcrumb, H1, description, starting-point notice, tool, "Why <material> is different" (`why` + `advice`), "Other materials" links, material FAQ; no Terms glossary
- [x] 3.3 Root `data-page-material` on material pages (not `data-material`: the island already uses that attribute for the Export chips); `stateFromSearch` falls back to it in the island
- [x] 3.4 `presets.json` + `presets.schema.json`: add `advice` and 3-item `faq` to each `page` block. Draft the copy for all five materials: cautious, says why a setting is chosen, never claims a tested result
- [x] 3.5 Per-page head: title, description, canonical, Open Graph (reuse `og.png`), WebApplication + FAQPage JSON-LD from the page's FAQ
- [x] 3.6 `sitemap.xml.ts` lists the main page plus every material page from `MATERIALS`
- [x] 3.7 Main page: each heading in "Settings by material" becomes a plain `<a>` to its page (underline + arrow, per round 02.1); Export chips unchanged
- [x] 3.8 Save the green run (`material-green.txt`); `pnpm test` (107) and `pnpm test:build` (57) pass, including the JS budget, 2026-12-01. Local `tsc` shows 3 typed-array errors in `island/app.ts` that predate this change; CI typechecks with the locked TypeScript

## 4. QA

- [x] 4.1 Katy reviews the five pages' copy (advice + FAQ) before deploy — shown in full 2026-12-01; Katy: "mark 685 ready and merge once clean"
- [ ] 4.2 Manual walkthrough in the browser pane, desktop and 480 px: main page → "Slate →" → `/slate/` opens on Laser with invert on → drop an image → download; repeat on `/acrylic/` (mirror) and check the notice on every page
- [ ] 4.3 Automated smoke: CI green on the PR (unit, build, e2e, a11y on a material page, Lighthouse on main + one material page via preview build)
- [ ] 4.4 **Katy:** deploy with `bash experiments/image-dithering/prototype/scripts/deploy-vercel.sh`; live check every material URL returns 200, self-canonical, no `noindex`
- [ ] 4.5 **Katy:** resubmit `sitemap.xml` in Search Console; README checkpoint tables gain per-page rows from Day 28 (2026-12-10)
