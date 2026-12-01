## Human anchor

> "pause on those tests, but I'm eager to build more here first"

Katy, 2026-12-01, choosing **per-material pages** over the DXF converter as the first build. The brief ([`experiments/image-dithering/docs/intent.md`](../../../experiments/image-dithering/docs/intent.md)) names this as the next step: "≥ 100 impressions with any clicks → build the per-material pages, then the DXF converter."

## Outcomes

- **Who:** A laser maker searching for a specific job ("laser engrave a photo on slate", "dither photo for wood") who has never heard the word "dither", plus the designers the main page already serves.
- **Job:** Land on a page about *their* material, see why that material needs different settings, and get a laser-ready PNG without learning the controls first.
- **Done when:**
  - Each of the 5 material presets (wood, slate, acrylic, glass, leather) has its own indexable page, generated from `presets.json`, with the preset applied on load and its own title, description, H1 and explanatory copy.
  - The pages are in the sitemap, canonical to themselves, linked from the main page, and pass the existing build checks (SEO, robots, base path, JS budget) and the Lighthouse ship gate.
  - Each page says plainly that its settings are a **starting point** to test on scrap, not a tuned recommendation.
- **Not doing:** the DXF / SVG converter (next change); new materials beyond the 5 presets; tuning presets (Katy's burn tests 4.3–4.4 stay paused); a custom domain or moving under `labs.beckharrisdesign.com`; any server-side code.

## Why

The tool has been live since 2026-11-12 and Google indexed it on day 0, but it has drawn **4 impressions in 19 days** (Day 7 checkpoint, read 2026-12-01). One page competes for broad terms ("image dithering", "halftone generator") where it ranks around position 100+. Material searches are narrower and match how laser makers actually phrase the job; the one Nov 28 impression landed at position 21, which hints that narrower intent ranks sooner.

Katy chose to build this before the Week 6 decision (2026-12-24) rather than wait for it: the brief gated these pages on ≥ 100 impressions, but more indexable pages are also the most direct way to *earn* impressions. The Day 28 (2026-12-10) and Week 6 checkpoints keep running and will now measure the main page and the material pages together.

The groundwork exists: every preset in `prototype/src/data/presets.json` already carries a `page` block (slug, title, description), and `?material=<id>` already applies a full preset. What's missing is the pages themselves.

## What changes

- One static page per material at `/<slug>/` (e.g. `/slate/`), built by Astro from `presets.json`, reusing the main tool island with that material preloaded.
- Per-page copy: H1, a short "why this material is different" section drawn from each preset's `why`, a starting-point notice, and FAQ entries specific to the material.
- `sitemap.xml` lists the 5 new URLs; each page has its own canonical, title and meta description.
- The main page links to the material pages (the material chips or a short "By material" list).
- Build tests extend to the new pages; analytics needs no change (page views already count per route).

## Capabilities

### New Capabilities

- `laser-dither-material-pages`: generated, indexable per-material landing pages with the matching preset applied and material-specific copy.

### Modified Capabilities

- `laser-dither-page`: the main page links to the material pages, and the sitemap includes them.

## Impact

- **Code:** `experiments/image-dithering/prototype/` only — a new Astro dynamic route, copy fields added to `presets.json` (and its schema), sitemap, build tests. The engine and worker don't change.
- **SEO risk:** five near-identical pages could read as thin content. Each page needs genuinely material-specific copy, not the template with one word swapped.
- **Honesty risk:** the presets are untested starting points (burn tests paused). The pages must not present them as proven settings.
- **Deploy:** same as today — `deploy-vercel.sh` from Katy's terminal (Vercel project is not Git-connected).
- **Measurement:** checkpoint tables in the README gain per-page rows from Day 28 on.

## Optional links

- Brief: [`experiments/image-dithering/docs/intent.md`](../../../experiments/image-dithering/docs/intent.md)
- Experiment directory: [`experiments/image-dithering/`](../../../experiments/image-dithering/)
- Prior change (v1 build, not archived): [`openspec/changes/image-dithering-build/`](../image-dithering-build/)
- Figma round `02 Proposed` (rough wireframe, design file): [image-dithering-material-pages](https://www.figma.com/design/MXOIDNkrCkvzfD0VIq3uFJ/image-dithering-material-pages?node-id=1-2), page `02 Proposed`, material page frame `1:2`, main-page link frame `1:24`, open questions `1:29`. MVDS Core was not yet available in this file when drawn (no library collections listed); the rough round doesn't use it.
