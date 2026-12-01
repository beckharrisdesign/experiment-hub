## Context

The proposal and specs are approved (2026-12-01). This design settles how the readout gets its data, what it prints, and the two Vercel outcomes.

Three things were learned while writing it:

- **A hand read exists to check against.** PR #682 filled Dither's Day 7 row by hand on 2026-12-01. It gives:
  - Search Console, Nov 12–19: 3 impressions, 1 click, average position 147.
  - Search Console, Nov 12–30: 4 impressions, 1 click, average position 115.
  - Vercel, last 30 days: 24 page views, 22 of them on `/`.

  These are the first numbers the readout must reproduce.
- **Dither's checkpoint table has only Vercel columns.** The Search Console numbers sit in prose under it. To paste a row with no hand edits (spec: "The readout fits the experiment's checkpoint table"), the table needs Search Console columns. This change adds them.
- **The Vercel team still shows Pro on 2026-12-01,** so Dither's Vercel data is under the 12-month window for now, not the 1-month Hobby one.

## Goals / Non-Goals

**Goals:**
- One command per experiment and date range, read-only, run from Katy's terminal like the ads commands.
- Search Console and GA4 numbers that equal their UIs for the same dates.
- Vercel numbers from the API when it answers. When it doesn't, a plain "read from the dashboard" line.
- A checkpoint row that pastes into the experiment's README, and a dated saved copy.

**Non-Goals:**
- Everything in the proposal's "Not doing" list.
- Subtracting test traffic. The README notes which events were test runs, as Dither's does now.
- Interpreting the numbers. The readout reports a position of 115 from 4 impressions; it doesn't say whether that's good.

## User flow / IA

At a checkpoint, Katy runs one command from her terminal:

```bash
op run --env-file=.env.local -- pnpm tsx scripts/organic/readout.ts image-dithering --checkpoint "Week 6" --save
```

1. The readout looks up `image-dithering` in the registry. It stops if the slug isn't registered.
2. It works out the range: from the experiment's day 0 to the checkpoint's date, both from the registry. `<from> <to>` dates can be given instead of `--checkpoint`.
3. It reads each source the registry names: Search Console, then GA4, then Vercel. A source that fails says why, and the others still print.
4. It prints the full readout as markdown. With `--checkpoint`, the last line is the row to paste. With `--save`, it also writes `experiments/image-dithering/readouts/2026-11-12_2026-12-24.md`.
5. Katy pastes the row into the README's checkpoint table.

Two one-time setup commands come first; see Decision 3. `scripts/organic/sites.ts` lists the Search Console properties the Google account can read, to fill in the registry.

## Visual design / Figma

| Item               | Value |
| ------------------ | ----- |
| Primary file URL   | N/A — no UI |
| As-is frame(s)     | N/A |
| Proposed frame(s)  | N/A |
| Libraries / version| N/A |
| Code Connect       | N/A — no code surface |
| Breakpoints        | N/A — terminal and markdown output, not a responsive screen |
| Status             | N/A — the change adds a command, a registry and a doc. Its output is markdown in a terminal and in a README table, whose shape is set in Decision 9. |

## Decisions

### 1. No new dependencies: plain `fetch` against three REST APIs

`google-ads-api` only speaks Google Ads, and `googleapis` is a large install on a nearly full disk. Every call here is one authenticated POST or GET:

- Search Console: `POST https://searchconsole.googleapis.com/webmasters/v3/sites/{site}/searchAnalytics/query`
- URL Inspection: `POST https://searchconsole.googleapis.com/v1/urlInspection/index:inspect`
- GA4: `POST https://analyticsdata.googleapis.com/v1beta/properties/{id}:runReport`
- Vercel: `GET https://api.vercel.com/v1/query/web-analytics/{visits|events}/aggregate`

An access token comes from `https://oauth2.googleapis.com/token`, exchanged from the refresh token at the start of each run. The code lives in `lib/organic/`, beside `lib/google-ads/`: `registry.ts`, `google.ts`, `search-console.ts`, `ga4.ts`, `vercel.ts`, `readout.ts` (assemble), `format.ts` (markdown) and `errors.ts`.

### 2. A separate refresh token for the readout

- **Client:** the same desktop OAuth client as Ads (vault item "Google OAuth bhd-experiment-hub").
- **Scopes:** `webmasters.readonly` and `analytics.readonly`, on their own token.
- **Vault:** a new item "Google Readout API", field `refresh token`.
- **Environment:** `GOOGLE_READOUT_CLIENT_ID`, `GOOGLE_READOUT_CLIENT_SECRET` and `GOOGLE_READOUT_REFRESH_TOKEN`, as `op://` references in `.env.local` and listed in `.env.example`.

Why separate:
- Re-consenting or revoking one token never breaks the other.
- Each token holds only what its job needs.
- The Ads token isn't touched in this change.

