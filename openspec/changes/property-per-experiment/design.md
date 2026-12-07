## Context

Today every hub experiment, plus Best Day Ever and Dither, sends to one property: Labs (`G-120M120GDY`, 506820302). Events are told apart by `experiment_slug`.

- **Hub tag.** `app/layout.tsx` loads gtag.js once. `components/AnalyticsTracker.tsx` configures one GA4 ID, plus Ads in production. Every `trackEvent` goes out with no `send_to`, so it reaches every ID that has been configured. That is harmless with one ID. With two it is exactly the bleed the proposal warns about.
- **Surface map.** It is built from Notion `Hub route` rows (`lib/analytics/surfaces.ts`). It tells the tracker which experiment owns a path. It knows nothing about properties.
- **Registry.** Notion's `GA4 property` Hub use already exists. It means something specific: the experiment sends *only* there (Simple Seed Organizer, Peace Love & Compost). The collector acts on that (`ownedProperties`, `attributeRow`, `keyEventProperties` in `lib/instrumentation/model.ts`):
  - it counts an owner's events only from its own property;
  - it refuses that experiment's rows on Labs;
  - it checks its key events there.
- **Off-hub sites.** Best Day Ever (`landing/scripts/build.js`) and Dither (`prototype/src/lib/analytics.ts`) each hard-code `G-120M120GDY` for production.
- **Links.** `lib/property-links.ts` builds `ga4Url(propertyId)` for the hub's Links card. The instrumentation dashboard (artifact 48a57f97) still has its Analytics links written by hand.
- **Google sign-in.** The scripts' Google token has `analytics.readonly` only.

**Correction to the proposal.** It says the collector "picks up the new properties with no extra wiring". It would, and that is the problem. If the new properties are recorded as `GA4 property` rows, the collector treats each experiment as owning a property that starts empty. Estate Sale Planner's counts would drop to zero. Etsy Listing Kit's key-event check would move off Labs and fail, and it would lose a level. D1 avoids that.

## Goals / Non-Goals

**Goals:**

- One command creates an experiment's property, configured the same way every time, and records it in Notion (spec: *One command gives an experiment its own Analytics property*).
- Production events reach Labs and the property of the experiment they belong to. They reach no other experiment's property (spec: *An experiment's production traffic reaches its own property and Labs*).
- The dashboard's Analytics link comes from collector output (spec: *Each card's Analytics link opens that experiment's own property*).

**Non-Goals:**

- The proposal's Not doing list. In particular, the new properties are not a source of counts or levels.
- Moving SSO or PLC onto a second property.
- Changing how `experiment_slug` is decided.

## User flow / IA

1. **Provision.** From the main checkout, Katy runs one command:
   ```
   op run --env-file=.env.local -- pnpm tsx scripts/instrumentation/provision-property.ts estate-sale-planner
   ```
   It prints the property ID, the measurement ID, the Notion row it wrote and the property's Analytics URL.
2. **Hub experiments pick it up with no deploy.** The surface map reads the new row at its next refresh. The tracker starts sending to the new property on that experiment's routes.
3. **Best Day Ever and Dither need a one-time change.** The script prints the line to add to each site, and a manual production deploy follows (`DEPLOY.md` for each site).
4. **The dashboard follows.** The next collector run writes `analytics_url` for the experiment. Its card on the dashboard shows the link.

## Visual design / Figma

| Item                | Value |
| ------------------- | ----- |
| Primary file URL    | N/A. The micro-interaction exemption applies (approved with the proposal). |
| As-is frame(s)      | N/A. The dashboard cards keep their shape. Only where the existing Analytics link points changes. |
| Proposed frame(s)   | N/A, for the same reason. The hub's Links card gains no new kind of link: a mirror property renders as an Analytics link, like the ones it already shows. |
| Libraries / version | N/A |
| Code Connect        | N/A. No component changes. |
| Breakpoints         | N/A. No layout change. |
| Status              | Exempt. The PR will note the mismatch with the Figma gate, per the micro-interaction rule. A FigJam board of the send flow (D2) can follow if Katy wants one. |

## Decisions

### D1. A new Hub use, `GA4 mirror property`, separate from `GA4 property`

- **Notion.** Add `GA4 mirror property` to the Assets Hub use select. It reads two fields:
  - `identifier`: the numeric property ID;
  - `text`: the `G-` measurement ID.
- **Validation.** `lib/registry/model.ts` validates both fields. It refuses a second live mirror row for the same experiment.
- **What the collector does with it.** It reads a mirror only for the link. Counts, levels and key-event checks stay on Labs, because Labs has the whole history and the mirror starts empty. `ownedProperties`, `attributeRow` and `keyEventProperties` don't change.
- **Why not reuse `GA4 property`.** That row already means "count from here only". Reusing it would change a running experiment's level the day its mirror is created.
- **Why not a flag on the existing row.** A second select value is what the registry's per-use field rules already handle (`READS`), and a filtered Notion view shows mirrors at a glance.
- **Schema change needs Katy's OK.** Adding the select option changes the Notion schema. Apply asks Katy before making it.

### D2. Hub events name their destinations with `send_to`

The surface map's `Surface` gains `measurement_id?`, taken from the experiment's mirror row. `resolveSurface` returns it.

`ga.ts` stops relying on "every configured ID". Each `send` sets an explicit `send_to`, built in this order:

1. Labs (or Labs (dev) outside production), always.
2. Ads (`AW-10904266222`) in production, as today. Without it, an explicit `send_to` would silently take page views away from Ads remarketing.
3. In production only, the mirror of the experiment the event belongs to:
   - the event's `experiment_slug` if it has one (looked up in the surface map by slug);
   - otherwise the mirror for the current path.

