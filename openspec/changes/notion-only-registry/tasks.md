# Tasks — notion-only-registry

The commands below run from Katy's terminal (`op run --env-file=.env.local -- …`), where the Notion and Google keys resolve. Nothing in Notion gets created or changed without Katy's OK on the exact list, re-queried just before writing (design D1, D2, D6).

## 1. User outcomes (from spec scenarios)

- [ ] 1.1 **A new Assets row is used on the next run.** Katy adds an experiment's GA4 property as an Assets row, runs the organic readout, and it reads sessions from that property. Nothing is committed in between.
- [ ] 1.2 **An edit shows on the site within a minute.** Katy changes an experiment's Search Console property in Notion, and within a minute the Links card (in edit mode) links to the new one.
- [ ] 1.3 **An unknown experiment is refused.** An Ads or organic command run for a slug with no Notion row stops before calling Google or Vercel and says no experiment has that `repo` slug.
- [ ] 1.4 **A missing value names its field.** Ads `create` for an experiment with no conversion-action row stops before calling Google, and names the experiment and the missing conversion action.
- [ ] 1.5 **Commands stop before calling Google.** When Notion doesn't answer, Ads and organic commands exit before any Google or Vercel call, saying Notion didn't answer.
- [ ] 1.6 **The Links card stays hidden and the miss is logged.** When Notion doesn't answer, an experiment page in edit mode loads with no Links card, and the server log records the miss.
- [ ] 1.7 **Tests pass with no Notion token.** With `NOTION_TOKEN` and the Notion data-source IDs unset, every Ads, organic and Links-card test passes from the saved snapshot.
- [ ] 1.8 **One seed row per Notion row.** With `data/experiments.json` gone, the seed script fills Supabase with exactly one experiment per Notion row that has a `repo` slug.
- [ ] 1.9 **A Notion miss is a miss.** While Notion answers, a slug Notion lacks shows not found, even if Supabase still has it.
- [ ] 1.10 **Supabase stands in when Notion is down.** When the Notion read fails, the hub lists and finds experiments from Supabase and logs the fallback.
- [ ] 1.11 **Lookup by id.** Looking an experiment up by id finds the Notion row whose `repo` slug matches, or nothing.
- [ ] 1.12 **Every public Notion experiment has a route.** The site map lists `/experiments/<slug>` for every Notion row with `Public` checked, `etsy-listing-kit` and `openspec-change-visualizer` included, and nothing for slugs Notion lacks.
- [ ] 1.13 **keyword-explorer stays out by prior decision.** The site map has no experiment route for `keyword-explorer`.

## 2. Notion (each step on Katy's OK)

