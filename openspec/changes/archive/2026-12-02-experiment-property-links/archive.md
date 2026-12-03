# Archive — experiment-property-links

**Archived:** 2026-12-02 · **Created:** 2026-12-01 · **Tasks:** 20/20
**Outcome:** SHIPPED

In edit mode, every experiment page with registered properties shows a Links card, live on labs.beckharrisdesign.com since #690 fixed #688's failed deploy. Visitors see none of it.

**Evidence:**
- `components/PropertyLinksPanel.tsx` and `lib/property-links.ts` (#688), with the deploy fix in #690 (Deploy Hub run for `a4d4e5c1`)
- §1 checked on production 2026-12-02 (Seed Organizer, Peace Love & Compost, Dither, MVDS, Micro Pomodoro), plus both Search Console link kinds opened in Search Console
- promoted spec `openspec/specs/experiment-property-links/spec.md`

**Left open:**
- The card's data moves to Notion in `notion-only-registry` (PR #691). That change's §5 adds a delta to this spec saying where the data comes from.
- The promoted spec differs from the delta in two places. The Peace Love & Compost scenario names the shipped "Hosting & admin" group, not "Admin". The fallback scenario drops "(MVDS today)", because 2.3 set MVDS's `URL`.
