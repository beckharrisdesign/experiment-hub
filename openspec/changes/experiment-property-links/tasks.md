# Tasks — experiment-property-links

The panel shows only in edit mode, which needs the `hub-edit` cookie. Locally that's the "admin preview" launch config (`ADMIN_SECRET` unset). Nothing here writes to Search Console, GA4, Google Ads, Vercel or WordPress: every link only opens a page.

## 1. User outcomes (from spec scenarios)

- [ ] 1.1 **Seed Organizer shows its five links.** In edit mode, Seed Organizer's page lists:
  - Live site
  - Search Console
  - Google Analytics
  - Google Ads
  - Vercel

  Each shows its property's name or ID alongside it.
- [ ] 1.2 **Peace Love & Compost shows its admin links.** Its Hosting & admin group lists WordPress admin and IONOS, and there's no Ads group.
- [ ] 1.3 **Search Console link opens the property, not the picker.** Following the Search Console link lands on that property's overview. Check both a URL-prefix property (Peace Love & Compost) and a domain property (Seed Organizer).
- [ ] 1.4 **Dither shows its current and previous Search Console property.** Both are listed, and the old `vercel.app` one carries a `previous` badge.
- [ ] 1.5 **A newly registered property appears with no component change.** A test registry that gives an experiment a Search Console and a GA4 property resolves both links, with no component edited.
- [ ] 1.6 **Live site falls back to the first key URL.** With the Notion `URL` empty (MVDS today), the Live site link uses the experiment's first key URL.
- [ ] 1.7 **A visitor sees no Links panel or admin URL.** Without the edit-mode cookie, a public experiment's page shows no panel, and its HTML contains no Search Console, GA4, Google Ads, Vercel dashboard or `wp-admin` URL.
- [ ] 1.8 **An experiment with no properties shows no panel.** In edit mode, an experiment with nothing registered and no Notion `URL` shows no Links heading.

## 2. Data

- [ ] 2.1 Read Google Ads campaign IDs for `SSO-validation-phase1` and `etsy-listing-kit-test1` (the latter is 24091208777 per `docs/AD_CAMPAIGN_GOOGLE.md`). Use the Ads service's list command from Katy's terminal, or the Ads UI. Record both in the extras table.
- [ ] 2.2 Open one campaign by hand at `https://ads.google.com/aw/overview?ocid=917273027&campaignId=<id>` and record whether it lands on that campaign (design Decision 2). If it doesn't, campaign rows use the account link.
- [ ] 2.3 Propose the two Notion row edits, and make them only on Katy's OK:
  - Dither's `URL` → `https://dither.beckharrisdesign.com/`
  - MVDS's `URL` → `https://mvds-roan.vercel.app/`

  Neither blocks the build. 1.6 covers the empty case.

## 3. Implementation (tests first, no live calls in CI)

- [ ] 3.1 `types/index.ts` and `lib/notion-experiments.ts`: an optional `url` on `Experiment`, read from the `URL` property. Unit test that it maps, and that `PUBLIC_FIELD_ALLOWLIST` is unchanged.
- [ ] 3.2 `lib/property-links.ts`: URL builders, one per service in design Decision 2, each unit-tested for its exact output. Search Console gets both property kinds, with encoding (1.3).
- [ ] 3.3 In the same file:
  - `PROPERTY_LINK_EXTRAS`: WordPress admin and IONOS for Peace Love & Compost, the repo for MVDS, the Vercel project page for Seed Organizer, and the pre-convention campaigns from 2.1.
  - `resolvePropertyLinks(slug, { notionUrl, registries? })`: groups in a fixed order, empty groups dropped, `previous` badge, live-site fallback, and Ads runs from `experiments/<slug>/ads/*.json` with a `campaignId`.

  Unit tests for 1.1, 1.2, 1.4, 1.5, 1.6 and 1.8 against injected registries.
- [ ] 3.4 `components/PropertyLinksPanel.tsx` (server component), per design User flow 3–5 and Decision 5:
  - MVDS `Card`, plus `Grid` / `GridItem` collapsing to `Stack` at S
  - each service name as an `<a target="_blank" rel="noopener noreferrer">` with a muted `↗`
  - `Badge variant="muted"` for `previous`
  - no raw flex, grid or margin classes

  Render test for the groups, the link attributes and the badge.
- [ ] 3.5 `app/experiments/[slug]/page.tsx`: inside `if (editMode)` only, resolve the links and render the panel under the tagline (after `EtsySyncPanel`'s slot). Page tests for 1.7 (no panel and no admin URL in a visitor's HTML) and 1.8 (no panel when nothing resolves).

## 4. QA

- [ ] 4.1 Manual walkthrough in the "admin preview" dev server, in edit mode:
  - Seed Organizer, Dither, Peace Love & Compost and MVDS each show the groups in 1.1–1.4 and 1.6.
  - Every link opens the right property in Katy's signed-in Chrome.
  - Screenshots at 1024 and 480 for the PR, matching Figma `02.2`.
- [ ] 4.2 Signed out of edit mode, view the source of `/experiments/simple-seed-organizer`, and confirm it has no `search-console`, `analytics.google`, `ads.google`, `vercel.com` or `wp-admin` string (1.7).
- [ ] 4.3 Automated: `pnpm test` covers 3.1–3.5, and lint and typecheck pass in CI.
- [ ] 4.4 PR #688 holds the artifacts and code together. Katy reviews, and agents don't merge.
