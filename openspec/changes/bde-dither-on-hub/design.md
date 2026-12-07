## Context

Both experiments are static sites today, each on its own Vercel project:

- **Best Day Ever** is `experiments/best-day-ever/landing/`: one HTML page, `script.js` and `traffic.js`. `scripts/build.js` writes its own Google tag into the page and injects the Supabase URL and publishable key into `config.js`. It loads Tailwind and supabase-js from CDNs. It's served at `best-day-ever-nine.vercel.app` (the `best-day-ever` Vercel project's only domain) and deployed by hand. `best-day-ever.vercel.app`, named in earlier docs, is someone else's project; corrected here on 2026-12-07. A stale, untagged copy also sits in `public/landing/best-day-ever/`.
- **Dither** is an Astro static build in `experiments/image-dithering/prototype/` (Node 22, its own pnpm lockfile, MVDS). Its pages are `/`, one page per material, `sitemap.xml` and `robots.txt`; a module worker runs the engine. `astro.config.mjs` already reads `SITE_URL` and `BASE_PATH`. `src/lib/analytics.ts` loads its own Google tag and Vercel Web Analytics. It's served at `dither.beckharrisdesign.com`, and `deploy-vercel.sh` deploys it from Katy's terminal.

The hub is a Next.js app deployed by the `Deploy Hub` workflow: `vercel build` on the runner (Node 20), then `vercel deploy --prebuilt`. That workflow ignores pushes that only touch `experiments/**`. The hub's tag lives in `components/AnalyticsTracker.tsx` and `lib/analytics/`, and runs only on pages rendered through the root layout. `middleware.ts` already serves one site on its own host: `etsy-listing-kit.vercel.app` is rewritten to `/etsy-listing-kit`, with `/api/analytics/surfaces` let through. The hub's CSP allows no Supabase or CDN script hosts in `connect-src` or `script-src`.

## Goals / Non-Goals

**Goals:**

- Serve both sites from the hub's deploy, from their own source folders, with no copies in git.
- One implementation of the tag: hub pages and these two static sites share the start-up, labels and `send_to` routing.
- Dither keeps every URL it has today, at `dither.beckharrisdesign.com`.
- The organic readout can still report Dither's Weeks 5 and 6.

**Non-Goals:**

- Porting either site to Next.js or React.
- Changing either page's markup, styles or behaviour beyond the tag.
- Moving Simple Seed Organizer's landing copy, or any other site.

## User flow / IA

| Address | Today | After |
|---|---|---|
| `labs.beckharrisdesign.com/best-day-ever/` | 404 | Best Day Ever waitlist (hub) |
| `labs.beckharrisdesign.com/best-day-ever` | 404 | 308 to `/best-day-ever/` |
| `best-day-ever-nine.vercel.app/*` | Waitlist (own project) | 308 to `labs.beckharrisdesign.com/best-day-ever/` |
| `labs.beckharrisdesign.com/landing/best-day-ever/index.html` | Stale copy | 308 to `/best-day-ever/` |
| `dither.beckharrisdesign.com/*` | Dither (own project) | Dither, same paths (hub) |
| `labs.beckharrisdesign.com/dither/*` | 404 | 308 to `dither.beckharrisdesign.com/*` |
| `dither-halftone-generator.vercel.app/*` | 308 to the Dither domain | Unchanged |

## Visual design / Figma

| Item               | Value |
| ------------------ | ----- |
| Primary file URL   | N/A — no UI change. Both sites are built from their own source as today. Only the tag script and the address serving them change. |
| As-is frame(s)     | N/A. Parity is checked instead: full-page screenshots at S and L of each page before and after the move, compared side by side on the PR (task 4.2). |
| Proposed frame(s)  | N/A |
| Libraries / version| N/A (Dither keeps `@beckharrisdesign/mvds` 0.5.0) |
| Code Connect       | N/A — no component changes |
| Breakpoints        | S · 480px / L · 1024px, for the parity screenshots |
| Status             | No Figma round: no surface changes (proposal, "Figma") |

## Decisions

### D1. The hub serves both builds as static files, rewritten by middleware

Each site's build output lands in `public/_sites/<slug>/` at deploy time. That folder is gitignored, so git keeps one source per site. `middleware.ts` maps addresses onto it:

- `labs…/best-day-ever/<path>` → `/_sites/best-day-ever/<path>`.
- Host `dither.beckharrisdesign.com`, any path → `/_sites/image-dithering/<path>`, except `/api/analytics/surfaces` and `/_hub/*`, which pass through (as the Etsy Listing Kit host does).
- A path with no file extension maps to its `index.html` (`/` → `/index.html`, `/acrylic` → `/acrylic/index.html`), which is how Astro's static output names pages.
- The redirects in the table above.

`/best-day-ever` gets a trailing slash because its page loads `script.js` by a relative path. Without the slash the browser would ask for `/script.js`.

*Why not Next.js routes:* porting would change markup and styles (non-goal) and pull Dither out of its own toolchain and tests. Static files plus rewrites keep both sites byte-for-byte their own build.

### D2. The Deploy Hub workflow builds both sites before `vercel build`

- A new `build-sites` job runs on Node 22. It builds Dither with `pnpm --dir experiments/image-dithering/prototype install --frozen-lockfile && … build`, with `SITE_URL=https://dither.beckharrisdesign.com` and `BASE_PATH=/`. It builds Best Day Ever with its own `scripts/build.js`, pointed at a new output directory. It uploads both as one artifact.
- The deploy job (Node 20, unchanged) downloads the artifact into `public/_sites/` before `vercel build`, so the files ship in the hub's prebuilt output.
- The workflow's path filter changes from `paths-ignore` to `paths`, so pushes to `experiments/best-day-ever/landing/**` and `experiments/image-dithering/prototype/**` deploy the hub. Every other `experiments/**` path stays ignored as today.
- `pnpm build:sites` runs the same builds locally, for `next dev` and the parity screenshots.
- Dither's own CI (`image-dithering.yml`) keeps running its tests and Lighthouse unchanged.

