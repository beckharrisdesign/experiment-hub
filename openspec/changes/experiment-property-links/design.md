## Context

The organic readout (`lib/organic/registry.ts`) records each site's Search Console property, GA4 property, Vercel project and key URLs. The Google Ads service (`lib/google-ads/registry.ts`, plus `experiments/<slug>/ads/<run>.json`) records which experiments run campaigns, and each run's `campaignId` once it exists. The Notion row's `URL` property holds the public address, but the dash doesn't read it yet. The experiment page (`app/experiments/[slug]/page.tsx`) already has an edit-mode-only block in the hero, `EtsySyncPanel`, which is the precedent for where this goes.

## Goals / Non-Goals

**Goals:**

- One edit-mode panel per experiment, in the hero, listing every property it has, each opening that property directly.
- Every link resolved from data the hub already keeps, plus one small extras table for what no registry has.
- Nothing rendered, and no URL resolved, unless the edit-mode cookie is present.

**Non-Goals:**

- Public link buttons (`clickable-artifacts`).
- Live numbers or link health checks.
- Editing properties from the dash. Registries stay code, edited by PR.

## User flow / IA

1. Katy turns on edit mode (existing `hub-edit` cookie) and opens an experiment.
2. Under the title and tagline, the **Links** card lists groups in a fixed order: **Site, Search, Analytics, Ads, Hosting & admin**. Empty groups are left out, and with no links at all the card doesn't render.
3. Each row shows the service as its label, with the property's identifier in monospace beneath it, and an **Open ↗** button. The button opens a new tab (`target="_blank"`, `rel="noopener noreferrer"`).
4. A property the site has moved away from keeps its row, marked with a `previous` badge (Dither's old `vercel.app` Search Console property).

## Visual design / Figma

| Item | Value |
| --- | --- |
| Primary file URL | https://www.figma.com/design/1yjMAEnFfSHx52MhQcZjLn (`experiment-property-links`) |
| As-is frame(s) | Page `01 Current state`: `Current · Desktop 1024 · Simple Seed Organizer (edit mode)` (`3:13`). Reconstructed from `app/experiments/[slug]/page.tsx` at the `lg` breakpoint (px-16, 60px title). The narrative band below the hero is unchanged and not drawn. |
| Proposed frame(s) | Page `02 Proposed` (proposal round, approved 2026-12-01): `Proposed · Desktop 1280 · Simple Seed Organizer` (`1:205`), `Proposed · Desktop 1280 · Peace Love & Compost` (`1:266`). Page `02.1 Proposed — breakpoints and a previous property` (this round): `Proposed · Desktop 1024 · Dither & Halftone Generator` (`3:56`, shows the `previous` badge), `Proposed · Mobile 480 · Simple Seed Organizer` (`3:116`). **File convention:** each round is a new numbered page (`02`, `02.1`, …), never frames added to an approved page. |
| Libraries / version | **MVDS Core** (team library, subscribed; `lk-d54f86bc…09687`), code `@beckharrisdesign/mvds@^0.5.0`: `Card` (detached in Figma only, to hold rows), `Button` `variant=outline size=sm`, `Badge` `variant=muted`. Hero colours from `app/globals.css`: background `#194b31`, text `#cff7d3` / `#78ffb7`. Fraunces Bold title, Inter body, Fira Code standing in for the hub's `--font-mono` stack. |
| Code Connect | None to update. The panel composes existing MVDS components. |
| Breakpoints | S · 480px mobile / L · 1024px desktop (BHD Content Types), see `rules/design-guidelines.mdc`. The card is 640px wide at L and full width at S. Rows keep label and button on one line at both sizes, and long identifiers wrap. |
| Status | Proposal round approved 2026-12-01. Round `02.1` awaiting approval with this document. |

## Decisions

**1. One resolver over three sources, plus the Notion URL.** `lib/property-links.ts` exports `resolvePropertyLinks(slug, { notionUrl })`, a pure function that returns ordered groups of `{ label, detail, href, badge? }`. It reads:

| Source | Gives |
| --- | --- |
| `ORGANIC_EXPERIMENTS` | Search Console (current + `previous`), GA4, Vercel Web Analytics, key URLs |
| `EXPERIMENT_ADS` + `experiments/<slug>/ads/*.json` | the Ads account, and one row per run with a `campaignId` |
| `PROPERTY_LINK_EXTRAS` (new, in the same file) | WordPress admin, hosting panel, repo, Vercel project page for sites without Web Analytics, and campaigns from before the Ads convention (`SSO-validation-phase1`, `etsy-listing-kit-test1`) |
| Notion `URL` | Live site. The first key URL stands in when it's empty. |

Pure and synchronous apart from reading the plan JSON at build time, so it's unit-testable with a fake registry. This is how spec scenario "A newly registered property appears with no component change" is checked.

**2. URL formats, one builder per service.** Each one opens the property, not the service's home page:

| Service | URL |
| --- | --- |
| Search Console | `https://search.google.com/search-console?resource_id=` + `encodeURIComponent(site)`. Used 2026-12-01 for both property kinds. |
| GA4 | `https://analytics.google.com/analytics/web/#/p{propertyId}/reports/intelligenthome` |
| Vercel Web Analytics | the registry's `vercel.dashboard` |
| Vercel project | `https://vercel.com/katy-beckharrisdes-projects/{project}` |
| Google Ads account | `https://ads.google.com/aw/campaigns?ocid=917273027`. The `ocid` selects account 671-160-6591 and skips the account picker (seen 2026-12-01). |
| Google Ads campaign | `https://ads.google.com/aw/overview?ocid=917273027&campaignId={id}`, checked by hand in tasks. If it doesn't land on the campaign, the row falls back to the account link. |
| WordPress admin | `{site origin}/wp-admin/` |
| IONOS | `https://my.ionos.com/`. Deliberately not the contract URL, so the contract ID stays out of a public repo. |
| Repo | `https://github.com/beckharrisdesign/{repo}` |

**3. Gate before resolving, not just before rendering.** `page.tsx` calls the resolver only inside `if (editMode)`. That keeps it out of public HTML (spec: visitors never see it) and doesn't rely on a hidden component. The panel is a server component, so no URL reaches a client bundle.

**4. The Notion `URL` joins the Experiment type.** `mapNotionPageToExperiment` reads `properties["URL"]?.url` into an optional `url`. It stays off the public detail page (the `public-content-gate` allowlist is untouched) and is only passed to the resolver.

**5. Placement and composition follow `EtsySyncPanel`.** A `PropertyLinksPanel` in `components/`, rendered in the hero under the tagline with `pt-8`, built from MVDS `Card` / `CardHeader` / `CardTitle` / `CardDescription` / `CardContent`, `Stack` / `Inline` for layout, `Button asChild variant="outline" size="sm"` wrapping an `<a>`, and `Badge variant="muted"` for `previous`. No raw flex or margin classes, per the Etsy panel's MVDS-only rule.

## Risks / Trade-offs

- **The repo is public.** Property IDs, the Ads `ocid` and site URLs are visible on GitHub in the registries, as Search Console and GA4 IDs already are. The gate keeps them off the website, not out of the source. Every link still needs Katy's Google, Vercel or WordPress login. The IONOS contract ID is left out for that reason.
- **Google changes its URL schemes.** Tests check the shape the builders produce, not that Google still honours it. A broken format shows up as a link landing on a home page, which is fixed in one builder.
- **Stale data shows stale links.** Dither's Notion `URL` still names the `vercel.app` address and MVDS's is empty. Both are row edits, proposed separately. The key-URL fallback covers MVDS meanwhile.
- **Campaign IDs for pre-convention campaigns are hand-copied** into the extras table. The new Ads service writes IDs into plan files, so this list doesn't grow.