The loopback consent code in `scripts/google-ads-auth.ts` moves into a shared helper. That script and a new `scripts/google-readout-auth.ts` both call it with their own scopes and vault destination. The Ads script's behavior doesn't change.

### 3. One-time setup, in order

1. **Turn on the Search Console API and the Google Analytics Data API** in Cloud project `bhd-experiment-hub`. This is done in the console, by Katy or by Claude in her Chrome.
2. **Add the two scopes on the consent screen's Data Access page.** The app is External, published and unverified. `analytics.readonly` is "sensitive" (Google files `webmasters.readonly` as non-sensitive, checked 2026-12-01), so Katy's consent shows "Google hasn't verified this app". She continues through Advanced. Don't submit for verification: it isn't needed for her own account.
3. **Mint the token.** Katy runs `scripts/google-readout-auth.ts` under `op run`, approves in the browser, and pastes the printed token into the new vault item. It goes through the 1Password app, never the CLI.
4. **Add the Vercel token reference to `.env.local`:** `VERCEL_TOKEN="op://BHD Labs/Vercel/token"`. The item already exists for Dither's deploy script. `.env.example` changes its note from "CI/deploy only" to include the local readout.
5. **Run `scripts/organic/sites.ts`** and fill in Search Console properties the registry doesn't have yet. Seed Organizer is the open one.

### 4. Search Console: match the Performance view

- **Fresh data.** Every query sends `dataState: "all"` and `type: "web"`. The Performance view includes fresh, not-yet-final days by default, and the API's default, `final`, leaves them out.
- **Totals.** One query with no dimensions gives impressions, clicks, CTR and average position for the property. These are the numbers that must match the UI. Top-query rows add up to less, because Google leaves out rare searches. The readout prints a one-line note when they do.
- **Last day with data.** *Changed during build, 2026-12-01.* This was going to be the latest date the `date` query returns. On a small site that's the last day with impressions, not the last day with data: Dither's Nov 12–30 rows stop at Nov 28. So the readout now does three things:
  - cuts the range at today in Pacific Time, because no later day can have data
  - prints Search Console's `firstIncompleteDate`, when it sends one, as the first day still being processed
  - prints the last day with any impressions

  The totals are the same either way; only the labels changed.
- **Top queries and top pages.** One query each, 10 rows, sorted by clicks then impressions.
- **Keyword family.** One query per term, filtered `query equals <term>`. Filters within a group can only be combined with AND, so one query can't cover several terms. A term with no rows prints "not seen".
- **Dates.** Search Console counts days in Pacific Time. The readout says so under its dates.

**First live check:** Dither, Nov 12–30, must return 4 impressions, 1 click, average position 115, the numbers the hand read took from the UI. If it doesn't, the `dataState` choice is the first suspect.

### 5. URL Inspection: one row per key URL

The API returns `indexStatusResult.verdict`, `coverageState` and `lastCrawlTime`. The readout prints:
- **Verdict:** `PASS` as "URL is on Google", anything else as "URL is not on Google". These are the UI's words.
- **Coverage state:** as given, for example "Submitted and indexed".
- **Last crawl:** a date in Pacific Time, or "never crawled" when absent.

The quota is 2,000 inspections a day per property. Dither has one key URL.

### 6. GA4: sessions and key events

Two `runReport` calls for the range:
- the `sessions` metric with no dimensions
- `keyEvents` by `eventName`, keeping events with a count above zero

GA4 applies the property's own time zone to the dates. The readout names the property and its time zone. A property with no key events shows "no key events recorded", not an empty table.

### 7. Vercel: try the API every run, fall back in the output

There's no decision gate on Vercel. Each run with a Vercel project in the registry calls the API with `VERCEL_TOKEN`:

- **On 200:** it prints page views and the registry's download counts. Both are production only, which is the API's default.
  - **Page views:** `visits/aggregate`, filtered to leave out the registry's excluded path prefix. For Dither that's `/downloaded/`.
  - **Downloads:** page views by `requestPath` under that prefix, one per kind: `screen-dither`, `screen-halftone`, `laser-dither`, `laser-halftone`. Page views survive a Hobby downgrade; custom events don't. The `png_downloaded` custom-event count prints beside them as a cross-check when the API returns it.
- **On any error:** it prints "Vercel: read from the dashboard" with the status and Vercel's message (for example, `404 Web Analytics not found`), the dashboard link, and the dates to set. Those checkpoint columns print "—".

The first Dither run settles which of the two holds. The connector's token got 404 on all three projects on 2026-12-01. The vault token is untested. Either way the code is the same, and the doc records the outcome with its date.

### 8. The registry

A TypeScript file, `lib/organic/registry.ts`, like the ads registry, so a mistyped slug or column is a type error:

