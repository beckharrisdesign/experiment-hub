# Organic search and analytics readout

One read-only command reads an experiment's search placement and usage for a date range: Search
Console, URL Inspection, GA4 and Vercel Web Analytics. It prints a row for the experiment's
checkpoint table. It's the organic counterpart of [ADS.md](ADS.md), and it changes nothing in any of
those tools.

Change: [`openspec/changes/archive/2026-12-10-organic-readout/`](../openspec/changes/archive/2026-12-10-organic-readout/), archived 2026-12-10. Specs: [organic-search-readout](../openspec/specs/organic-search-readout/spec.md), [site-analytics-readout](../openspec/specs/site-analytics-readout/spec.md).

## The command

Run it from Katy's terminal, because the keys resolve only there:

```bash
op run --env-file=.env.local -- pnpm tsx scripts/organic/readout.ts <slug> --checkpoint "<name>" --save
```

```bash
op run --env-file=.env.local -- pnpm tsx scripts/organic/readout.ts <slug> <from YYYY-MM-DD> <to YYYY-MM-DD>
```

- `--checkpoint` runs from the experiment's day 0 to the checkpoint's date, both from the registry. Its
  last block is the row to paste into the README.
- `--save` also writes `experiments/<slug>/readouts/<from>_<to>.md`, so the numbers outlive each
  tool's retention window.
- An unregistered slug is refused before anything is called.
- A source that fails prints one line naming the fix. The other sources still print.

## What each source answers

| Source | What the readout shows | What it can't answer |
| --- | --- | --- |
| Search Console | Impressions, clicks, CTR and average position for the property. These match the Performance view for the same dates, fresh days included. Also the top 10 queries and pages, and a row per keyword-family term ("not seen" when Google has none). | Rare searches: Google leaves them out of query rows, so the rows add up to less than the totals, and the readout says so. Days are Pacific Time and the freshest days may still change. |
| URL Inspection | Per key URL: "URL is on Google" or not, the coverage state, the last crawl date ("never crawled" if none) | Requesting indexing. Google's API only takes job postings and livestreams, so that stays a click in Search Console. |
| GA4 | Sessions and key events, in the property's time zone | Anything not marked as a key event |
| Vercel Web Analytics | Page views (without the download path), page views per download kind, and the custom event as a cross-check | Anything when the API doesn't answer. The readout then prints "read from the Vercel dashboard" with the link and dates, and the columns show "—". |

The readout never prints a 0 it didn't read. It doesn't subtract test traffic, and it doesn't judge
the numbers.

## The registry

An experiment's sources live in Notion, not in code. The readout loads them once per run, before
calling Google or Vercel. If Notion doesn't answer, it stops there.

| What | Where in Notion |
| --- | --- |
| The slug | **BHD Labs Database** row, `repo` |
| Day 0, key URLs, keyword family | the same row: **Day 0**, **Key URLs** (one per line), **Keyword family** |
| Checkpoints | **BHD Labs Checkpoints** rows (**Name**, **Date**), related through **Experiment** |
| Search Console property | **BHD Labs Assets** row, **Hub use** = *Search Console property*, value in **Resource identifier** |
| GA4 property | Assets row, **Hub use** = *GA4 property*, the property ID |
| Vercel project | Assets row, **Hub use** = *Vercel project*: the `prj_` ID, and the project's page in **URL** |
| Downloads and custom event | Assets rows, **Hub use** = *Tracked download* (a path such as `/downloaded/laser-dither`) and *Tracked event* |

Assets rows relate to their experiment through **Product**. An experiment is in the readout once it
has a Search Console, GA4 or Vercel project row. The checkpoint-table columns follow from those rows
when the experiment has checkpoints: downloads in path order.

When a site moves to a new Search Console property, set the old row's **Readiness** to *Retired*
and its **Retired on** to the last day it served. The readout reads days through that date from the
old property, later days from the new one, and combines a range that spans the move.
Dither works this way: its `dither-halftone-generator.vercel.app` row is retired on 2026-11-30.

