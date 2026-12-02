## Human anchor

> I'm focused on building out the foundation shared services, and then making sure I'm running validation campaigns in a more rigorous way.

> the notion db should be the only experiment registry

— Katy, 2026-12-02, hub roadmap review

## Outcomes

- **Who:** Katy, running several experiments at once. Also the agents that set up readouts, campaigns and links for her.
- **Job:** Record a fact about an experiment once, in Notion, and have every hub service use it: its sites, analytics properties, Ads conversion action and dates.
- **Done when:**
  - To give an experiment a Search Console property, a GA4 property, a Vercel project, an Ads conversion action or an admin link, she adds or edits a row in Notion. The organic readout, the Ads commands and the Links card pick it up with no code change and no deploy.
  - The code holds no per-experiment list. `lib/google-ads/registry.ts`, `lib/organic/registry.ts` and `PROPERTY_LINK_EXTRAS` keep their types and rules but no rows, and `data/experiments.json` is deleted (#544).
  - A command given an experiment that has no Notion row, or is missing a value the command needs, refuses before it calls Google or Vercel. Its message names the row and the field to fill in.
  - Tests and CI run without reaching Notion.
  - The Supabase fallback catalog and the site map are built from Notion.
  - If Notion is down, an experiment page still loads. The Links card says it couldn't reach Notion instead of breaking the page.
- **Not doing:**
  - Locking campaign rules before launch, or one joined readout per campaign. Those are the next change, and they build on this one.
  - Moving secrets. Keys and tokens stay in the 1Password vault. Notion holds only IDs and URLs, which the Assets database already requires ("Never store passwords, API keys, or secret values").
  - Renaming or changing what the main database's existing fields mean. The slug stays in `repo`.
  - Watermark & Hue, the Etsy shop. Its own syncs are outside the experiment registry.

## Why

Every shared service built this autumn added its own copy of "which experiments exist, and their IDs". The Ads service has a conversion-action list, the organic readout has a property list, the Links card has an extras list, and `data/experiments.json` still feeds the Supabase seed and the site map. These copies already disagree with Notion: nine slugs in `experiments.json` have no Notion row, and seven Notion rows aren't in it. Each new experiment means editing code and deploying before a readout or campaign can run.

The campaign-rigor work that comes next needs one place to read an experiment's facts from. Doing this first stops it from becoming a fifth copy.

## What changes

- **The main database stays the list of experiments.** Every service resolves an experiment by its `repo` slug.
- **The BHD Labs Assets database holds each experiment's external IDs and URLs.** It is already linked to experiments and has 37 rows sorted by Category, Provider and Resource identifier. New rows cover what the code lists hold today: Search Console properties, including Dither's earlier one; GA4 properties; Vercel projects; Ads conversion actions; the two campaigns from before the naming convention; and the PLC and MVDS admin links. That's about 20 rows. Katy sees the full list before any is written.
- **Day 0, checkpoint dates and keyword families move to Notion too.** Design settles where: properties on the experiment's row, or a small related database.
- **Each code registry becomes a reader.** It keeps its types and rules (run IDs, the campaign naming convention, the refuse-before-calling checks), loads its values from Notion by slug, and checks them at run time instead of when the code is built.
- **Tests read a saved snapshot of the Notion values** instead of calling Notion.
- **`data/experiments.json` goes.** Its three readers (`scripts/seed-supabase.ts`, `scripts/site-map/routes.js`, `app/keyword-explorer/page.tsx`) read Notion instead. The nine slugs found only in the file are each either given a Notion row (with `Public` unchecked) or dropped. Katy decides which, row by row, in design.
- **No visual change.** The one new screen state is the Links card's "couldn't reach Notion" line. As a behaviour state it's exempt from a Figma round and gets specified in design.md.

## Capabilities

### New Capabilities

- `experiment-registry`: Notion (the main database plus Assets) is the only source of experiment facts. Covers lookup by slug, run-time checks with refusal messages that name the missing row or field, the test snapshot, and what each reader does when Notion doesn't answer.

### Modified Capabilities

- `experiments-catalog`: drop the filesystem read of `data/experiments.json`, which the code already abandoned (#528), and state that the catalog comes from Notion, with Supabase as a fallback seeded from Notion.
- `hub-mvds-integration`: retire "The registry seed lists every real experiment", since the seed file goes away.
- The registry requirements in three changes that are still open: `google-ads-campaign-service` (`ad-plan-campaigns`), `organic-readout` (`organic-search-readout`, `site-analytics-readout`) and `experiment-property-links`. This change lands after they're archived and modifies their promoted specs. Ads waits for burst 2's readout after Dec 4.

## Impact

- **Code:** `lib/google-ads/{registry,plan,service,index}.ts`, `lib/organic/{registry,readout}.ts`, `lib/property-links.ts`, `scripts/ads/check-dates.ts`, `scripts/organic/sites.ts`, `scripts/seed-supabase.ts`, `scripts/site-map/routes.js`, `app/keyword-explorer/page.tsx`, and their tests (`tests/google-ads-service.test.ts`, `tests/organic-readout.test.ts`, `tests/lib/property-links.test.ts`). `next.config.js` stops tracing campaign IDs out of plan files for the Links card, if those IDs move to Notion.
- **Notion:** about 20 new rows in BHD Labs Assets, and maybe new properties or a related database for dates. All of it is listed for Katy's OK first.
- **Docs and skills:** ADS.md, ORGANIC_READOUT.md, `skills/experiment-creator`, `skills/openspec-propose` (its step 4b already calls `experiments.json` legacy) and `rules/scoring-criteria.mdc` stop telling anyone to edit a code list.
- **Running:** the Ads and organic commands make one extra Notion read from Katy's terminal. The token already resolves there (`NOTION_TOKEN`).
- **Order:** after `organic-readout`, `experiment-property-links` and `google-ads-campaign-service` are archived. The campaign-rigor change comes after this one.

## Optional links

- Issue #544 (retire `data/experiments.json`), issue #528 (the catalog spec's stale filesystem read)
- Notion: BHD Labs Database `collection://399b908d-7b37-80cb-beb5-000b54ca2967`, BHD Labs Assets `collection://391a8a04-744f-4161-9878-582d6a8a9372`
- Roadmap context: [docs/ADS.md](../../../docs/ADS.md), [docs/ORGANIC_READOUT.md](../../../docs/ORGANIC_READOUT.md)
