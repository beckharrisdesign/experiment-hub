## Context

The hub loads one Google tag in `app/layout.tsx`. That tag configures GA4 (`G-120M120GDY`, property 506820302) and Google Ads (`AW-10904266222`) on every deploy, previews and localhost included.

Who sent an event is decided in one place, `isOptedOut()` in `lib/analytics/ga.ts`. It reads a localStorage flag and only gates `trackEvent`. Page views and Analytics' automatic events (scrolls, clicks) bypass it.

Which experiment an event belongs to is decided by `EXPERIMENT_SURFACES`, a hardcoded list with two routes on it.

Each experiment that sends funnel events has its own file (`lib/etsy-listing-kit/analytics.ts`, `lib/landing-zone/analytics.ts`, `lib/estate-sale-planner/analytics.ts`). Two of them call `gtag('event', 'conversion', …)` directly.

Simple Seed Organizer is a separate Next app (`experiments/simple-seed-organizer/prototype/app`) with its own tag and its own copy of the opt-out.

The Notion registry (`lib/registry`) already carries per-experiment Assets rows with a `Hub use` value, cached for 60 s on the server. The ad plan command already refuses an experiment with no `Ads conversion action` row.

## Goals / Non-Goals

**Goals:**

- One classification per visit (`visitor` / `internal` / `dev`), decided once and attached to every event, automatic ones included.
- Katy is recognised from her admin sign-in, with no flag to set.
- The measurement ID is chosen by deploy, so previews can't reach production.
- One gate for every Ads conversion.
- The routes that set an experiment's slug come from Notion.
- The experiment's level is worked out, not typed in.

**Non-Goals:**

- Consent mode, cookie banners, server-side tagging.
- Moving Dither or MVDS off Vercel Analytics.
- Experiments in other repos. They follow the contract when next touched.
- Changing `site-analytics-readout` before the `organic-readout` change archives.
- Any new hub page. The instrumentation page stays a claude.ai artifact.

## User flow / IA

```
Katy signs in at /admin ──► login route sets  bhd_traffic=internal
                            (Domain=.beckharrisdesign.com, 400 days, not HttpOnly)

Any page load ──► AnalyticsTracker (client)
                    1. property  = production deploy ? G-120M120GDY : Labs (dev) ID  (none if unset)
                    2. class     = not production ? dev
                                 : ?as=visitor / ?as=me (remembered for the tab) ? that
                                 : bhd_traffic cookie ? internal
                                 : visitor
                    3. gtag('set', { traffic_type }); debug_mode: true rides on each event when class !== 'visitor' (Analytics ignores it in `set`)
                    4. gtag('config', property) · gtag('config', AW-…)
                    5. page_view with experiment_slug from the surface map (fetched once per tab)

Experiment code ──► track(event, props)  — the experiment's typed event list, slug attached
                ──► sendAdsConversion(label) — no-op unless class === 'visitor'

Readouts ──► Data API filtered to traffic_type = visitor; "connectivity" view = internal only
```

## Visual design / Figma

| Item                | Value |
| ------------------- | ----- |
| Primary file URL    | None. The only visible change is one line of text in the `/admin` header. |
| As-is frame(s)      | Exempt. A small text change, per your rule that micro-copy and behaviour changes get no iteration page. The mismatch will be noted on the PR. |
| Proposed frame(s)   | Exempt. "This browser is marked as yours", in `text-text-secondary`, beside "Admin". |
| Libraries / version | Existing hub tokens only (`text-text-secondary`, `text-sm`). |
| Code Connect        | N/A: no component changes. |
| Breakpoints         | N/A: the admin header already wraps at S·480. |
| Status              | Exempt. If you want a pair anyway, it goes in a design file titled `instrument-from-day-one`, page `02 Proposed`. |

The instrumentation page's "internal only" switch is a filter on the claude.ai artifact, not a hub surface, so it doesn't go through the hub's Figma gate.

## Decisions

