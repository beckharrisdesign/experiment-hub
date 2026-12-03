## Human anchor

> "do I have a method for checking the search placement and analytics for the dithering experiment -- or experiments in general?"
>
> — Katy, 2026-12-01

The answer on 2026-12-01 was no. Paid ads have a readout. Organic search and site analytics are read by hand from three dashboards, one experiment at a time.

## Outcomes

- **Who:** Katy, at each dated checkpoint of an experiment whose test is organic: today the Dither & Halftone Generator; next, any tool site or landing page whose question is "does it rank, and does anyone use it?"
- **Job:** Get an experiment's search placement and usage numbers for a date range in one command, in the shape its checkpoint table already uses, without opening Search Console, GA4 and Vercel side by side.
- **Done when:**
  1. A checked-in registry lists, per experiment:
     - its Search Console property
     - its GA4 property ID, if it has one
     - its Vercel project, if it uses Vercel Web Analytics
     - its key URLs
     - its keyword family

     `image-dithering` and `simple-seed-organizer` are in it.
  2. One command, given an experiment and a date range, prints from Search Console:
     - impressions, clicks and average position for the property
     - the top queries and top pages
     - a line for each keyword-family term: its impressions and position, or "not seen"
     - the index status of each key URL (Google's verdict and last crawl date), from URL Inspection

     Totals equal the Search Console Performance view for the same property and dates. The readout names the last day Search Console has data for, because it runs two to three days behind.
  3. When the experiment has a GA4 property, the same command prints its sessions and key-event counts for the range, matching the GA4 UI for the same dates.
  4. For Vercel Web Analytics, the readout either prints page views and the experiment's custom events from Vercel's API, or prints "read from the Vercel dashboard" with the link and dates and leaves those columns blank. Which of the two depends on the investigation below. It never prints a zero it didn't read.
  5. A flag prints the numbers as one row of the experiment's own checkpoint table, ready to paste into its README. Another saves a dated copy of the full readout next to the experiment. Dither's Week 6 decision row (2026-12-24) is filled this way. If the readout is ready by 2026-12-10, its Day 28 row is too.
- **Not doing:**
  - Paid ads. They stay in `scripts/ads/` and `docs/ADS.md`.
  - A hub dashboard page, scheduled runs or emailed reports.
  - Writing into READMEs or Notion. The readout prints a row; Katy pastes it.
  - Requesting indexing. Google's Indexing API only accepts job postings and livestreams, so "Request indexing" stays a manual click in Search Console.
  - Rank tracking beyond what Search Console reports: no SERP scraping or third-party rank tools.
  - Bing Webmaster Tools, Etsy shop stats and eRank. Etsy has its own pipeline.
  - Changing any setting in Search Console, GA4 or Vercel, including the Vercel Pro decision.
  - Filling Dither's Day 7 row. That is being done by hand on 2026-12-01.

## Why

Dither's whole question is organic: the README calls it "the first test of whether a programmatic-SEO tool site for makers can rank." The README's method is a table filled by hand from dashboards at dated checkpoints. It has already slipped:
- **Day 7 (2026-11-19):** the indexed check and first numbers were never recorded.
- **Pro trial end (~2026-11-26):** no decision on keeping Pro was recorded.
- **"Request indexing" retry:** due 2026-11-13, never ticked off.

The windows that hold the data are short, so a skipped checkpoint can lose numbers rather than just delay them:
- Vercel Web Analytics keeps 1 month on Hobby. If the trial lapsed, Dither's first days (from 2026-11-12) start dropping out around 2026-12-12.
- GA4 property 506820302 (portfolio + hub) keeps event data for 2 months.
- Search Console keeps 16 months, but Dither's decision is due at week 6.

No code in the repo reads Search Console or GA4 reports. Paid search already has the pattern this change copies: a registry (`lib/google-ads/registry.ts`), a read-only readout command (`scripts/ads/readout.ts`) and a hub-level doc (`docs/ADS.md`).

Most of the base already exists:
- **A Google client.** The `bhd-experiment-hub` Cloud project has a desktop OAuth client (vault item "Google OAuth bhd-experiment-hub"). Its consent screen is External and published, so refresh tokens don't expire after 7 days. `scripts/google-ads-auth.ts` already mints a refresh token from Katy's terminal, for the Ads scope only.
- **The properties.**
  - Dither has a verified URL-prefix Search Console property (2026-11-12).
  - GA4 has properties for Seed Organizer (383008267), portfolio + hub (506820302) and Peace Love & Compost (388472804).
  - Dither uses Vercel Web Analytics and has no GA4.

## What changes

- **A registry for organic experiments,** checked in like the ads registry. Each entry maps an experiment slug to:
  - its Search Console property, written exactly as the API expects it (URL-prefix or `sc-domain:`)
  - its GA4 property ID, if any
  - its Vercel project and team, if any
  - its key URLs
  - its keyword family
  - its checkpoint-table columns

  Dither's keyword family comes from its README: "image dithering", "dither effect", "dithering effect", "halftone generator", "halftone effect", "dither image online". Seed Organizer's Search Console property still has to be found.
- **Read-only Google access.** Two read-only scopes are added to the existing client and consent screen: `webmasters.readonly` and `analytics.readonly`. The Search Console API and the Analytics Data API are turned on in `bhd-experiment-hub`. A refresh token for the readout is minted from Katy's terminal, the way the Ads token was, and saved in the vault. Whether it is a separate token or a re-mint of the Ads one is settled in design. The aim is that re-consenting for one never breaks the other.
- **A Search Console section.** It uses `searchanalytics.query` for:
  - property totals: a query with no dimensions, so the totals match the UI
  - top queries and top pages
  - the keyword-family rows

  It uses URL Inspection for each key URL's verdict, coverage state and last crawl. The daily quota is 2,000 inspections per property, which a handful of URLs won't approach.
- **A GA4 section.** One `runReport` per experiment with a property: sessions and key events by event name for the range.
- **A Vercel section, decided by evidence.** What's known as of 2026-12-01:
  - The Vercel connector gets 404 "Web Analytics not found" for Dither. Web Analytics is on for that project and stored events on 2026-11-12 (dashboard-confirmed).
  - The same 404 comes back for the hub and Seed Organizer, so it isn't something specific to Dither.
  - Vercel's Web Analytics API docs (updated 2026-06-26) name no plan or add-on requirement. Their prerequisites are: Web Analytics on for the project, an access token, and the team ID. This request already sends the team ID.

  So the plan and the project setting are the unlikely causes. The likely one is the access the connector's token holds. The untested path is the vault token Dither's deploy script uses (`op://BHD Labs/Vercel/token`). One read-only request with it, from Katy's terminal, settles which way the readout goes:
  - **200:** the readout reads Vercel through that token.
  - **Also 404:** Vercel stays dashboard-only, and the readout says so in its output and in the doc.
- **Checkpoint output.** One flag prints a single row shaped like the experiment's own checkpoint table. Another saves the full readout, dated, in the experiment's folder, so the numbers outlive each dashboard's retention window.
- **A hub-level doc,** the organic counterpart of `docs/ADS.md`. It covers the registry, the credentials, the commands, and what each source can and can't answer.

No Figma round: this change adds no screens. It is a command, a registry and a doc.

## Capabilities

### New Capabilities

- `organic-search-readout`: an experiment's Search Console numbers for a date range (totals matching the UI, top queries and pages, keyword-family positions, and key-URL index status), from a checked-in registry, with a checkpoint-row and a dated-save output.
- `site-analytics-readout`: an experiment's usage for the same range: GA4 sessions and key events where it has a property, and Vercel Web Analytics page views and custom events through the API or an explicit dashboard-only line. It never shows an unread value as zero.

### Modified Capabilities

None. `google-ads-client` and the ads readout are untouched. This change reuses their OAuth client and shape, not their code paths.

## Impact

- **Code:** a new registry and readout module beside `lib/google-ads/`, a command under `scripts/`, and a token-minting script, or an extension of `scripts/google-ads-auth.ts`; design decides which.
- **Experiments:**
  - Dither is the first real user, at Week 6 (2026-12-24), and at Day 28 (2026-12-10) if ready.
  - Seed Organizer is registered for GA4.
  - Nothing changes in either experiment's code.
- **Credentials:**
  - two read-only scopes added to the existing client's consent screen
  - two APIs turned on in `bhd-experiment-hub`
  - one new refresh token in the vault
  - possibly the existing Vercel vault token reused for reading
  - no new OAuth client
- **Katy-only steps:**
  - the consent click when the token is minted
  - the one Vercel test request from her terminal, since vault reads only work there
- **Money:** none.
- **Risks to settle in design:**
  - **Vercel:** if the vault token also gets 404, Vercel stays dashboard-only and the Hobby 1-month window becomes the binding deadline at every checkpoint.
  - **Which Google account can see what:** whether one Google account owns or can read every Search Console property and GA4 property the registry names. A property the consenting account can't see fails with a named error, not zeros.
  - **Seed Organizer's Search Console property:** whether one exists, and which kind it is.
  - **Matching the UI:** anonymized queries make top-query rows add up to less than the totals. The readout shows both and says why, rather than "fixing" the gap.

## Optional links

- Paid counterpart: `docs/ADS.md`, `scripts/ads/readout.ts`, `lib/google-ads/registry.ts`, `openspec/changes/archive/2026-12-02-google-ads-campaign-service/`
- Dither checkpoints and analytics notes: `experiments/image-dithering/README.md` (Status, Analytics sections)
- Experiment directory: `experiments/image-dithering/`
- Google client and consent screen: `docs/GOOGLE_ADS_SETUP.md` (shared client section)
- Analytics events for the kit (GA4): `docs/ANALYTICS_PLAN.md`
- API references:
  - [Search Analytics query](https://developers.google.com/webmaster-tools/v1/searchanalytics/query)
  - [URL Inspection](https://developers.google.com/webmaster-tools/v1/urlInspection.index/inspect)
  - [GA4 Data API runReport](https://developers.google.com/analytics/devguides/reporting/data/v1/rest/v1beta/properties/runReport)
  - [Vercel Web Analytics API](https://vercel.com/docs/analytics/web-analytics-api)
