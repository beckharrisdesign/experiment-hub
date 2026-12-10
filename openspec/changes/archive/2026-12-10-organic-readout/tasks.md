# Tasks — organic-readout

Every live step below runs in Katy's terminal:

```bash
op run --env-file=.env.local -- pnpm tsx scripts/organic/<command>.ts …
```

Agents prepare the command and read the result back. Everything here is read-only: the readout changes nothing in Search Console, GA4 or Vercel.

## 1. User outcomes (from spec scenarios)

- [x] 1.1 **Readout names the sources it read.** Katy runs the readout for `image-dithering`. The heading names the experiment, the dates, the Search Console property and the Vercel project, and she typed none of them. *(Live 2026-12-01: "Sources: Search Console property https://dither-halftone-generator.vercel.app/; Vercel project dither-halftone-generator." **Superseded 2026-12-01 (PR #686):** Dither moved to `https://dither.beckharrisdesign.com/` (#687). The registry now names that property, with the old `*.vercel.app` one as `previous` through 2026-11-30, and a range across the move reads both and combines them; the heading names both. This live check was against the old property.)*
- [x] 1.2 **Readout refuses an experiment that isn't registered.** A slug that isn't registered stops before any API call and says where the registry is. *(2026-12-01: the real command on `nope` printed `"nope" isn't registered for the organic readout. Add it to lib/organic/registry.ts.` and exited 1. A unit test confirms no fetch was made.)*
- [x] 1.3 **Totals match the Search Console Performance view.** For Dither, Nov 12–30:
  - the readout shows 4 impressions, 1 click and average position 115, the numbers read by hand from the UI on 2026-12-01
  - a note appears when top queries add up to less than the totals

  *(Live 2026-12-01: 4 / 1 / 25.0% / 115.3, which the UI rounds to 115. The rare-search note appeared, since the query rows add up to 2. Day 7, Nov 12–19: 3 / 1 / 146.7, against the hand read's 147.)*
- [x] 1.4 **Keyword-family terms show their position or "not seen".** Each of Dither's six family terms has a row, and a term with no data says "not seen". *(Live 2026-12-01: all six "not seen", matching the hand read's "None are in the keyword family yet".)*
- [x] 1.5 **Readout names the last day with data.** A range that runs past today (Pacific) is cut there, and the readout says so. It also names the first day still being processed, and the last day with any impressions. *(Changed in build: see design Decision 4. Live 2026-12-01: "Days from 2026-11-30 on are still being processed". The first run said the last day with impressions was Nov 30, because fresh-data rows come back with 0 impressions. Now filtered, with a regression fixture. The range cut is unit-tested.)*
- [x] 1.6 **A property the account can't read fails by name.** A property the Google account can't read prints which property and that access is missing, with no numbers. *(Unit-tested. Seen live 2026-12-10, Dither's first Day 28 run: Google had dropped the account's access to `dither-halftone-generator.vercel.app`, and the readout printed "Search Console: the Google account behind the readout can't read https://dither-halftone-generator.vercel.app/ and https://dither.beckharrisdesign.com/. Share it with that account, or fix its Resource identifier in the BHD Labs Assets row." with no Search Console numbers. It named both properties because a range across the move is read as one; the new one was readable. Led to 1.14.)*
- [x] 1.7 **Each key URL shows its verdict and last crawl.** Dither's homepage shows the same verdict and last crawl date as URL Inspection in the Search Console UI on the same day. *(2026-12-01: the readout says "URL is on Google", "Submitted and indexed", last crawl 2026-11-12. URL Inspection in the UI, checked the same day in Katy's Chrome, says "URL is on Google", "Page is indexed", last crawl "Nov 12, 2026, 11:28:08 AM", via the sitemap. "Submitted and indexed" is the API's coverage wording for the UI's "Page is indexed". Checked against the old `*.vercel.app` property with one key URL. Since PR #686, Dither lists its six sitemap URLs on the new domain, inspected in the new property.)*
- [x] 1.8 **Readout prints a checkpoint row ready to paste.** `--checkpoint "Day 28"` prints one row in the column order of Dither's README table. Unread sources show "—", never 0. *(Live 2026-12-01 with `--checkpoint "Day 7"`: `| Day 7 | 2026-11-19 | 3 | 1 | 146.7 | yes | 22 | 0 | 0 | 1 | 1 |`, in README column order. The hand row has `laser-halftone` 0 after subtracting test runs; the readout counts them, as the README now says. Ticked at Day 28 (4.4): the readout's Day 28 row went into the README as printed, 2026-12-10.)*
- [x] 1.9 **Readout saves a dated copy in the experiment's folder.** `--save` writes `experiments/image-dithering/readouts/<from>_<to>.md`, with the date it was read. *(Unit-tested. First live save 2026-12-10: `experiments/image-dithering/readouts/2026-11-12_2026-12-10.md`, "Read 2026-12-10".)*
- [x] 1.10 **GA4 sessions and key events match the GA4 UI.** Seed Organizer's sessions and key events for Nov 1–30 equal the GA4 UI for property 383008267 and the same dates. *(2026-12-01: the readout says 12 sessions and no key events, dates in America/Chicago. The GA4 Traffic acquisition report, set to "Last month" (Nov 1–30, 2026) in Katy's Chrome, shows 12 sessions (Direct 7, Paid Search 3, Organic Search 2) and 0.00 key events.)*
- [x] 1.11 **Vercel numbers come from the API when it answers.** If the vault token works for Dither, page views (without `/downloaded/`) and the four download counts equal the Vercel dashboard for the same dates. *(Live 2026-12-01: the vault token works. 22 page views of `/`, 1 `laser-dither`, 1 `laser-halftone`, and 4 `png_downloaded` events. These equal the hand read from the dashboard. Two fixes came out of the first live run: Vercel names the field `pageviews`, not `count`, and a bare `until` date means the start of that day, so the readout now sends whole UTC days.)*
- [x] 1.12 **Vercel is marked dashboard-only when the API doesn't answer.** If it doesn't, the readout prints Vercel's status and message, the dashboard link and the dates to set, and the Vercel columns show "—". *(Unit-tested. Seen live too, on the first run, when the field name was wrong: "Vercel answered without counts (fields: requestPath, visitors, pageviews)" with the dashboard link.)*
- [x] 1.13 **An experiment without GA4 or Vercel shows no usage section.** A registered experiment with neither says it has no site analytics registered and prints search numbers only. Checked with a test fixture: no current experiment is set up that way. *(Unit test "says when an experiment has no site analytics registered".)*
- [x] 1.14 **A retired property Google won't read any more still counts.** Dither's Day 28 run on 2026-12-10 got a 403 for `dither-halftone-generator.vercel.app`, gone from the account's site list, so Search Console printed nothing. The retired row's **Text** now holds its last reading (Nov 12–30: 4 / 1 / 115.25, read 2026-12-01, from 1.3 and 4.1). A range asking for exactly those days uses it without calling Google, and the impressions and clicks cells say how much was stored. Other days of the old property are still read live. *(Unit tests in `tests/organic-readout.test.ts` and `tests/lib/registry-model.test.ts`. Live 2026-12-10: 113 impressions = 4 stored + 109 live.)*
- [x] 1.15 **No downloads after the hub took over counts each kind as 0.** Labs can't split downloads by kind, so the first Day 28 run left every kind "—" though GA4 counted none. A GA4 total of 0 now means 0 of each. *(Unit test; live 2026-12-10: laser-dither "4 (Vercel 4 through 2026-12-07, GA4 0 from 2026-12-08)".)*