Google can stop letting the account read the old property once the site has left it, as happened
to Dither's on 2026-12-10. Keep its last reading in the retired row's **Text**, in this form:

```text
2026-11-12 to 2026-11-30: 4 impressions, 1 click, position 115.25, read 2026-12-01
```

(`position none` when there were no impressions.) A range that asks for exactly those days uses the
reading instead of calling Google, and the cells say how much was stored. Only totals are kept, so
the keyword family, top queries and top pages leave those days out. A range that asks for other days
of the old property still reads it live.

`peace-love-and-compost` and `mvds` aren't hub experiment directories: one is the WordPress site, the
other the linked repo's site. Every registered site lists its sitemap's URLs as key URLs, so URL
Inspection covers each page the site asks Google to index.

The Search Console value must match the property exactly. A URL-prefix property ends in `/`; a domain
property is `sc-domain:example.com`. `scripts/organic/sites.ts` prints them in that form, beside the
Assets row that uses each one. A malformed value is refused with the row and field named.
`scripts/registry/snapshot.ts` saves what the tests read (`tests/fixtures/registry-snapshot.json`).

## One-time setup

1. In Cloud project **bhd-experiment-hub**, turn on the **Google Search Console API** and the **Google
   Analytics Data API**.
2. On the consent screen's **Data Access** page, add `webmasters.readonly` and `analytics.readonly`.
   The app is External, published and unverified. Don't submit it for verification: it isn't needed for
   Katy's own account.
3. Create the 1Password item **"Google Readout API"** in vault BHD Labs, with a `refresh token` field.
4. Mint the token:

   ```bash
   op run --no-masking --env-file=.env.local -- pnpm tsx scripts/google-readout-auth.ts
   ```

   `--no-masking` is required. Without it, `op run` prints `<concealed by 1Password>` in place of
   the client ID in the consent link, and in place of the token. Google then answers "Error 401:
   invalid_client". Google says "Google hasn't verified this app": choose Advanced, then continue.
   Paste the printed token into the vault item through the 1Password app.
5. Add these to `.env.local`:

   ```bash
   GOOGLE_READOUT_CLIENT_ID="op://BHD Labs/Google OAuth bhd-experiment-hub/client id"
   GOOGLE_READOUT_CLIENT_SECRET="op://BHD Labs/Google OAuth bhd-experiment-hub/client secret"
   GOOGLE_READOUT_REFRESH_TOKEN="op://BHD Labs/Google Readout API/refresh token"
   VERCEL_TOKEN="op://BHD Labs/Vercel/token"
   ```

6. List the Search Console properties the account can read, and add an Assets row for any experiment
   that's missing one:

   ```bash
   op run --env-file=.env.local -- pnpm tsx scripts/organic/sites.ts
   ```

The readout token is separate from the Google Ads token, on the same OAuth client. Re-consenting one
never breaks the other.

## Vercel's analytics API

The API works with the vault token (`op://BHD Labs/Vercel/token`). It doesn't work through the Vercel
connector, which answers 404. The readout tries the API on every run, and falls back to the
dashboard line if it ever stops answering.

| Date | Token | Result |
| --- | --- | --- |
| 2026-12-01 | Vercel connector | 404 Web Analytics not found (Dither, hub, Seed Organizer) |
| 2026-12-01 | vault token | Numbers, matching the dashboard's Day 7 hand read: 22 views of `/`, 1 `laser-dither`, 1 `laser-halftone`, 4 `png_downloaded` |

Two quirks seen on that first run, both handled in `lib/organic/vercel.ts`:
- Page-view rows carry `pageviews`, while event rows carry `count`.
- A bare date in `until` means the *start* of that day, so the readout sends whole UTC days.

## Tests

`tests/organic-readout.test.ts` covers the registry, each source and the output, with `fetch` mocked.
Nothing calls a live API in CI.
