## Context

Four code-side lists hold experiment facts today:

- `lib/organic/registry.ts` (`ORGANIC_EXPERIMENTS`): four experiments. Search Console, GA4, Vercel, key URLs, keyword family, day 0, checkpoints and readout columns.
- `lib/google-ads/registry.ts` (`EXPERIMENT_ADS`): two experiments, each with its conversion action.
- `PROPERTY_LINK_EXTRAS` in `lib/property-links.ts`: WordPress admin, IONOS, a repo, a Vercel project, and two campaigns from before plan files.
- `data/experiments.json`: 21 rows, read only by `scripts/seed-supabase.ts` and `scripts/site-map/routes.js`.

Notion already has the BHD Labs Database (20 rows, slug in `repo`) and the linked BHD Labs Assets database (37 rows). The Assets rows are written for people. For example, Peace Love & Compost's analytics row has the Resource identifier "GA4 account 274888357, property 388472804, measurement ID G-55FCZN34SZ, Google tag GT-NC6V9QF". Code can't safely parse that, so the design adds one field that says which rows the hub reads, and leaves the human rows as they are.

## Goals / Non-Goals

**Goals:**

- Every value in the four lists has a Notion home, and a loader returns them in the shapes the code already uses, so readers change their source, not their logic.
- Katy approves every Notion schema change and every row before it's written.
- Before any code list is emptied, a test proves that what Notion returns matches what the code holds.

**Non-Goals:**

- Rewriting the human Assets rows. They keep their wording, and the hub ignores rows it isn't told to read.
- Any change to the experiment page beyond the Links card's source. Its look doesn't change.
- Kill reasons for dead experiments. That's `publish-the-graveyard`.

## User flow / IA

What Katy does after this change:

1. **A new site or property:** add an Assets row linked to the experiment, set **Hub use**, and put the ID in **Resource identifier** (or the address in **URL**).
2. **A site moves:** set the old Search Console row's **Readiness** to Retired and its **Retired on** to its last day, then add a row for the new property. The readout combines the two, just as `previous` does today.
3. **A readout schedule:** set **Day 0** on the experiment's row, and add the checkpoints in **BHD Labs Checkpoints**, linked to it.
4. **Then:** run the command. Nothing to commit or deploy.

## Visual design / Figma

| Item | Value |
| --- | --- |
| Primary file URL | N/A — no UI |
| As-is frame(s) | N/A — no UI |
| Proposed frame(s) | N/A — no UI |
| Libraries / version | N/A |
| Code Connect | N/A — no code surface changes |
| Breakpoints | N/A |
| Status | N/A. The Links card draws from a new source but looks the same. When Notion doesn't answer it isn't drawn, which already happens today when it has nothing to show (Katy, 2026-12-02: "Keep it hidden"). |

## Decisions

### D1. Notion schema: three properties, one database, two Assets fields

Every item below needs Katy's OK before it's created.

| Where | New | Type | Holds |
| --- | --- | --- | --- |
| BHD Labs Database | **Day 0** | date | The day the experiment went live. Checkpoint ranges start here. |
| BHD Labs Database | **Key URLs** | text, one URL per line | The pages the readout inspects. Kept on the row, not as Assets rows, because they're pages to watch, not things owned (it would otherwise add 21 rows). |
| BHD Labs Database | **Keyword family** | multi-select | The phrases the readout reports on. |
| BHD Labs Assets | **Hub use** | select | What the hub reads the row as. Empty means the hub ignores the row. |
| BHD Labs Assets | **Retired on** | date | The last day a retired asset was in use. Also useful outside the hub. |
| New: **BHD Labs Checkpoints** | Name (title), Date, Experiment (relation) | database | One row per checkpoint. |

**Why a Checkpoints database, not a text field:** a checkpoint is a name and a date, and a list of those typed into one text field is easy to break. The next change, campaign rigor, needs the same thing with a threshold and a decision attached. A database grows into that, and a text field doesn't. *Alternative:* leave checkpoints in code until that change. That keeps a per-experiment list in code, which the decision rules out.

**Hub use** options and what the hub reads from each:

| Hub use | Read from | Replaces |
| --- | --- | --- |
| Search Console property | Resource identifier, exactly as the API expects it (`sc-domain:…` or a URL ending in `/`). A Retired row with Retired on becomes `previous`. | `searchConsole` |
| GA4 property | Resource identifier (the property ID) | `ga4.propertyId` |
| Vercel project | Resource identifier (project ID), URL (`https://vercel.com/<team>/<project>`) | `vercel.projectId`, `projectName`, `dashboard` |
| Tracked download | Resource identifier, the full path (e.g. `/downloaded/screen-dither`) | `vercel.downloads`, `excludePathPrefix` |
| Tracked event | Resource identifier (e.g. `png_downloaded`) | `vercel.customEvent` |
| Ads conversion action | Resource identifier (action ID), Name | `EXPERIMENT_ADS` |
| Ads campaign | Resource identifier (campaign ID), Name | the extras' `campaigns` |
| Site admin | URL | the extras' `wordpress` |
| Hosting | Provider, URL | the extras' `ionos` |
| Repository | Resource identifier (`owner/repo`) | the extras' `repo` |

**Kept in code, because they're facts about one account and not about experiments:** the Vercel team ID and slug, the Ads account and its `ocid`, and the GitHub owner. They sit beside `ADS_ACCOUNT` as they do now. Readout **columns** aren't stored either: they follow from which sources an experiment has (Search Console columns plus index, GA4 sessions, Vercel page views plus one column per tracked download). That gives exactly Dither's list today, and the other three have none.

### D2. Rows: reuse where a human row already says it, add the rest

The rows below are the draft list for Katy's OK. "Set" means setting Hub use (and, where noted, a field) on an existing row without rewording it.

| Experiment | Set on existing rows | New Assets rows |
| --- | --- | --- |
| image-dithering | — | Search Console ×2 (current; previous, Retired on 2026-11-30), Vercel project, Tracked download ×4, Tracked event |
| simple-seed-organizer | "SSO · Vercel": Vercel project (needs its ID and URL filled in) | Search Console, GA4 property, Ads conversion action (7659388987 Sign-up), Ads campaign (23959912764 SSO-validation-phase1) |
| peace-love-and-compost | "WordPress install": Site admin; "Hosting": Hosting | Search Console, GA4 property (388472804). The existing analytics row keeps its description. |
| mvds | "MVDS — Repository": Repository | Search Console, Vercel project |
| etsy-listing-kit | — | Ads conversion action (7917701953), Ads campaign (24091208777 etsy-listing-kit-test1) |

That's 18 new Assets rows and 4 existing rows set. The row-level values (Day 0, Key URLs, Keyword family) go on 4 experiments, and 3 checkpoint rows go on Dither.

### D3. One loader, read once per run

`lib/registry/load.ts` exports `loadRegistry()`:

- It reads the BHD Labs Database (every page, as `getExperimentsFromNotion` does), the Assets rows with Hub use set, and the Checkpoints rows.
- It returns `{ experiments: Record<slug, ExperimentFacts> }` with adapters `toOrganic()`, `toAds()` and `toLinkExtras()`, which produce today's shapes: `Record<string, OrganicExperiment>`, `Record<string, ExperimentAds>` and `Record<string, PropertyLinkExtras>`.
- It's cached for 60 seconds on the server, the same window as `lib/notion-experiments.ts`. That window is what "within a minute" means in the spec.
- It throws `RegistryUnavailableError` when Notion doesn't answer. Callers decide what that means, per spec requirement 3.

Readers take the registry as an argument, the way `lib/organic/readout.ts` already does with `deps.registry`:

- `attributeCampaign(name, adsRegistry)`: the longest-prefix match over the slugs that have Ads, unchanged.
- `experimentAds(slug, adsRegistry)` and `organicExperiment(slug, organicRegistry)`. These keep their refusals, now naming the Notion row and field: *"No experiment has `repo` = `foo` in the BHD Labs Database"* or *"etsy-listing-kit has no Assets row with Hub use = Ads conversion action"*.
- `resolvePropertyLinks(slug, { organic, extras, ads })` already takes these as options. The page passes the loaded registry, or skips the card on `RegistryUnavailableError` and logs it.

`LEGACY_CAMPAIGNS` and `RUN_ID` stay in code as rules about names (proposal, Not doing).

### D4. Proving parity before anything is deleted

1. `scripts/registry/snapshot.ts` runs from Katy's terminal (`op run … pnpm tsx scripts/registry/snapshot.ts`) and writes `tests/fixtures/registry-snapshot.json` from `loadRegistry()`.
2. A parity test checks the snapshot's adapters against today's `ORGANIC_EXPERIMENTS`, `EXPERIMENT_ADS` and `PROPERTY_LINK_EXTRAS`, field for field. It has to pass before the code rows are removed.
3. Then the code rows go. The parity test turns into a shape test, and every other test reads the snapshot.

