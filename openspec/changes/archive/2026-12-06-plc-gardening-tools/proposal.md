## Human anchor

> proposal is the other way around -- a header menu section for gardening tools, with a link to just the seed organizer for now, but potentially more. Reference it in the gift guides, and put a footer cta for it. Perhaps an article or two about different seed organizing options.

— Katy, 2026-12-05, redirecting her first ask: "lets start drafting the proposal to intermingle the seed organizer with the blog".

**Pivot:** this began as `seed-organizer-plc-crossover`, which turned Simple Seed data into PL&C variety pages (app → blog). Katy flipped the direction: the blog sends readers to the app. Katy also ruled out the old direction entirely: "I don't want to publish from the seed organizer to the blog -- that feels weird." The superseded flow stays on the FigJam board as a parked record (page `02 Proposed — parked (app to blog, superseded)`). Strategy 2 in the Notion keyword strategy is marked dropped.

## Outcomes

- **Who:** Peace Love & Compost readers, mostly Central Texas home gardeners who arrive from search for planting guides, gift guides and projects.
- **Job:** Find a simple way to keep track of their seed stash, from a gardener they're already reading.
- **Done when:**
  - The PL&C header has a "Tools" section. For now it holds one link, Simple Seed Organizer, and it has room for more tools later.
  - Every PL&C page has a footer call to action for Simple Seed.
  - The gift guide mentions Simple Seed where it fits, with a plain note that Katy made it.
  - One or two articles about seed organizing options are published at Yoast SEO ≥85. They compare low-tech and app options fairly, with Simple Seed as one option among several.
  - Every PL&C link to Simple Seed is tagged with `utm_source=plc` and a per-spot campaign name, so signups from the blog can be compared against the 5% click-to-signup rate from the June ad test.
- **Not doing:**
  - Publishing anything from Simple Seed to the blog. That includes variety pages generated from Simple Seed data, the superseded direction.
  - Any change to the Simple Seed app itself.
  - Paid promotion, or a giveaway, of the app.
  - Tools beyond Simple Seed. The section is built to hold more, but none are added in this change.

## Why

Simple Seed's one paid test drew interest but few signups: 40 clicks and 2 signups in June 2026. Cold ad traffic didn't arrive ready to sign up.

PL&C now has 12 live planting guides, a refreshed gift guide and a real header menu. Its readers are gardeners already thinking about seeds, and they're reading Katy's own voice. Pointing them at her own tool costs nothing per click and retests the signup funnel with warm traffic.

The timing helps:
- The gift guide is live during its peak season.
- Seed-buying ramps up in January for Central Texas spring planting.
- "seed organizer" gets about 1,000 searches a month, and "seed starting" was up 120% in the November research.

Articles comparing seed organizing options can capture that search directly. The volumes for the storage terms ("how to store seeds", "seed storage", "how long do seeds last") are still in the pending keyword batch.

## What changes

- **Header:** a "Tools" menu item. It opens a submenu with one link, "Simple Seed Organizer", leaving room for future tools. It sits alongside Guides, Projects and Gifts.
- **Footer:** a short call to action on every page: one line on what Simple Seed does, plus a button linking to the app. This is the first real content in a footer that today is mostly "Powered by WordPress".
- **Gift guide** (post 324): one or two mentions where Simple Seed fits (for example, alongside seed-related gifts), each with a line saying Katy built it.
- **Articles:** up to two new posts, drafted for Katy to review before anything publishes:
  1. A comparison of ways to organize seeds: boxes and binders, spreadsheets, and apps including Simple Seed and its competitors. The comparison is honest, and the disclosure is stated plainly.
  2. A seed viability explainer ("how long do seeds last"), which ties to Simple Seed's use-first feature.
- **Tracking:** every link uses `utm_source=plc&utm_medium=referral&utm_campaign=<spot>`, where the spot is header, footer, gift-guide or the article slug. This matches the UTM scheme already used for Simple Seed's ads.

## Capabilities

### New Capabilities

- `plc-tools-touchpoints`: the Tools header section, the footer call to action and the gift guide mentions. Each is a tagged link to Simple Seed, and each mention inside an article carries a disclosure.
- `seed-organizing-articles`: up to two PL&C articles about seed organizing options, held to the same publishing bar as the planting guides (Yoast SEO ≥85, Katy approves before publishing).

### Modified Capabilities

None.

## Impact

- **PL&C WordPress only:**
  - the header navigation (wp_navigation 99, "Primary")
  - the Footer template part
  - gift guide post 324
  - up to two new posts

  The Site Editor keeps revisions of each, so every change can be rolled back.
- **Simple Seed Organizer:** no code changes. The readout needs its analytics to record `utm_source`, which needs checking before launch.
- **Honesty:** the app costs $15/year (early access). Every mention inside an article says Katy made it, and the comparison article names competitor prices fairly. The gift guide already carries an affiliate disclosure; this adds a separate "I built this" line.

## Optional links

- PRD: `experiments/simple-seed-organizer/docs/PRD.md`
- Learnings (June ad test): `experiments/simple-seed-organizer/docs/learnings.md`
- Landing page copy and pricing: `experiments/simple-seed-organizer/docs/landing-page-content.md`
- Experiment directory: `experiments/simple-seed-organizer/`
- Figma: [FigJam board](https://www.figma.com/board/o87CxIDy6cQ0mwl4NB3cRK). Page `02.1 Proposed — tools section` holds this round, with anchor section node `4:94` ("Peace Love & Compost"). Page `02 Proposed — parked (app to blog, superseded)` is the first direction. The board keeps its original title, `seed-organizer-plc-crossover`, because an agent can't rename a file after it's created.