Only one of 1.11 and 1.12 can happen live for Dither. The other is checked by unit test, and the result records which one happened.

## 2. Setup (no prototype shell: this change adds no app)

- [x] 2.1 Turn on the **Search Console API** and the **Google Analytics Data API** in Cloud project `bhd-experiment-hub`. Done by Katy, or by Claude in her Chrome with her OK. *(2026-12-01, by Claude in Katy's Chrome at her request: both APIs' pages now show "Disable API".)*
- [x] 2.2 Add `webmasters.readonly` and `analytics.readonly` on the consent screen's Data Access page. Don't submit for verification. *(2026-12-01, by Claude in Katy's Chrome: "Data access changes saved", and both are still listed after a reload. Google counts `webmasters.readonly` as non-sensitive and `analytics.readonly` as sensitive. No justification was entered and nothing was submitted. The app's publishing status is still "In production".)*
- [x] 2.3 Create the 1Password item **"Google Readout API"** in vault BHD Labs, with a `refresh token` field (Katy). *(2026-12-01.)*
- [x] 2.4 Katy runs `scripts/google-readout-auth.ts` (built in 3.2). She continues past "Google hasn't verified this app" and pastes the printed token into 2.3's field through the 1Password app. *(2026-12-01. The first try got "Error 401: invalid_client": `op run` had masked the client ID in the printed link. The command now uses `--no-masking`.)*
- [x] 2.5 Katy adds these four lines to `.env.local`:
  - `GOOGLE_READOUT_CLIENT_ID="op://BHD Labs/Google OAuth bhd-experiment-hub/client id"`
  - `GOOGLE_READOUT_CLIENT_SECRET="op://BHD Labs/Google OAuth bhd-experiment-hub/client secret"`
  - `GOOGLE_READOUT_REFRESH_TOKEN="op://BHD Labs/Google Readout API/refresh token"`
  - `VERCEL_TOKEN="op://BHD Labs/Vercel/token"`

  `.env.example` lists all four, in 3.9.
- [x] 2.6 Katy runs `scripts/organic/sites.ts`. Its output fills in Seed Organizer's Search Console property, or confirms it has none. *(2026-12-01: the account owned three properties then: Dither, `https://peaceloveandcompost.com/` and `sc-domain:simpleseedorganizer.app`. The last is now in the registry. Later the same day PR #686 registered Peace Love & Compost and MVDS (`https://mvds-roan.vercel.app/`), and Dither's new `https://dither.beckharrisdesign.com/` property was added and verified. MVDS's property was verified after mvds#143 deployed (21:42Z; sitemap read, Success, 2 pages), so the account now owns five: the old Dither `*.vercel.app` one, `https://dither.beckharrisdesign.com/`, `https://peaceloveandcompost.com/`, `sc-domain:simpleseedorganizer.app` and `https://mvds-roan.vercel.app/`.)*

