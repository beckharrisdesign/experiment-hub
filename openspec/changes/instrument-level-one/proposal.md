## Human anchor

> "lets get estate sale, best day ever, dither, and PLC at least to a level 1 for instrumentation. lets write a proposal to cover all of us"

Katy, 2026-12-06, after the second instrumentation survey.

## Outcomes

- **Who:** Katy, reading the instrumentation page to decide what each experiment has taught her.
- **Job:** trust that Best Day Ever, Dither & Halftone Generator and Peace Love & Compost are measured the same way as the hub experiments, so their numbers can sit next to Etsy Listing Kit's and Landing Zone's.
- **Done when:**
  1. A collector run shows Best Day Ever, Dither & Halftone Generator and Peace Love & Compost at level 1 or higher, worked out from what is wired, with nothing typed in by hand.
  2. Estate Sale Planner is still at level 1 or higher on that run.
  3. Each of the three can be split into visitor, internal and dev traffic, like the hub experiments.
  4. Every web analytics count on the four sites comes from Google Analytics. Dither stops loading Vercel Analytics once its Week 6 checkpoint (24 Dec) has been read.
- **Not doing:**
  - Success events or key events for these four (level 2), and Ads conversions (level 3).
  - Estate Sale Planner work. It already reached level 1 on 6 Dec (17 of its 24 events seen). Level 2 needs Katy to name its success event, which is a separate step.
  - New pages, copy or layout on any of the four sites.

## Why

Level 1 means an experiment's code lists the steps it counts, and at least one of them has actually been counted. Today only three experiments reach it, all on the hub. The three outside the hub are each measured a different way, or not at all, so the page can't say anything about them:

- **Best Day Ever's** waitlist page (best-day-ever.vercel.app) sends nothing to any analytics tool. Its one event on the page came from a test route on the hub.
- **Dither** counts downloads in Vercel Analytics, the only one of Katy's sites that isn't on Google. The collector reads only Google Analytics, so it can't see those downloads.
- **Peace Love & Compost** sends Google Analytics page views through the Site Kit plugin to its own property (388472804). That property has no `experiment_slug` or `traffic_type` dimensions, and the site sends no events of its own, so all 480 of its events in the last 60 days are unlabelled and count toward nothing.

## What changes

- **Best Day Ever:** the waitlist page loads the BHD Labs Google tag and sends a short list of its own events (opening the form, joining, a failed join), each labelled with `experiment_slug` and `traffic_type`. The list lives in the page's own code, where the collector reads it.
- **Dither:** loads the BHD Labs Google tag and sends `png_downloaded` with `experiment_slug` and `traffic_type`, like the hub. Vercel Analytics stays on until the organic readout has read Dither's Week 6 row on 24 December, then comes out, so all of Katy's web analytics is on Google.
- **Peace Love & Compost:** the `plc-site-fixes` plugin adds `experiment_slug` and `traffic_type` to the Site Kit tag and sends a few events of its own (for example a click from the Tools menu or the closing call to action to Simple Seed). `experiment_slug` and `traffic_type` are registered as custom dimensions on property 388472804. The event list lives in the plugin's code, where the collector reads it.
- **The collector:** it accepts an experiment's event list from its own app, as it now does for Simple Seed Organizer.

No Figma round: nothing a visitor sees changes on any of the four sites.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `experiment-instrumentation` (from `instrument-from-day-one`, not yet archived): an experiment's event list may come from its own app, and every experiment's web analytics is Google Analytics.
- `traffic-classification` (from `instrument-from-day-one`, not yet archived): Best Day Ever's waitlist page, Dither and Peace Love & Compost label their events as visitor, internal or dev, like the hub and Simple Seed Organizer.

## Impact

- **Code:** `experiments/best-day-ever/landing/`, `sites/peaceloveandcompost/plc-site-fixes/`, `experiments/image-dithering/prototype/src/lib/`, `lib/instrumentation/` (code list) and their tests.
- **Accounts Katy holds:**
  - Two custom dimensions on Analytics property 388472804.
  - A plugin update on the live WordPress site.
  - Best Day Ever and Dither redeploys, both by hand.
- **Data:** Peace Love & Compost's older events stay unlabelled. Labelled counts start on the day the plugin update goes live, as they did for the hub.
- **Depends on:** `instrument-from-day-one` (levels and labels) and PR #747 (an event list in an app's own code).

## Optional links

- Instrumentation page: https://claude.ai/artifact/9yJRbm3Xz1JQop7BiwUhJE
- Experiment directories: `experiments/best-day-ever/`, `experiments/image-dithering/`, `sites/peaceloveandcompost/`
- Parent change: `openspec/changes/instrument-from-day-one/`
