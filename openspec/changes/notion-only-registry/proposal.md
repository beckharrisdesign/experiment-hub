## Human anchor

> I'm focused on building out the foundation shared services, and then making sure I'm running validation campaigns in a more rigorous way.

> the notion db should be the only experiment registry

— Katy, 2026-12-02, hub roadmap review

## Outcomes

- **Who:** Katy, running several experiments at once. Also the agents that set up readouts, campaigns and links for her.
- **Job:** Record a fact about an experiment once, in Notion, and have every hub service use it.
- **Done when:**
  - She edits Notion, and the change shows up with no code change and no deploy: on the next run of a command, or within a minute on the site. That covers an experiment's Search Console property (and the one before a move), GA4 property, Vercel project, Ads conversion action, key URLs, admin links, day 0, checkpoint dates and keyword family.
  - A command given an experiment with no Notion row, or with a value it needs left empty, stops before it calls Google or Vercel. The message names the row and the field to fill in.
  - If Notion doesn't answer, the Ads and organic commands stop before calling Google and say so. The experiment page still loads, as it does today, from the Supabase fallback, and its Links card stays hidden.
  - With `NOTION_TOKEN` unset, the test suite passes using a saved snapshot of the Notion values.
  - With `data/experiments.json` gone, the Supabase seed and the site map have one entry per Notion row.
- **Not doing:**
  - Locking campaign rules before launch, or one joined readout per campaign. Those are the next change, and they build on this one.
  - Moving secrets. Keys and tokens stay in the 1Password vault. Notion holds only IDs and URLs, which the Assets database already requires ("Never store passwords, API keys, or secret values").
  - Moving run records. Each campaign's plan file (`experiments/<slug>/ads/<run>.json`) stays the record of that run, campaign ID included. Moving it would turn every `create` into a Notion write.
  - Moving the old campaign-name rule. The nine campaign names from before the naming convention stay in code as a rule about names. Seven of them belong to no experiment.
  - Renaming or changing what the main database's existing fields mean. The slug stays in `repo`.
  - Watermark & Hue, the Etsy shop. Its syncs are outside the experiment registry.
  - Moving conversion tracking into Tag Manager. Conversions keep firing from code, where tests check the IDs. No site uses a Tag Manager container today; the campaign-rigor change can revisit this if a site without a code path (the PLC WordPress site) needs one.

## Why

Every shared service built this autumn added its own copy of "which experiments exist, and their IDs". The Ads service has a conversion-action list, the organic readout has a property list, the Links card has an extras list, and `data/experiments.json` still feeds the Supabase seed and the site map. These copies already disagree with Notion: nine slugs in `experiments.json` have no Notion row, and seven Notion rows aren't in it. Each new experiment means editing code and deploying before a readout or campaign can run.

The campaign-rigor work that comes next needs one place to read an experiment's facts from. Doing this first stops it from becoming a fifth copy.

## What changes

- **The main database stays the list of experiments.** Every service finds an experiment by its `repo` slug.
- **The BHD Labs Assets database holds each experiment's external IDs and URLs.** It is already linked to experiments and has 37 rows sorted by Category, Provider and Resource identifier. New rows cover what the code lists hold today: Search Console properties, GA4 properties, Vercel projects, Ads conversion actions, key URLs, the two old campaigns the Links card shows, and the PLC and MVDS admin links. That's about 20 rows. Katy sees the full list before any is written. Each site's Google tag ID (`G-…`, `GT-…`, or a `GTM-…` container if one is ever installed) also gets an Assets row, so which tag is on which site is in Notion. The hub doesn't read these rows (Hub use stays empty).
- **Dates and readout settings move too.** These are day 0, checkpoints, keyword families, and the readout's per-site settings (which table columns to show, which download kinds to count, which custom event to check). Design settles the shape: properties on the experiment's row, or fields on its Assets rows. A new database only with Katy's OK.
- **The registry is loaded once per run.** One call reads the main database and Assets and returns what the code lists hold today. Commands and the Links card take that object instead of importing a list. The Ads readout needs every experiment at once to tell which campaign belongs to which, so a per-slug lookup won't do. The code keeps its rules (run IDs, the naming convention, refuse before calling) and checks values when it runs instead of when it builds.
- **Tests read a saved copy of that object** instead of calling Notion.
- **`data/experiments.json` goes.** Its two readers, `scripts/seed-supabase.ts` and `scripts/site-map/routes.js`, read Notion instead (`app/keyword-explorer/page.tsx` only mentions it in a comment). The nine slugs found only in the file are each given a Notion row (`Public` unchecked) or dropped. Katy decides which, row by row, in design, along with the seed's prototype and documentation rows that point at them.
- **When Notion doesn't answer, the Links card stays hidden,** exactly as it does today when it has nothing to show. The server logs that Notion didn't answer. No visual change, so no Figma round (Katy, 2026-12-02: "Keep it hidden").