## 3. Implementation (tests first, `fetch` mocked, no live calls in CI)

- [x] 3.1 `lib/organic/registry.ts`: Dither and Seed Organizer entries as in design Decision 8. Lookup refuses unknown slugs. Checkpoint names resolve to a day-0-to-date range. Unit tests first (1.1, 1.2).
- [x] 3.2 Move the loopback consent flow from `scripts/google-ads-auth.ts` into a shared helper, with no change to the Ads script's behavior. Add `scripts/google-readout-auth.ts` with the two read-only scopes and the new vault destination (2.4).
- [x] 3.3 `lib/organic/google.ts`: exchange the refresh token for an access token, plus an authenticated JSON POST. `lib/organic/errors.ts` maps `invalid_grant`, `SERVICE_DISABLED`, a 403 on a property, and missing environment variables to the one-line fixes in design Decision 10. Unit tests for each mapping (1.6).
- [x] 3.4 `lib/organic/search-console.ts`: unit tests first (1.3–1.5).
  - property totals with no dimensions
  - last day with data from the `date` dimension, cutting the range there
  - top 10 queries and pages
  - one filtered query per keyword-family term, with "not seen" for no rows
  - `dataState: "all"`, `type: "web"`
- [x] 3.5 URL Inspection in the same module: verdict in the UI's words, coverage state, last crawl in Pacific Time, "never crawled" when absent (1.7).
- [x] 3.6 `lib/organic/ga4.ts`: `runReport` for sessions, and key events by event name with zero counts dropped. Names the property and its time zone (1.10).
- [x] 3.7 `lib/organic/vercel.ts`: page views without the excluded prefix, download counts by path, the custom-event count as a cross-check. Any error becomes a dashboard-only result carrying Vercel's status and message. Unit tests for both outcomes (1.11, 1.12).
- [x] 3.8 `lib/organic/readout.ts` and `format.ts`: unit tests for "—" not 0, column order, the rare-search note, and the no-analytics fixture (1.8, 1.9, 1.13).
  - assemble the sources, each failing on its own
  - markdown in the design Decision 9 order
  - the checkpoint row in registry column order
  - `--save` to `experiments/<slug>/readouts/<from>_<to>.md`
- [x] 3.9 Scripts and environment:
  - `scripts/organic/readout.ts`, taking `<slug> <from> <to>` or `<slug> --checkpoint "<name>"`, plus `--save`
  - `scripts/organic/sites.ts`, listing the Search Console properties the account can read, in registry form
  - `.env.example` entries for the four variables in 2.5, with the Vercel token's note widened from "CI/deploy only" to include the local readout
- [x] 3.10 Dither's README analytics table gains Impressions, Clicks, Avg position and Indexed columns, in the registry's order. The Day 7 row carries over the hand read (3, 1, 147, yes, then its existing Vercel values). PR #682 merged 2026-12-01, so this no longer collides with it.
- [x] 3.11 `docs/ORGANIC_READOUT.md`, the organic counterpart of `docs/ADS.md`. It covers:
  - the registry
  - the one-time setup
  - the commands
  - what each source can and can't answer, including the dated Vercel outcome from 4.2

  `docs/ADS.md` gets a one-line pointer to it.

## 4. QA

- [x] 4.1 Live check against the hand read: Katy runs `readout image-dithering 2026-11-12 2026-11-30`. Totals must equal 4 / 1 / 115, and the index row must match URL Inspection in the UI (1.3, 1.7). If they don't match, change `dataState` first. *(2026-12-01: totals matched and the index row matched URL Inspection. `dataState` unchanged.)*
- [x] 4.2 The Vercel outcome: record in the doc, with the date, whether the vault token got numbers or 404. If numbers, check them against the dashboard for the same dates (1.11 or 1.12). *(2026-12-01: numbers, equal to the hand read. Logged in `docs/ORGANIC_READOUT.md`.)*
- [x] 4.3 GA4 live check: `readout simple-seed-organizer 2026-11-01 2026-11-30` against the GA4 UI (1.10). *(2026-12-01: 12 sessions and no key events, both in the readout and in the GA4 UI.)*
- [x] 4.4 First real checkpoint: Dither's Day 28 row (2026-12-10), if the readout is ready by then. Otherwise Week 6 (2026-12-24). Paste it into the README with no hand edits, and save the dated copy (1.8, 1.9). *(2026-12-10: Day 28 pasted as printed, after 1.14 and 1.15. 113 impressions, 2 clicks, position 20.2, none in the keyword family.)*
- [x] 4.5 Automated: `pnpm test` covers every unit test above, and lint and typecheck pass in CI.
- [x] 4.6 One draft PR, `claude/organic-readout`, holding the artifacts and code together. Katy reviews; agents never merge. *(PR #684.)*