**D1. The mark is a separate, readable cookie, not the admin cookie.**
- **What:** `bhd_traffic=internal`, set by `app/api/admin/login/route.ts` on success: `Domain=.beckharrisdesign.com; Max-Age=34560000` (400 days, Chrome's cap); `SameSite=Lax; Secure`; not HttpOnly, so client code can read it.
- **Why:** The admin cookie holds the secret and lasts 8 hours, so it can't be shared across subdomains or read by scripts. A server-set cookie also avoids Safari's 7-day cap on cookies written by scripts.
- **Lifetime:** Logging out does not clear it, because it marks the browser, not the session.
- **Security:** Anyone could set the cookie themselves. The only effect is that their own visits stop counting, so the cookie carries no secret.

**D2. Classification lives in the client tracker, before any `config` call.**
- **What:** `lib/analytics/traffic.ts` exports a pure `classifyTraffic({ isProduction, search, cookie, sessionValue })` for unit tests. `AnalyticsTracker` calls it, then `gtag('set', …)`, then `gtag('config', …)`.
- **Why:** The `config` calls move out of the inline script in `app/layout.tsx`. Because `set` runs first, the automatic events inherit `traffic_type` too. That closes the half-working opt-out.

**D3. Classification precedence: dev, then the URL switch, then the cookie, then visitor.**
- **Dev first:** a preview is never "internal production" traffic.
- **The URL switch:** `?as=visitor` or `?as=me`. It is stored in sessionStorage, so it lasts for the tab.

**D4. The property is chosen by deploy, not hostname.**
- **What:** `NEXT_PUBLIC_VERCEL_ENV === 'production'` selects `G-120M120GDY`. Anything else selects `NEXT_PUBLIC_GA_DEV_MEASUREMENT_ID`. If that is unset, no Analytics tag loads at all.
- **Where the value comes from:** Vercel exposes only `VERCEL_ENV` on the server, and the hub builds in GitHub Actions. So the deploy workflow's Build step sets `NEXT_PUBLIC_VERCEL_ENV` to its own target (`production` on main, `preview` otherwise), and the value is baked into the bundle. Unset (localhost) counts as dev.
- **Server events:** the Measurement Protocol helpers choose their property the same way, from the runtime `VERCEL_ENV`, so a preview's server-side purchase never reaches production either (task 3.17).
- **Why:** Hostname lists drift. Choosing by deploy also covers the production deploy's own `*.vercel.app` alias correctly. The spec's production scenario was reworded to match (approved wording said "host").

**D5. `traffic_type` is the parameter, and GA's internal filter stays in testing.**
- **Built-in filter:** GA4's internal-traffic filter matches `traffic_type = internal` out of the box. Left in its testing state, it labels events without dropping them.
- **Custom dimensions:** `traffic_type` and `experiment_slug` are registered as event-scoped custom dimensions, so the Data API can filter on them.
- **Fallback:** if Analytics refuses to register `traffic_type` (it is a reserved name), the tracker also sends `traffic_class` with the same value, and readouts filter on that instead.

**D6. Internal and dev events carry `debug_mode`.** They appear in DebugView live, which is the connectivity check. Readouts never need DebugView. They filter on D5's dimension.

**D7. One gate for Ads conversions, and no conversions imported from GA4.**
- **The gate:** `sendAdsConversion(sendTo, params)` in `lib/analytics/ga.ts` is the only place `'conversion'` is sent. It returns without sending unless the class is `visitor`. ELK and Dropzone move onto it.
- **Why no imports:** Ads would import Katy's labelled GA4 events too, because the testing filter doesn't drop them. Two actions are imported from GA4 today:
  - ELK "checkout started" (from `FormSubmit`). It is replaced by a direct webpage action sent through the gate, then the imported one is switched off.
  - SwiftSketchAI `form_start`. It is switched off.

**D8. The surface map comes from Notion, through one cached route.**
- **New `Hub use` values:**
  - `Hub route`: the path in Identifier, linked to the experiment.
  - `Success event`: the GA4 event name in Identifier.
- **The route:** `GET /api/analytics/surfaces` returns `[{ prefix, slug, name }]` from `loadRegistry()`, with `s-maxage=300, stale-while-revalidate=86400`.
- **The client:** the tracker fetches it once per tab and caches it in sessionStorage. It waits up to 1.5 s for the map before sending the first page view.
- **If Notion fails:** the route answers with its last good copy. With nothing at all, page views go out without `experiment_slug`, and are counted by the instrumentation page as "unmapped".
- **Detail pages:** `/experiments/<slug>` pages get `experiment_slug` from their path with `surface_type: hub`, so experiments without a route of their own still show up.
- **Why not the root layout:** reading Notion there would make every page dynamic and tie page loads to Notion.

**D9. The experiment contract is one typed file.**
- **What:** `lib/<slug>/analytics.ts` exports `SLUG` and `EVENTS` (a readonly tuple), and calls `createExperimentTracker(SLUG, EVENTS)`, which returns `track(event, props)`.
- **The tracker:** it attaches `experiment_slug` and allow-lists properties, the pattern Dropzone already uses. ELK, Dropzone and Estate Sale Planner migrate. The hub's generic `trackEvent` stays for hub navigation only.

**D10. Levels are computed by the instrumentation collector, now in the repo.**
- **What:** the scratchpad collector moves to `scripts/instrumentation/`. It runs from Katy's terminal under `op run`.
- **The levels:**

| Level | Needs |
| --- | --- |
| 0 | A `Hub route` row, or an own-domain app sending `experiment_slug` |
| 1 | An `EVENTS` export, with at least one of its events seen in 60 days |
| 2 | Level 1, plus a `Success event` row naming an event in `EVENTS` that Analytics lists as a key event |
| 3 | Level 2, plus an enabled `Ads conversion action` row whose action is sent through the gate |

- **Key events:** checking them needs the GA4 Admin API, which a task turns on for Cloud project 228581324607. Until then, level 2 falls back to "the event recorded key events in 60 days" and says so.

**D11. Seed Organizer marks Katy by account and sends to its own property only.**
- **What:** on sign-in, if the Supabase user id is in `NEXT_PUBLIC_INTERNAL_USER_IDS`, it sets `bhd_traffic=internal` on its own domain.
- **Why:** user ids rather than emails, so no email ships in the client bundle.
- **The double count:** its layout stops sending to the hub property, which ends the double counting. The same `classifyTraffic` code is copied in. A shared package waits until a second app needs it.

**D12. The ad plan guard reads the registry.** `lib/google-ads/registry.ts` gains `successEventFor(slug)`. The plan command refuses with "<slug> needs a success event before it can run ads". This happens beside the existing "no conversion action" refusal, before any write.

**D13. Account reshaping is a checklist, not code.** Tasks list each Analytics and Ads step for Katy to do in the UI, in this order:
1. Create the BHD Labs account.
2. Move 506820302 into it and rename it Labs.
3. Create Labs (dev).
4. Move Simple Seed Organizer into it.
5. Create the portfolio property under Beck Harris Design and point the portfolio's tag at it.
6. Delete SwiftSketchAI and Two places at once.

Moves keep history, and the measurement ID doesn't change, so no code waits on them except the portfolio's new ID.

## Risks / Trade-offs

- **Reserved parameter.** If GA4 won't register `traffic_type`, D5's `traffic_class` fallback adds one parameter to every event. That is cheap, and decided at task time by trying.
- **Debug-mode events in standard reports.** If Google keeps them out of standard reports, Katy's traffic disappears from the GA UI's reports, while still being in DebugView and the Data API's realtime. The readouts exclude it anyway, so the cost is only that the GA UI can't show "internal vs visitor" side by side. Acceptable. Checked in the first week.
- **First page view waits on the map.** It waits up to 1.5 s, once per tab. The map is cached at the edge, so in practice it is tens of milliseconds.
- **Mixed window.** Events before the deploy have no `traffic_type`. Readouts treat a missing label as "before labelling" and start clean comparisons on the deploy date.
- **ELK's checkout-started action changes source.** The new direct action starts at zero. Its history stays on the old action, which is switched off, not deleted.
- **A cleared cookie makes Katy count as a stranger** until she next signs in to `/admin`. The admin header line makes that visible: if it is missing, the browser isn't marked.
