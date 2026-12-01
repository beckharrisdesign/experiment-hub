# experiment-property-links

## Human anchor

> "can we put a link to the various properties we're setting up in the labs dash? search console, google analytics, google ads where applicable, etc. the public url, any admin links (thinking wp here)"
>
> — Katy, 2026-12-01

## Outcomes

- **Who:** Katy, in edit mode on the labs dash, working on one experiment at a time.
- **Job:** Get from an experiment's page to any place it lives or is measured in one click: the live site, Search Console, GA4, Google Ads, Vercel, and the site's own admin. Without hunting through bookmarks, account pickers or property drop-downs.
- **Done when:**
  1. In edit mode, an experiment's detail page shows a **Links** panel listing every property registered for it. Each item is labelled by service and opens that property directly, not the service's home page.
  2. The four sites registered on 2026-12-01 show their full set:
     - Seed Organizer: site, Search Console, GA4, Google Ads, Vercel
     - Dither: site, Search Console (new domain and the old `vercel.app` one), Vercel analytics
     - Peace Love & Compost: site, Search Console, GA4, WordPress admin, IONOS hosting
     - MVDS: site, Search Console, Vercel analytics, GitHub repo
  3. An experiment with Google Ads spend shows its campaign link (Seed Organizer and Etsy Listing Kit today).
  4. Links come from data: the organic readout's registry, plus a small table for what the readout doesn't use (admin, hosting, Ads). No URL is hardcoded in a component, and registering a site for the readout adds its links with no extra step.
  5. A visitor who isn't in edit mode sees none of it, on public and private rows alike. Private property IDs and admin URLs stay out of public HTML.
- **Not doing:**
  - **Public "visit site" / "view demo" buttons.** Those belong to `clickable-artifacts`, which already owns public link buttons.
  - Live numbers in the panel. The readout command stays the way to read them.
  - Checking that a link still works.
  - Links for experiments with no registered properties. The panel stays out of their way.

## Why

Four sites got Search Console properties, analytics and sitemaps on 2026-12-01, and getting back to any of them is slow. Search Console's property picker lists five near-identical entries. GA4 needs the right account and property. Google Ads hides campaigns behind an account switch, and WordPress admin is a URL to remember. The registry that lets the readout read these properties already knows most of the addresses, so the dash can hand them back.

## What changes

- An edit-mode-only **Links** panel on `app/experiments/[slug]`, beside the existing admin-only Etsy sync panel's pattern.
- A small resolver that turns an experiment's registry entry into labelled links:
  - Search Console property → its overview URL
  - GA4 property → its home report
  - Vercel project → its dashboard
- A short table of the extras the readout doesn't use: WordPress admin, hosting panel, Google Ads campaigns, repo.
- The public URL comes from the Notion row's `URL` property, which the dash already reads.

## Capabilities

### New Capabilities

- `experiment-property-links`: In edit mode, an experiment's detail page links to every property registered for it, sourced from data and never rendered for visitors.

### Modified Capabilities

(none — the public allowlist in `public-content-gate` is untouched, because nothing here renders publicly)

## Impact

- `app/experiments/[slug]/page.tsx` (one admin-only block), a new component, `lib/organic/registry.ts` (read, plus a few optional fields), a new links table
- Tests: link resolution per service, the edit-mode gate, and no admin URLs in public HTML
- Notion: Dither's `URL` property still says `dither-halftone-generator.vercel.app` and needs `dither.beckharrisdesign.com`. MVDS's is empty. Both are row edits for Katy to OK, not code.

## Optional links

- Organic readout: `openspec/changes/organic-readout/`, `docs/ORGANIC_READOUT.md`
- Public link buttons: `openspec/changes/clickable-artifacts/`
- Figma: [`experiment-property-links`](https://www.figma.com/design/1yjMAEnFfSHx52MhQcZjLn), page `02 Proposed` (rough round, built on MVDS Core `Card` + `Button`):
  - `Proposed · Desktop 1280 · Simple Seed Organizer`, node `1:205`
  - `Proposed · Desktop 1280 · Peace Love & Compost`, node `1:266`