When Katy changes Notion later, the snapshot only needs refreshing if a test depends on the change. Tests never fail because Notion moved on.

### D5. The catalog: a Notion miss is a miss

In `lib/data.ts`, `getExperimentById` and `getExperimentBySlug` stop falling through to Supabase when Notion answers without a match. They fall through only when the Notion read throws. The fall-through comment ("so experiments not yet in Notion still resolve") goes. That's what makes the nine file-only slugs (D6) matter.

### D6. The nine slugs that exist only in `data/experiments.json`

Defaults for Katy's OK, row by row:

| Slug | In the file | Default | Why |
| --- | --- | --- | --- |
| ai-event-landing-zone | Landing Zone, Archived | Drop the file row | It's the Notion row `landing-zone` under an older slug. Changing that row's `repo` would change its public address. |
| web-to-figma-grabber | Active | Drop the file row | It's the Notion row `figma-grabber`, Launched, for the same reason. |
| snap-issue | Active | Set `repo` = `snap-issue` on the Snap Issue row | That row has no slug today, so nothing can find it by slug. |
| generative-sandbox | Active | New Notion row, `Public` unchecked, Status Dogfooding | Live code (`app/generative-sandbox`) with no registry row. |
| seed-finder, garden-guide-generator, photo-memories, the-illuminator, experience-principles-repository | Abandoned | New Notion rows, Status Sunset, `Public` unchecked | `publish-the-graveyard` already plans these rows. Creating them here, without kill reasons, keeps the slugs; that change adds the `Outcome` text and decides about `Public`. |

The seed's prototype and documentation rows that point at a dropped slug get re-pointed to the Notion slug (`landing-zone`, `figma-grabber`), or removed when there's no match.

### D7. Configuration

- **New key** `NOTION_ASSETS_DATA_SOURCE_ID` (`collection://391a8a04-…`), and `NOTION_CHECKPOINTS_DATA_SOURCE_ID` once that database exists. Each goes into `.env.example`, the vault (`op://BHD Labs/Notion/…`), `scripts/sync-secrets.sh` (target `vercel`, which is how production gets it) and `deploy-hub.yml` (the preview env block and the preview `--env` loop). *Corrected 2026-12-02 during apply: an earlier draft named `sitemap-capture.yml`, but no workflow runs `routes.js`, and it left out `sync-secrets.sh`.*
- **Notion sharing:** the "BHD Portfolio" integration is shared with BHD Labs Assets and the new Checkpoints database. Katy does this in Notion's Connections menu.
- **`scripts/site-map/routes.js`:** becomes async and reads Notion through the same loader. It's run by hand, and its test reads the snapshot.

### D8. Order of work

1. The Notion schema and rows, after Katy's OK (D1, D2, D6).
2. The loader, the snapshot script and the parity test (D3, D4). Nothing in code is removed yet.
3. Readers switch to the loader, one at a time: organic, then Ads, then the Links card. Each ships with its tests green.
4. The code rows are removed, `data/experiments.json` is deleted, and the seed and site map move to Notion (D5, D7).
5. Docs and skills.
6. In a separate step after `organic-readout`, `experiment-property-links` and `google-ads-campaign-service` are archived: deltas against their promoted specs.

## Risks / Trade-offs

- **Notion as a runtime dependency for commands.** If Notion is down, nothing runs, and that's on purpose (spec requirement 3). The commands are run by hand, so a retry costs nothing.
- **A field typed wrong in Notion.** A Search Console property without its trailing `/` is accepted by Notion and rejected by Google. The loader checks the formats it knows (`sc-domain:` or a URL ending in `/`, numeric GA4 and Ads IDs, `prj_` Vercel IDs) and refuses with the row's name, before any call.
- **Assets is described as private, and the hub now depends on it.** The integration can read it, but the hub only ever shows Links-card values in edit mode, as it does today. Nothing from Assets reaches a public page.
- **Nine abandoned or renamed slugs.** With D5, a page that resolved only through Supabase now 404s. D6 covers every known case; the seed run's row count (spec requirement 5) catches any that's missed.
- **Lists in Notion.** Key URLs and checkpoints are easier to mistype in Notion than in code, which a type check would catch. The loader's format checks and the parity test are the trade for editing them without a deploy.
