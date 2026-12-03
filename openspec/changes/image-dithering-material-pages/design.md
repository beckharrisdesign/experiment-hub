## Context

The Dither & Halftone Generator is a single static Astro page (`experiments/image-dithering/prototype/src/pages/index.astro`) with one vanilla-TS island. Material presets live in `src/data/presets.json`; each already has a `page` block (slug, title ≤ 60 chars, description 131–158 chars). `?material=<id>` applies a full preset through `stateFromSearch` in `src/lib/url.ts`. The main page already has a **"Settings by material, for laser engraving"** section listing each preset's `why` — a material page must say more than that, or it duplicates the main page.

Build output is static (`output: "static"`), base path and site come from the environment, and the project deploys by hand from Katy's terminal (`scripts/deploy-vercel.sh`).

## Goals / Non-Goals

**Goals:**

- One page per preset, generated from `presets.json`, at `/<slug>/`, with the full preset applied on load.
- Material copy that is genuinely different per page, plus a visible starting-point notice.
- Same search and performance bar as the main page; crawlable links from the main page.
- No change to the engine, worker, analytics or the main page's tool behaviour.

**Non-Goals:**

- DXF / SVG export, new materials, per-material share images, tuning presets, a custom domain.
- Rewriting the main page's copy or its "Settings by material" section beyond turning headings into links.

## User flow / IA

1. A searcher lands on `/slate/` from a material query.
2. Header: breadcrumb back to the main tool → H1 → one-line description → starting-point notice.
3. The tool, already in Laser export with the slate preset (invert on, contrast +25, 300 DPI). They drop an image and download.
4. Below the tool: **Why slate is different** → **Other materials** (links to the four others) → **Slate questions**.
5. From the main page, each heading in "Settings by material" links to its page.

Picking another material chip *inside* a material page keeps today's behaviour (changes invert, mirror and DPI only; no navigation).

## Visual design / Figma

| Item               | Value |
| ------------------ | ----- |
| Primary file URL   | <https://www.figma.com/design/MXOIDNkrCkvzfD0VIq3uFJ/image-dithering-material-pages> |
| As-is frame(s)     | Page `01 Current state` (4:2): **As-is — main page, desktop 1024** (3:2), captured from the local dev server (`localhost:4321`) on 2026-12-01 with Figma's page capture — real layout and copy, not a reconstruction. |
| Proposed frame(s)  | Page `02 Proposed` (0:1) — round 02, the rough wireframe that went with the proposal: material page (1:2), main-page links idea (1:24), open questions (1:29). Page `02.1 Proposed — slate page + main-page links` (4:3) — round 02.1, built on copies of the capture: **/slate/ material page** (4:4) and **main page with linked material headings** (4:243), with notes (4:485, 4:488, 4:491, 4:494). |
| Libraries / version| **MVDS Core** subscribed as a team library (`get_libraries`, 2026-12-01). The capture carries the page's own styles, which come from `@beckharrisdesign/mvds/tokens.css`; no MVDS components are involved (the page uses tokens only, review queue #6). Edited text uses **Inter** because Figma lacks the page's "Inter Variable"; same face. |
| Code Connect       | N/A — no shared React components; the page is Astro + vanilla TS. |
| Breakpoints        | **L · 1024 drawn** (as-is and proposed). **S · 480 not drawn this round:** the page is one column and reflows the same way the main page already does; a 480 frame can be added in 02.2 if wanted. |
| Status             | Round 02.1 drafted 2026-12-01, awaiting Katy. |

## Decisions

1. **URL is `/<slug>/` (e.g. `/slate/`), not `/laser/slate/`.** Every material is a laser material, so `/laser/` adds length and no meaning; the slug already holds the keyword. Paths follow the base path. *(Answers open question 3 — drafted default.)*
2. **Tool first, explanation below.** Round 02 put "Why slate is different" above the tool; 02.1 moves it below so the tool sits where it does on the main page, near the top. The starting-point notice stays **above** the tool so it's read before a download. *(Answers open question 1 — drafted default.)*
3. **Main page links from "Settings by material", not a new line under the chips.** That section already names each material with its reason, so each heading becomes a plain `<a>` to its page. The Export chips stay buttons. *(Answers open question 2 — replaces round 02's idea.)*
4. **One shared layout.** Move the main page's body into `src/components/ToolPage.astro` with props for title, description, canonical, H1, intro, notice, explainer, FAQ and material. `index.astro` and a new `src/pages/[material].astro` (`getStaticPaths` over `MATERIALS` with a `page` block) both render it.
5. **The preset arrives as page data, not a query string.** `[material].astro` sets `data-page-material="<id>"` on the root (not `data-material`, which the island already uses to find the Export chips); the island's `stateFromSearch` falls back to it when there's no `?material=`. `?material=` keeps working on the main page.
6. **Copy lives in `presets.json`.** Each `page` block gains `advice` (2–3 sentences beyond `why`) and `faq` (3 questions and answers), validated by `presets.schema.json`. The visible FAQ and the FAQPage JSON-LD come from the same array, as on the main page.
7. **Search plumbing.** Canonical = main canonical + `<slug>/`; WebApplication JSON-LD reused with the page's URL; FAQPage JSON-LD from the material FAQ; `og.png` reused; `sitemap.xml` lists the main page plus every material page from `MATERIALS`.
8. **Material pages drop the "Terms" glossary** and replace the general explainer and FAQ with material copy, to stay focused and avoid repeating the main page.
9. **No analytics change.** Vercel counts page views per route, so `/slate/` shows up on its own; download events are unchanged.
10. **Claude drafts all five pages' copy; Katy reviews it before deploy.** The presets are untested (burn tests 4.3–4.4 paused), so the copy describes why a setting is chosen and says to test on scrap — it never claims a result.

## Risks / Trade-offs

- **Thin or duplicate content.** Five pages from one template, plus the main page's "Settings by material" already showing each `why`. Mitigation: `advice` and `faq` must differ per page (a build test compares them), and the main page keeps only the one-line `why`.
- **Unverified material claims.** Statements like "fine dots chip glass" come from the presets' reasoning, not Katy's burns. Mitigation: the notice, cautious wording, and Katy's copy review.
- **Main page semantics.** Turning the "Settings by material" headings into links changes that section from reference to navigation; it's a small visual change (underline + arrow) and the only main-page change.
- **Six pages to keep in the ship gate.** Lighthouse runs per URL; tasks run it on one material page and the main page, and the build tests cover all pages.
- **Manual deploy.** Nothing ships until Katy runs `deploy-vercel.sh`; checkpoint numbers from Day 28 on should count material-page views separately.