The tracker configures a mirror ID lazily, with `send_page_view: false`, the first time an event needs it. It is configured once per tab, never removed, and never used for any event that doesn't name it.

**Why this design.** gtag can't unconfigure an ID. In a single-page app, once Estate Sale Planner's ID is configured it stays for the rest of the tab. Explicit `send_to` is the only way an event on Etsy Listing Kit's route stays out of Estate Sale Planner's property.

**What is not scoped.** gtag's own automatic hits to a configured ID (`user_engagement`, `session_start`, `first_visit`) can't be routed. D3 keeps them small, and the risk section covers what is left.

### D3. Every mirror is created the same way, and enhanced measurement is off

`provision-property.ts`:

1. **Look up the experiment.** It reads the experiment from the Notion registry. It refuses if the slug is unknown, or if a live mirror row already exists.
2. **Check Google.** It lists the account's properties. It refuses if one already has the experiment's display name. This catches a run that created the property but failed before writing Notion.
3. **Create the property.** Admin API `properties.create` under `accounts/418711947`. The name is the experiment's Notion name. Time zone and currency are copied from Labs (`properties.get`), so the experiment's day lines up with Labs.
4. **Keep data longer.** `dataRetentionSettings` is set to 14 months. Google's default is 2 months, which would cut off any readout longer than that.
5. **Add a web stream.** Its URL is the experiment's site:
   - labs.beckharrisdesign.com for hub experiments;
   - the experiment's own domain for Best Day Ever and Dither.
6. **Turn enhanced measurement off.** This uses the v1alpha `enhancedMeasurementSettings` call. Scrolls, outbound clicks and site search would otherwise fire to every configured ID on every route (see D2). Labs keeps enhanced measurement on, so nothing is lost overall.
7. **Add the dimensions.** `experiment_slug` and `traffic_type` become event-scoped custom dimensions.
8. **Record it in Notion.** It writes the `GA4 mirror property` Assets row, linked to the experiment.
9. **Print a summary:** both IDs, the Analytics URL, and the line for an off-hub site's tag.

It writes nothing until every check passes. Each Google call is logged before it runs, so if a run fails partway, the log shows exactly what exists.

### D4. Off-hub sites write both IDs into their production tag

`build.js` (Best Day Ever) and Dither's `analytics.ts` gain a second production constant, `GA_MIRROR_ID`. In production they `config` both IDs. Each is one experiment per site, so there is nothing to scope: plain `config` of both IDs is correct, and their events need no `send_to`.

Previews keep sending to Labs (dev) only, through each site's existing `VERCEL_ENV` check.

**Why constants.** These are static sites. Reading Notion at build time would add a secret to each build, for a value that changes once in the life of the experiment.

### D5. The collector writes the link and the dashboard renders it

`experimentRows` gains `analytics_url`, chosen in this order:

1. the experiment's live mirror (`ga4Url(mirrorId)`);
2. otherwise its own `GA4 property` (SSO, PLC);
3. otherwise empty.

The dashboard's cards render their Analytics link from `analytics_url` and stop using hand-written URLs. A card with an empty value shows no Analytics link. The Shared card keeps its Labs link.

The hub's Links card (`lib/property-links.ts`) shows mirrors the same way, as an Analytics link labelled for the experiment.

### D6. Sign-in gains `analytics.edit` once

`scripts/google-readout-auth.ts` adds `analytics.edit` alongside `analytics.readonly`. Katy re-runs it once from her terminal, and the new refresh token replaces the vaulted one. The collector keeps working on the same token, because it only needs the read scope.

### D7. Order of rollout

1. Merge the code. With no mirror rows yet, nothing changes: every `send_to` is Labs plus Ads, the same targets as today.
2. Re-authorize with the new scope.
3. Provision the five properties.
4. Deploy Best Day Ever and Dither.
5. Run the collector and check the five cards.

Hub experiments start dual-sending at step 3, with no hub deploy.

## Risks / Trade-offs

- **Automatic hits bleed in a small way.** After a visitor has been on Estate Sale Planner, gtag's automatic `user_engagement` and session hits also go to Estate Sale Planner's property while they browse other routes in the same tab. These hits carry no page view and no named event, so the property's page and event reports stay clean. Engagement time and session counts can run slightly high for a visitor who moves between experiments.
  - **Spec wording.** The spec scenario says "none of them" (its page view and events) rather than "nothing", for this reason. **Mitigation:** the tracker test asserts `send_to` on page views and named events. The design names the automatic hits as the known residue.
- **New properties start empty.** For the first weeks the per-experiment property shows less than Labs. The dashboard's numbers still come from Labs, so levels don't move. The property shows what has happened since the day it was created.
- **Changing an ID is a code change on off-hub sites.** If a Best Day Ever or Dither property is ever recreated, its constant and a deploy follow. The provisioning script refuses duplicates, so this only happens if someone deletes a property in Google by hand.
- **`send_to` touches every hub event.** A bug in it could drop hub events from Labs. **Mitigation:** the unit test covers the empty map, a route with no mirror, a route with a mirror, a slug-tagged event off its route, and the move between two routes. Rollout step 1 ships before any mirror exists, so a regression would show in Labs DebugView before anything else changes.
- **More properties to keep in step.** The Admin API calls live in one script. If a dimension is added later, it goes in that script for new mirrors, and existing ones get it by hand or in that later change.