### D3. Static pages load the hub's tag as one script, `/_hub/tag.js`

`lib/analytics/standalone.ts` is bundled with esbuild into `public/_hub/tag.js` at build time. It takes its start-up from a function shared with `AnalyticsTracker`, extracted to `lib/analytics/start.ts`: the traffic label, `set`, `config`, routing and the held-event queue. So both kinds of page run the same code.

- A page includes `<script src="/_hub/tag.js" data-experiment="<slug>" data-surface="landing" defer></script>`. Every page view carries that slug and surface type, so no `Hub route` row is needed for Dither's host.
- It exposes `window.bhdTrack(name, params)`, which calls `trackEvent`. Best Day Ever's `track()` and Dither's download event call it. Their own gtag code, `traffic.js` and tag-writing build steps are removed.
- Production is decided by host: `labs.beckharrisdesign.com` and `dither.beckharrisdesign.com` send to Labs, Ads and the mirror; anything else (hub previews, localhost) sends to Labs (dev). The static file can't read `NEXT_PUBLIC_VERCEL_ENV`, and the measurement IDs are already public constants.
- It fetches the surface map from `/api/analytics/surfaces` on its own origin, which is the hub on both hosts. Mirrors resolve by slug as they do on hub pages.
- Dither's `@vercel/analytics` comes out with the move. Its counts would land in the hub's project, mixed with every hub page (see D6).

### D4. A CSP per site

The hub's CSP would block both sites: Best Day Ever loads Tailwind and supabase-js from CDNs and calls its Supabase project, and Dither starts a module worker. The middleware sets each site's CSP on its rewrite response. `next.config` header rules match the address a request came in on, and those differ by host. The middleware is the one place that knows which site it's serving:

- **Best Day Ever:** adds `https://cdn.tailwindcss.com` and `https://cdn.jsdelivr.net` to `script-src`, and its Supabase project's origin to `connect-src`.
- **Dither:** adds `worker-src 'self'`.

A tracker test reads the served header for each site. The hub's base CSP is unchanged.

### D5. Best Day Ever's Supabase URL and publishable key are committed

The project is the hub's own (`ulqdjuiffpazzixnwwso`). They're public by design: every visitor's browser already gets them in `config.js`, and row-level security does the protecting. Committing them to `experiments/best-day-ever/landing/site.json` means the hub build needs no new env vars, secrets or vault items, and the page works the same locally. `.env.example` notes the move, so nobody goes looking for them in Vercel.

### D6. Dither's Weeks 5 and 6 read from GA4, and say so

Once the hub serves Dither, its Vercel project stops counting. The readout's Dither rows from cutover on read page views and sessions from GA4: the Labs property, filtered to `experiment_slug = image-dithering`. Labs has had Dither's events since instrument-level-one, so both weeks are covered. A row that spans the cutover shows Vercel counts up to it and GA4 counts after, and names the date and the switch. Weeks 1–4 aren't rewritten. The cutover date lives in Notion the way a moved Search Console property's does: Dither's `Vercel project` Assets row goes to Retired, with Retired on set to its last day serving the site (added in apply).

*Alternative rejected:* keep Dither on its own project until 12-24. That's the "after 12-10" plan Katy declined.

### D7. Order of cutover

1. **Merge.** The hub builds both sites. `/best-day-ever/` is live on labs. The Dither host rule does nothing until the domain arrives.
2. **Notion and provisioning.** With Katy's OK, add Best Day Ever's `Hub route` asset (`/best-day-ever`), then she runs `provision-property.ts best-day-ever`. Its stream URL is labs, from the hub route.
3. **Best Day Ever's old project** gets a `vercel.json` that redirects everything to the hub. This is its last hand deploy (`DEPLOY.md`).
4. **Dither's domain.** In Vercel, Katy removes `dither.beckharrisdesign.com` from `dither-halftone-generator` and adds it to the hub project. It's the same DNS target, so it's one step with no gap to plan around. Then check the sitemap, canonicals and a download.
5. **Retire.** Delete `deploy-vercel.sh` and the stale `public/landing/best-day-ever/`, update both READMEs, and drop property-per-experiment's 3.7, 3.8 and 2.4 with a pointer to this change.

## Risks / Trade-offs

- **[A cutover gap on Dither's domain]** → step 4 is one dashboard move with no DNS change, and the hub serves Dither before the domain arrives (preview: request the hub with `Host: dither.beckharrisdesign.com`). If the domain step fails, add it back to the old project, which keeps its last deploy.
- **[Rewrites miss a file Astro emits]** → after a build, a test walks `public/_sites/image-dithering/` and asserts every file and page resolves through the middleware.
- **[The tag script and AnalyticsTracker drift]** → both call `lib/analytics/start.ts`, and the existing tracker tests run against it.
- **[Week 5 mixes two sources]** → the row names the switch and the date (D6). Comparing it with Weeks 1–4 needs that note.
- **[The Deploy Hub job gets slower]** → the Dither build runs in parallel with nothing heavier than its own install. It's cached by its own lockfile.
- **[The hub's 8 GB local machine]** → `pnpm build:sites` runs one build at a time.
