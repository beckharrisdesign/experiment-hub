## Human anchor

> lets get best day ever and dither on the hub, then.
>
> Move both now

Said on 2026-12-07, after provisioning refused Best Day Ever (no site to point a property at) and printed a tag line for Dither to add and deploy by hand.

## Outcomes

- **Who:** Katy, running experiments. Visitors to the Best Day Ever waitlist and the Dither tool see the same pages as today.
- **Job:** Keep every experiment's page on one site, with one tag and one deploy, so a new property or event needs no per-site code and no hand deploy.
- **Done when:**
  - Best Day Ever's waitlist is served by the hub at `labs.beckharrisdesign.com/best-day-ever`. Its old address sends visitors there.
  - Dither is served by the hub, and still answers at `dither.beckharrisdesign.com`, so its Search Console property and the organic readout keep the same URLs.
  - Both pages' events go through the hub's tag and reach Labs and their own GA4 property. Best Day Ever's property is created once its hub route exists.
  - Merging to main deploys both. Their separate Vercel projects no longer serve traffic.
- **Not doing:**
  - Redesigning either page. They render as they do today.
  - Changing the Best Day Ever waitlist flow (Supabase Auth sign-up) or Dither's image engine.
  - Moving any other off-hub site (Simple Seed Organizer, Peace Love & Compost, the portfolio).

## Why

Provisioning (property-per-experiment) works by itself for hub pages: a new property starts receiving events within five minutes. The two experiments on their own sites need more:

- **Best Day Ever** has no hub page, so provisioning refused it.
- **Dither** got its property, but its site sends nothing there until someone adds the measurement ID to its own analytics code and deploys it from Katy's terminal.

Each separate site repeats the same work: its own copy of the tag, its own traffic labels, its own deploy. Instrument-level-one and property-per-experiment each had to do that work three times. With both pages on the hub, the hub's tag and routing cover them, and so does the next analytics change.

Dither's address matters. It moved to `dither.beckharrisdesign.com` on 2026-12-01, and the organic readout measures it until Day 28 (2026-12-10). Moving the domain onto the hub rather than changing the URL keeps that measurement intact.

## What changes

- **Best Day Ever gets a hub route.** `/best-day-ever` serves the waitlist page from `experiments/best-day-ever/landing/` with the hub's tag in place of the page's own Google tag. Its `bde_waitlist_*` events go through the hub's `trackEvent`. A Notion `Hub route` asset puts it in the surface map. `best-day-ever-nine.vercel.app` redirects there permanently. The stale copy in `public/landing/best-day-ever/` is removed.
- **Dither is built and served by the hub.** The Astro build (it already takes `SITE_URL` and `BASE_PATH`) runs as part of the hub deploy and is served at `/dither`. Its events go through the hub's routing to Labs and its mirror. Its own copy of the tag, traffic labels and deploy script are retired.
- **Dither's domain moves to the hub project.** `dither.beckharrisdesign.com` serves the same pages at the same paths, so its sitemap, canonical URLs and Search Console property don't change.
- **Provisioning runs for Best Day Ever** once its route is live (property-per-experiment 2.3). Dither keeps the property it got on 2026-12-07.
- **Property-per-experiment's off-hub tasks are dropped.** 3.7, 3.8 and 2.4 (`GA_MIRROR_ID` in each site and a hand deploy) aren't needed once both are on the hub.

**Figma:** not needed. Neither page's look changes; what changes is where they are served from and which tag they load. Design.md checks rendered parity with before-and-after screenshots instead.

## Capabilities

### New Capabilities

- `hub-hosted-experiments`: an experiment's page served by the hub, on a hub path or on the experiment's own domain, carrying the hub's tag and deployed with the hub.

### Modified Capabilities

- `landing-pages`: a static landing bundle is served through a hub route, not as a copy in `public/landing/`. Standalone deploys are no longer the default.

## Impact

- **Hub:** a new `/best-day-ever` route; a build step that builds Dither and serves it at `/dither`; host-based routing for `dither.beckharrisdesign.com`; Notion `Hub route` assets for both.
- **Vercel:** the domain moves from the `dither-halftone-generator` project to the hub project. Best Day Ever's project gets a redirect, then is paused. Both are Katy's dashboard steps, done at cutover.
- **Organic readout (risk):** Dither's Week 6 row (2026-12-24) reads Vercel Web Analytics from the Dither project. Once the hub serves Dither, those counts stop in that project. Design.md must choose: keep the Dither project serving until 12-24, or read Week 6 from GA4 and note the switch in the readout.
- **Search Console:** no change if the domain move keeps every URL. A cutover gap would show as a dip, so it happens in one step.
- **Supabase and the waitlist:** unchanged. The page keeps calling Supabase Auth with the publishable key, now injected by the hub build.
- **Tests:** the hub's tracker and surface tests gain both routes. Dither's own test suite keeps running against its build.

## Optional links

- PRD: `experiments/best-day-ever/docs/PRD.md`
- Experiment directories: `experiments/best-day-ever/`, `experiments/image-dithering/`
- Related changes: `property-per-experiment` (provisioning; off-hub tasks 3.7, 3.8, 2.4), `organic-readout` (Dither measured until 2026-12-10, Week 6 row 2026-12-24)