```ts
export const ORGANIC_EXPERIMENTS = {
  "image-dithering": {
    day0: "2026-11-12",
    checkpoints: [
      { name: "Day 7", date: "2026-11-19" },
      { name: "Day 28", date: "2026-12-10" },
      { name: "Week 6 (decision)", date: "2026-12-24" },
    ],
    searchConsole: { site: "https://dither-halftone-generator.vercel.app/" },
    keyUrls: ["https://dither-halftone-generator.vercel.app/"],
    keywordFamily: ["image dithering", "dither effect", "dithering effect",
      "halftone generator", "halftone effect", "dither image online"],
    vercel: {
      teamId: "team_UhPjDkhxW0b4JX399pdc4iYs",
      projectId: "prj_zzPmzW4cVZnaGS67a4QzhQzqfOjU",
      dashboard: "https://vercel.com/katy-beckharrisdes-projects/dither-halftone-generator/analytics",
      excludePathPrefix: "/downloaded/",
      downloads: ["screen-dither", "screen-halftone", "laser-dither", "laser-halftone"],
      customEvent: "png_downloaded",
    },
    columns: ["sc.impressions", "sc.clicks", "sc.position", "index.verdict",
      "vercel.pageviews", "vercel.download:screen-dither", "vercel.download:screen-halftone",
      "vercel.download:laser-dither", "vercel.download:laser-halftone"],
  },
  "simple-seed-organizer": {
    ga4: { propertyId: "383008267" },
    searchConsole: null, // filled from scripts/organic/sites.ts, or stays null if none exists
    // checkpoints and columns added when the experiment has a checkpoint table
  },
} as const satisfies Record<string, OrganicExperiment>;
```

The Search Console site string must match the property exactly. A URL-prefix property ends in `/`; a domain property is `sc-domain:example.com`. `sites.ts` prints them in that form.

### 9. Output

The full readout is markdown in this order:
1. heading: experiment, range, date read, sources
2. Search Console totals
3. keyword family
4. top queries
5. top pages
6. index status
7. GA4
8. Vercel
9. notes: last day with data, time zones, rare searches left out
10. the checkpoint row, when asked for

The row's columns follow the registry's `columns` order, after the checkpoint name and date. A source that wasn't read prints "—", never 0.

**Dither's table gains Search Console columns.** Its README table becomes:

| Checkpoint | Date | Impressions | Clicks | Avg position | Indexed | Page views (excl. /downloaded) | screen-dither | screen-halftone | laser-dither | laser-halftone |

The Day 7 row is carried over from the hand read: 3, 1, 147, yes, then the existing Vercel values. That README edit lands in this change's PR, after PR #682 merges, because both edit the same table.

### 10. Errors name the fix

`lib/organic/errors.ts` maps failures to one line each, like `lib/google-ads/errors.ts`:

| Failure | What the readout says |
| --- | --- |
| `invalid_grant` | The readout token was revoked or expired: run `scripts/google-readout-auth.ts` again |
| 403 `SERVICE_DISABLED` | Turn on `<API name>` in `bhd-experiment-hub` |
| 403 on a property | The Google account can't read `<property>` |
| Missing environment variable | Which variable, and which vault reference it needs |

Each source fails on its own; the rest of the readout still prints.

### 11. Tests

- **Vitest unit tests** in `tests/organic-readout.test.ts`, with `fetch` mocked and fixture responses saved from the first live run. They cover:
  - an unregistered slug is refused before `fetch` is called
  - "not seen" and "never crawled"
  - the range is cut at the last day with data
  - the rare-search note
  - the dashboard-only Vercel line
  - "—", never 0, in the row
  - row columns in registry order
  - each error line
- **No live calls in CI.**
- **Live checks are manual tasks:**
  - Dither against the hand read
  - Seed Organizer against the GA4 UI

## Risks / Trade-offs

- **Vercel stays dashboard-only.** If the vault token also gets 404, nothing in this change can read Vercel. The readout still names the dates to set in the dashboard, and the retention window decides the deadline: 12 months while the team stays on Pro, 1 month after it drops to Hobby.
- **`dataState: "all"` includes fresh days that can still change.** The readout says how fresh its last day is. A saved copy is a snapshot; a later read of the same dates can differ slightly.
- **Tiny numbers move a lot.** At 4 impressions, one new impression shifts average position by dozens of places. The readout reports; the README's decision rule judges.
- **Which Google account can read what.** The token belongs to whichever account Katy consents with. A property shared only with another of her accounts fails with a named error (Decision 10). The fix is in Search Console or GA4 sharing, not in code.
- **Seed Organizer may have no Search Console property.** Its registry entry then has `searchConsole: null`, and the readout says "no Search Console property registered". Adding one is Katy's call and outside this change.
- **Unverified app with sensitive scopes.** Fine for Katy's own consent under the 100-user cap. If Google starts requiring verification for new sensitive scopes on published apps, the fallback is to move the app back to Testing. That brings back 7-day token expiry, so it's a last resort to be raised with Katy, not done quietly.
- **Day 28 is 2026-12-10.** If the readout isn't ready by then, Day 28 is read by hand like Day 7. The spec's check is Week 6 (2026-12-24).
