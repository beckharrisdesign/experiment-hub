## Context

Three experiments live off the hub, and each is measured a different way, or not at all:

- **Best Day Ever:** a static waitlist page (`experiments/best-day-ever/landing/`), built by `scripts/build.js` and deployed by hand (Git deploys are off). It loads no analytics tag. `script.js` already guards a `gtag("event", "form_submission")` call that never fires.
- **Dither & Halftone Generator:** an Astro app that records downloads with Vercel Web Analytics (`src/lib/analytics.ts`): a `png_downloaded` custom event plus a `/downloaded/<kind>` page view. It is the only site in the repo using Vercel Analytics. A search of Katy's public GitHub repos finds no other.
- **Peace Love & Compost:** WordPress. Site Kit sends page views to property 388472804 through tag GT-NC6V9QF. The `plc-site-fixes` plugin is ours.

The collector (`scripts/instrumentation/collect.ts`) reads the Notion registry, Google Ads and the GA4 properties it names. It learns each experiment's events from `lib/instrumentation/code.ts`, which imports them from the experiment's own code (Seed Organizer joined that way in PR #747).

**Katy, 6 Dec:** "all of my web analytics should be using google." Dither therefore moves to the Labs Google tag, and the collector gets no Vercel reader.

**One thing still reads Dither's Vercel numbers:** the `organic-readout` change. Its Week 6 decision row for Dither is due on 24 December. That row is read with the vault Vercel token, which worked on 1 Dec, from page views of `/` and `/downloaded/<kind>`.

## Goals / Non-Goals

**Goals:**

- Best Day Ever, Dither and Peace Love & Compost reach level 1 on a collector run, from what is wired.
- Their events carry `experiment_slug` and `traffic_type`, like the hub's.
- Every experiment site's web analytics is Google Analytics.

**Non-Goals:**

- Success events, key events, Ads conversions (levels 2 and 3).
- Estate Sale Planner changes. It is already at level 1.
- Any change a visitor can see on the three sites.
- Back-filling labels on events sent before each site's deploy.
- Pointing the organic readout's Dither entry at GA4. That belongs to `organic-readout`, after its Week 6 row.

## User flow / IA

None for visitors. For Katy:

1. **Best Day Ever:** open the page once with `?as=me` and that browser is labelled internal from then on. `?as=visitor` undoes it.
2. **Dither:** her browser is already marked by the hub's admin sign-in (the `bhd_traffic` cookie on `.beckharrisdesign.com`). Dither reads it, with the same `?as=` switch as the hub.
3. **Peace Love & Compost:** browse while signed in to WordPress, and her visits are labelled internal.
4. **Instrumentation page:** the three experiments show level 1 after the next collector run. Dither's dashboard card swaps its Vercel link for Labs Analytics links.

## Visual design / Figma

| Item                | Value |
| ------------------- | ----- |
| Primary file URL    | N/A — no UI. Nothing a visitor sees changes on any of the three sites. |
| As-is frame(s)      | N/A |
| Proposed frame(s)   | N/A |
| Libraries / version | N/A |
| Code Connect        | N/A — no code surface |
| Breakpoints         | N/A |
| Status              | No Figma round. The only rendered change is the instrumentation artifact's Dither card, which is data, not product UI. |

## Decisions

### D1: Each experiment's event list is a data file both its page and the collector read

The collector can't import browser code, PHP, or code that loads a tag. So each site gets a small file with only its slug and event names, which its own code fires from and `code.ts` imports:

| Experiment | File | Slug | Events |
| --- | --- | --- | --- |
| Best Day Ever | `experiments/best-day-ever/landing/analytics-events.json` | `best-day-ever` | `bde_waitlist_form_started`, `bde_waitlist_joined`, `bde_waitlist_error` |
| Dither | `experiments/image-dithering/prototype/src/lib/analytics-events.ts` | `image-dithering` | `png_downloaded` (params `mode`, `export_for`) |
| Peace Love & Compost | `sites/peaceloveandcompost/plc-site-fixes/analytics-events.json` | `peace-love-and-compost` | `plc_simple_seed_click` (param `link_area`: `tools_menu`, `closing_cta` or `other`) |

JSON for the two that aren't TypeScript: the hub's `tsconfig` has `resolveJsonModule`, PHP reads it with `json_decode`, and `build.js` copies it into the Best Day Ever page. A test for each asserts every event name its code fires is in its file, as PR #747 does for Seed Organizer. Best Day Ever's never-fired `form_submission` call is replaced.

### D2: Dither moves to the Labs Google tag, and Vercel Analytics leaves after 24 December

- Dither loads the Google tag on its production host only, `dither.beckharrisdesign.com`. It uses `G-120M120GDY` in production and the Labs (dev) property `G-4P9SE74BPG` on previews and localhost.
- `trackDownload` sends `png_downloaded` with `mode`, `export_for`, `experiment_slug: image-dithering` and `traffic_type`. It still sends no file name, image data or free text, so the FAQ's "your image never leaves your device" stays true.
- `traffic_type` follows the hub's order (`lib/analytics/traffic.ts`): dev off production, then `?as=`, then the `bhd_traffic` cookie, which Dither can read because it shares `.beckharrisdesign.com`, then `visitor`. A small copy lives in Dither, since it is a separate app.
- **Two steps, two dates.**
  - Now: Google is added and Vercel stays, so the organic readout's Week 6 row (24 Dec) still has its Vercel numbers. The two counts can be compared in that time.
  - After the Week 6 row is read: `@vercel/analytics` and the `/downloaded/<kind>` page views come out. This is a dated task, not a follow-up.

Rejected:

- **Removing Vercel now:** it breaks the organic readout's Week 6 row, mid-test.
- **The collector reading Vercel:** it leaves a second analytics tool in place, against Katy's rule.
- **Cookieless Google through a hub relay:** it only made sense while Dither had to stay cookie-free. The hub's own sites already set Google's cookies.

### D3: Best Day Ever loads the Labs tag and labels itself

- `build.js` writes the Google tag into `dist/index.html`. It uses `G-120M120GDY` when `VERCEL_ENV` is `production` and `G-4P9SE74BPG` otherwise, mirroring the hub's rule (traffic-classification, "Dev traffic never reaches the production property").
- A small plain-JS `trafficType()` follows the hub's order. It keeps the `?as=` choice in `localStorage`, because the hub cookie can't reach a `vercel.app` host.
- Every event, the page view included, carries `experiment_slug` and `traffic_type` through `gtag('config', …)` parameters. `debug_mode` goes on each event: GA4 ignores it in `set`.

### D4: Peace Love & Compost labels through Site Kit's own config, from the plugin

- `plc-site-fixes` hooks Site Kit's `googlesitekit_gtag_opt` filter and adds `experiment_slug` and `traffic_type` to the tag config. `traffic_type` is `internal` when `is_user_logged_in()`, otherwise `visitor`. There is no PLC preview site, so it never sends `dev`.
- A footer script fires `plc_simple_seed_click` on clicks to simpleseedorganizer.app, with `link_area` from where the link sits.
- Signed-in pages skip the page cache, so a cached page is always a visitor's.

Two settings, both Katy's:

- Register `experiment_slug` and `traffic_type` as event-scoped custom dimensions on property 388472804.
- Turn off Site Kit's "exclude logged-in users" setting if it's on. Otherwise her visits are dropped, not labelled, which the spec forbids.

### D5: The collector learns three more experiments and nothing else changes

`code.ts` gains three entries from D1's files, each with `gatedConversions: []`. The Labs property and 388472804 are already read, and the level rules in `model.ts` stay as they are. The collector is run from Katy's terminal as today.

## Risks / Trade-offs

- **Dither counts twice, in two tools, until 24 Dec** → intended. Google's count should match Vercel's `/downloaded/` page views from the Google deploy onward; a gap means one of them is wrong.
- **Dither now sets Google's cookies** → the same as the hub and Seed Organizer. No page on Dither says otherwise; only the image claim is made, and it holds.
- **The `googlesitekit_gtag_opt` filter belongs to Site Kit** → check it exists in the installed version before building. If it doesn't, the fallback is a `gtag('set', …)` in `wp_head` after Site Kit's tag.
- **`localStorage` on Best Day Ever is per browser** → Katy marks each browser once. Same trade as the hub cookie.
- **Labels start on deploy day** → older Peace Love & Compost events stay unlabelled, as the hub's did.
- **Three deploys, two of them manual** (Best Day Ever, Dither, plus the WordPress plugin upload) → tasks list each with its check.
