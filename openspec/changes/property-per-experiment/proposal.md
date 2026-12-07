## Human anchor

> each instrumented experiment should show up as a distinct property or app in this view -- where are they?

> I don't want to have to make different filters for every new experiment - esp since this agent is going to be super ambigious about it. Why bother building an instrumentation dashboard at all if I can't deep link to the things I've been trying to link to all day?

Katy, 2026-12-06, looking at the Google Analytics property picker for the BHD Labs account. It lists Labs, Labs (dev) and Simple Seed Organizer. No other experiment appears.

## Outcomes

- **Who:** Katy, checking how one experiment is doing.
- **Job:** Open that experiment's analytics with one click from the instrumentation dashboard, or pick it by name in Google Analytics, without building a filter.
- **Done when:**
  - Etsy Listing Kit, Landing Zone, Estate Sale Planner, Best Day Ever and Dither each have their own GA4 property in the BHD Labs account. Each property's name is the experiment's name, and it receives that experiment's production page views and events.
  - Every experiment card on the instrumentation dashboard has an Analytics link that opens that experiment's own property. The page builds the link from the collector's data, so nobody types it by hand.
  - Labs (506820302) still receives everything it receives today, with `experiment_slug` on every event.
  - When a new experiment is instrumented, one command creates its property with the `experiment_slug` and `traffic_type` dimensions and records it in Notion. Its tag starts sending there, and its dashboard card gets the link at the next collector run. Nobody chooses a filter, a name or an ID by hand.
- **Not doing:**
  - Moving history. A new property starts empty and Google can't backfill it. Older data stays in Labs.
  - Moving Etsy Listing Kit's key events, Ads conversions or Measurement Protocol purchases off Labs.
  - Changing Simple Seed Organizer (property 383008267) or Peace Love and Compost (property 388472804). Both already have their own property.
  - Per-experiment dev properties. Previews and localhost keep sending to Labs (dev) only.
  - Looker Studio, saved Explorations or any other filtered view standing in for a property.

## Why

The instrumentation work put every hub experiment, plus Best Day Ever and Dither, into one property (Labs) and told them apart by `experiment_slug`. That keeps one place to compare experiments. But it means no single experiment can be opened on its own. Google doesn't let a link carry a filter, so the dashboard's "Analytics" links for these five experiments open Labs as a whole, or a blank Explore. Each look at one experiment needs a filter built by hand, and every agent builds it differently. The dashboard exists to take Katy to each experiment's numbers in one click, and for five of the seven instrumented experiments it can't.

A property per experiment fixes the link at its source. It also shows up in Google's own picker, which is where Katy looked first.

## What changes

1. **A property for each of the five.** A script (`scripts/instrumentation/provision-property.ts`) uses the Google Analytics Admin API to do four things:
   - create a property under the BHD Labs account, named after the experiment;
   - create a web data stream for the site that serves it;
   - register `experiment_slug` and `traffic_type` as event-scoped custom dimensions;
   - write the property's ID and measurement ID to the experiment's BHD Labs Assets row in Notion.

   It refuses to make a second property for an experiment that already has one. It runs from Katy's terminal like the collector does. Running it is her approval for the Notion row it writes.
2. **Dual-send in production.** Each experiment's production tag configures both Labs and its own property:
   - **Hub pages** (Etsy Listing Kit, Landing Zone, Estate Sale Planner): the hub's tag adds the experiment's property only on that experiment's routes, using the measurement ID from Notion's surface map. A page view or event on one experiment's route must never reach another experiment's property.
   - **Best Day Ever and Dither:** each build writes both production IDs into its tag.
   - **Previews and localhost:** they still send to Labs (dev) only, as the traffic-classification spec already requires.
3. **The collector and dashboard read the new properties.** The collector already reads every GA4 property Notion names, so it picks up the new properties with no extra wiring. The dashboard's per-experiment Analytics link is built from the collector's property ID for that experiment. It is no longer a hand-written URL, so a new experiment gets its link without anyone editing the page.
4. **New experiments.** The experiment-creator skill gains a step: when an experiment gets its first instrumentation, run the provisioning script.
5. **Access.** Today's Google sign-in for the scripts is read-only (`analytics.readonly`). Creating properties needs `analytics.edit`, so Katy signs in again once with the wider scope.

## Capabilities

### New Capabilities

- `experiment-analytics-property`: every instrumented experiment has exactly one production GA4 property of its own, created by one command and recorded in Notion, and its production traffic reaches it as well as Labs.

### Modified Capabilities

- `experiment-instrumentation`: production tags send to two properties, and the instrumentation page links each experiment to its own property from collected data. This capability isn't promoted yet; its current delta lives in `instrument-from-day-one` and `instrument-level-one`, and this change builds on both.

## Impact

- **Hub:** `app/layout.tsx`, `components/AnalyticsTracker.tsx`, `lib/analytics/` (route-scoped second config), and the Notion surface map that the tracker fetches (gains a measurement ID per route).
- **Off-hub sites:** `experiments/best-day-ever/landing/build.js`, and Dither's Google tag in `experiments/image-dithering/prototype/`. Both need a manual production deploy.
- **Scripts:** new `scripts/instrumentation/provision-property.ts`; `scripts/google-readout-auth.ts` gains the `analytics.edit` scope; `scripts/instrumentation/collect.ts` maps each experiment to its own property.
- **Notion:** five new BHD Labs Assets rows, one per property. Each is written by the provisioning script, which Katy runs.
- **Google:** five new properties in the BHD Labs account (418711947), well under Google's limit of 2,000 per account.
- **Instrumentation dashboard** (artifact 48a57f97): the five cards' Analytics links come from data.
- **Order:** `instrument-from-day-one` and `instrument-level-one` are archived first, or this change's spec delta is rebased onto theirs at archive.
- **Risk:** a hub visitor who moves from one experiment's route to another in the same tab must not carry the first experiment's property along. The design has to show how events are routed between properties, and a test has to cover it.
- **Figma:** none at proposal time. The only visible change is where the dashboard's existing Analytics links point, and nothing on screen changes shape. Per the micro-interaction rule, a FigJam board of the send flow can follow at design if Katy wants one.

## Optional links

- Instrumentation dashboard: https://claude.ai/artifact/9yJRbm3Xz1JQop7BiwUhJE
- Builds on: `openspec/changes/instrument-from-day-one/`, `openspec/changes/instrument-level-one/`