## Capabilities

### New Capabilities

- `experiment-registry`: Notion (the main database plus Assets) is the only source of experiment facts. Covers the once-per-run load, run-time checks with messages that name the missing row or field, the test snapshot, and what each reader does when Notion doesn't answer. At most five requirements.

### Modified Capabilities

- `experiments-catalog`: drop the filesystem read of `data/experiments.json`, which the code already abandoned. Also change "Stable experiment identifiers" and "Slug resolution for names", which name the JSON `id` where the catalog now uses `repo`.
- `hub-mvds-integration`: change "The registry seed lists every real experiment" to say the site map lists every Notion row. This keeps its two guarantees (every experiment is in the site map, keyword-explorer stays out) without the file.
- Deltas in three changes that are still open, written in a later, separate step once they're archived, using the titles they're archived under:
  - `google-ads-campaign-service`: `ad-plan-campaigns` (conversion actions read from Notion) and `ad-campaign-readout`, whose old-campaign rule stays decided by name.
  - `organic-readout`: `organic-search-readout`.
  - `experiment-property-links`: where the panel's data comes from. "No empty panel" stays as it is, since a Notion outage now looks the same as having nothing to show.

  Each delta is one requirement. `site-analytics-readout` reads the same way under either source and needs no change.

## Impact

- **Code:** `lib/google-ads/{registry,plan,service,index}.ts`, `lib/organic/{registry,readout}.ts` (already takes its registry as an input), `lib/property-links.ts`, `components/PropertyLinksPanel.tsx`, `app/experiments/[slug]/page.tsx`, `scripts/ads/check-dates.ts`, `scripts/organic/sites.ts`, `scripts/seed-supabase.ts`, `scripts/site-map/routes.js` (synchronous today, so it becomes async), the stale comment in `app/keyword-explorer/page.tsx`, and their tests.
- **Configuration:** Assets needs its own data-source ID next to `NOTION_EXPERIMENTS_DATA_SOURCE_ID`, set in four places: `.env.example`, the vault, `deploy-hub.yml` (its env block and the preview `--env` loop), and `sitemap-capture.yml`, which has no Notion values today. The Notion integration also has to be shared with the Assets database.
- **Notion:** about 20 new Assets rows, and perhaps new properties for dates and readout settings. All of it is listed for Katy's OK first.
- **Docs and skills:** `docs/ADS.md`, `docs/ORGANIC_READOUT.md`, `skills/experiment-creator`, `skills/openspec-propose` and `rules/scoring-criteria.mdc` stop telling anyone to edit a code list.
- **Order:** after `organic-readout`, `experiment-property-links` and `google-ads-campaign-service` are archived. The Ads service waits for the end-of-run readout of `etsy-listing-kit-burst2`, which runs Dec 1–4. The campaign-rigor change comes after this one.

## Optional links

- Issue #544 (retire `data/experiments.json`), issue #528 (the catalog spec's stale filesystem read)
- Notion: BHD Labs Database `collection://399b908d-7b37-80cb-beb5-000b54ca2967`, BHD Labs Assets `collection://391a8a04-744f-4161-9878-582d6a8a9372`
- Roadmap context: [docs/ADS.md](../../../docs/ADS.md), [docs/ORGANIC_READOUT.md](../../../docs/ORGANIC_READOUT.md)