- [x] 2.1 Schema (design D1). Add to the BHD Labs Database: Day 0 (date), Key URLs (text), Keyword family (multi-select). Add to BHD Labs Assets: Hub use (select, ten options) and Retired on (date). Create the BHD Labs Checkpoints database: Name, Date, and Experiment (a relation to the BHD Labs Database).
  *2026-12-02: all five fields added, each with a description in Notion. BHD Labs Checkpoints created under "Beck Harris Design", data source `42ab908d-7b37-814c-9578-000b6d852a89`. Its Experiment relation is one-way, so the BHD Labs Database gets no extra column. The Assets data source is `391a8a04-744f-4161-9878-582d6a8a9372` (both IDs go into task 2.5's configuration).*
- [x] 2.2 Katy shares the "BHD Portfolio" integration with BHD Labs Assets and BHD Labs Checkpoints (Notion's Connections menu).
  *2026-12-02: both shared by Katy. The first integration-token read is the snapshot run in task 3.2.*
- [x] 2.3 Rows (design D2). Re-query Assets for each experiment, show Katy the final list, then write the 18 new Assets rows, set Hub use on the 4 existing ones, fill SSO · Vercel's project ID and URL, fill Day 0, Key URLs and Keyword family on the 4 experiment rows, and add Dither's 3 checkpoints.
  *2026-12-02, on Katy's OK to the exact list, re-queried just before writing (37 Assets rows, none with Hub use): 18 rows added, every value copied from the code registries. Verified: 55 Assets rows, 22 with Hub use, all linked to an experiment; 3 checkpoints; Key URLs 6/4/9/2, Dither's Day 0 and 6 keywords. Two departures from D2, both in the approved list:*
  - *SSO · Vercel is **Hosting**, not Vercel project. Today SSO has no Vercel analytics, only the Links card's hosting link, so this keeps the readout and the card unchanged and needs no project ID. Hosting rows carry the link in URL (IONOS: `https://my.ionos.com/`).*
  - *Ads rows keep the Google-side name in **Text**, not in the row's Name, so the loader never parses a title.*
  - *Keyword family's six phrases were added as options first; Notion refuses a multi-select value that isn't an option.*
- [x] 2.4 The nine file-only slugs (design D6). Show Katy the per-slug list, then set Snap Issue's `repo`, and add the Generative Sandbox row and the five Sunset rows, all with `Public` unchecked.
  *2026-12-02, on Katy's OK, re-queried just before writing: Snap Issue's `repo` set to `snap-issue`; Generative Sandbox (Dogfooding) and five Sunset rows added, each with `Public` unchecked and its Tagline copied from `data/experiments.json`. Verified: 26 rows, every one with a slug, all slugs unique, 14 public. Generative Sandbox is not the Sunset "Photo Filters Sandbox" row: separate prototypes (`photo-filters-banner`, May; `generative-sandbox`, August). The two renamed slugs need no Notion change; their file rows go with the file (3.9, 3.10).*
- [x] 2.5 Configuration (design D7). Add `NOTION_ASSETS_DATA_SOURCE_ID` and `NOTION_CHECKPOINTS_DATA_SOURCE_ID` to `.env.example`, the vault (Katy), `scripts/sync-secrets.sh` (target `vercel`; production gets its values from this script), and `deploy-hub.yml` (the preview env block and the preview `--env` loop). Then Katy runs `./scripts/sync-secrets.sh --apply` from her terminal to push both to Vercel.
  *2026-12-02: the three file edits are made; `tests/ci` passes. Corrections to D7, found by reading the repo: `sync-secrets.sh` was missing from the list, and `sitemap-capture.yml` needs nothing, because no workflow runs `scripts/site-map/routes.js` (Katy runs it by hand, and `tests/site-map/routes.test.ts` will read the snapshot). No GitHub copy either: no workflow runs a registry reader. Waiting on: the two vault fields, then the sync.*
  *Later 2026-12-02: Katy added both fields to BHD Labs → Notion (checked from her terminal: both readable, 36 characters). `sync-secrets.sh --apply` from this worktree reported `added 2 · updated 0`, and a second run shows both unchanged, so production Vercel has them. The preview deploy's 1Password step now passes. Its build still fails on the `lib/property-links.ts:110` type error from #688, which PR #690 fixes; merge main in once #690 lands. Running the sync from a worktree re-pushes every key once (its state file lives in the main checkout); values came from the vault, so nothing changed.*

## 3. Implementation

- [x] 3.1 `lib/registry/load.ts`: `loadRegistry()` with the 60-second cache, `RegistryUnavailableError`, the format checks (design Risks), and the adapters `toOrganic()`, `toAds()` and `toLinkExtras()`. Tests for each adapter and each format check, written first.
  *2026-12-02: split in two. `lib/registry/model.ts` is pure (rows in, registry out: the format checks and the adapters), so tests and the snapshot never load the Notion client. `lib/registry/load.ts` reads Notion, caches for 60 seconds, and re-exports the model. 33 tests in `tests/lib/registry-model.test.ts` and `tests/lib/registry-load.test.ts`, built from the 22 Assets rows as Notion holds them today. A format problem throws `RegistryFormatError`, which lists every bad row by name and isn't cached, so a fix in Notion counts on the next run. Found while writing the tests: Notion gives Dither's four download rows no order (all four were created in the same second), and that order sets the README checkpoint table's columns. For now they're sorted by path; Katy decides before 3.3.*
  *Later 2026-12-02, Katy: "Yes, alphabetical." Downloads are sorted by path, so there's no new Notion field. Dither's README checkpoint table has its four download columns reordered once to match (the Day 7 values moved with their columns). `ORGANIC_EXPERIMENTS` uses the same order, so today's readout and the README agree until 3.7, and the parity test in 3.3 compares like with like.*
- [x] 3.2 `scripts/registry/snapshot.ts` writes `tests/fixtures/registry-snapshot.json`. Katy runs it once task 2.3 is done.
  *2026-12-02: run from Katy's terminal, the first read of live Notion through the integration. It found 26 experiments and 22 hub rows on 5 of them, and no row was refused. `.env.local` has no data-source IDs, so the run takes all three from the vault (`op://BHD Labs/Notion/…`). Reviewing the file before committing turned up Assets values no code reads: PLC's server IP and WordPress version, and SSO's deployment note. Assets is marked "do not publish", so the loader now keeps only the fields each Hub use reads (a test covers it), and the snapshot was trimmed to match. A second run to confirm stopped at the 1Password prompt (authorization timeout). The trim only removes fields, so the next refresh will write the same file. `tests/fixtures/registry.ts` gives tests `registrySnapshot()`.*
- [x] 3.3 Parity test: the snapshot's adapters equal today's `ORGANIC_EXPERIMENTS`, `EXPERIMENT_ADS` and `PROPERTY_LINK_EXTRAS`, field for field. Green before 3.7.
  *2026-12-02: `tests/lib/registry-parity.test.ts` passed on its first run against the live snapshot. All three lists match exactly, including Dither's keyword order, checkpoints, `previous` property and derived columns, and MVDS having no columns.*
- [x] 3.4 Organic readout and `scripts/organic/sites.ts` load the registry. Refusals name the Notion row and field. Columns are derived from the sources an experiment has (design D1).
  *2026-12-02: `buildReadout` loads the registry once, before any Google or Vercel call (tests pass the snapshot as `deps.registry`). `organicExperiment(slug, registry)` refuses an unknown slug ("No experiment has repo = … in the BHD Labs Database") and an experiment with no source to read, naming the Assets Hub use values to add. A missing checkpoint names BHD Labs Checkpoints. A 403 now points to the Assets row's Resource identifier, not a code file. `sites.ts` loads the registry first, shows which Assets row uses each property, and lists Notion rows the Google account can't read. Columns come from `toOrganic` (3.1). New tests: the two refusals, and "Notion isn't reachable" stops the readout with no outside call. `tests/fixtures/registry.ts` gained `registryWith()`, for made-up experiments written the way Notion holds them. Both scripts were run with no Notion keys and stopped before Google. Before Katy runs either one against live data (4.1), `.env.local` needs the three data-source IDs, which it doesn't have today.*
- [ ] 3.5 Ads: `experimentAds`, `attributeCampaign` and `plan.ts` take the registry as an argument. `create`, `start`, `readout` and `scripts/ads/check-dates.ts` load it once per run. `LEGACY_CAMPAIGNS` and `RUN_ID` stay.
- [ ] 3.6 The Links card: `app/experiments/[slug]/page.tsx` passes the loaded registry to `resolvePropertyLinks`. On `RegistryUnavailableError` it draws no card and logs the miss.
- [ ] 3.7 Remove the per-experiment rows from `lib/organic/registry.ts`, `lib/google-ads/registry.ts` and `PROPERTY_LINK_EXTRAS`. Point every test at the snapshot, and turn the parity test into a shape test.
- [ ] 3.8 `lib/data.ts`: fall back to Supabase only when the Notion read throws (design D5).
- [ ] 3.9 `scripts/seed-supabase.ts` seeds experiments from Notion, and re-points or drops the prototype and documentation rows for the dropped slugs (design D6). `scripts/site-map/routes.js` becomes async and reads Notion, and its test reads the snapshot.
- [ ] 3.10 Delete `data/experiments.json`, along with the stale comment in `app/keyword-explorer/page.tsx`.
- [ ] 3.11 Docs and skills: `docs/ADS.md`, `docs/ORGANIC_READOUT.md`, `skills/experiment-creator`, `skills/openspec-propose`, `rules/scoring-criteria.mdc`, and `.env.example`'s Notion section. Any "add it to the registry" line points to Notion instead.

## 4. QA

- [ ] 4.1 Manual walkthrough from Katy's terminal, against live Notion:
  - the organic readout for Dither's Day 28 checkpoint matches the last saved readout's columns
  - Ads `readout` for 2026-12-01 to today attributes `etsy-listing-kit-burst2` to the kit
  - a made-up slug is refused, naming the database
- [ ] 4.2 In edit mode, Seed Organizer's and Dither's Links cards match their production versions before this change, link for link.
- [ ] 4.3 Automated: `pnpm test` with `NOTION_TOKEN` unset, plus `pnpm build`. Check `next build` separately, because `tsc` alone stopped short on the #688 deploy.
- [ ] 4.4 `scripts/seed-supabase.ts` against the hub project (`ulqdjuiffpazzixnwwso`): experiment rows equal Notion rows with a slug.

## 5. After the three open changes are archived

- [ ] 5.1 Deltas against the promoted specs, one requirement each, using the archived titles: `ad-plan-campaigns`, `ad-campaign-readout` (old campaigns still decided by name), `organic-search-readout`, and `experiment-property-links` (where the panel's data comes from). `site-analytics-readout` needs none.
