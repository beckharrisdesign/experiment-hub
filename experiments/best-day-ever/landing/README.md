# Best Day Ever — Phase 1 Landing (Validation)

The waitlist page: static HTML and JS, live at
**https://labs.beckharrisdesign.com/best-day-ever/**. The hub serves it
(bde-dither-on-hub); it no longer has a Vercel project of its own.

- **Source of truth:** this folder.
- **Built by the hub:** `pnpm build:sites` (`scripts/build-sites.mjs`) runs
  `scripts/build.js` into `public/_sites/best-day-ever/`, and `middleware.ts`
  serves it at `/best-day-ever/`. Deploy Hub does the same on every push that
  touches this folder.
- **Old addresses:** `best-day-ever-nine.vercel.app` and the hub's
  `/landing/best-day-ever/` both redirect here (308).

## Run locally

```bash
pnpm build:sites --no-install   # from the repo root; builds both sites
pnpm dev
```

Then open http://localhost:3000/best-day-ever/ (with the trailing slash: the
page loads `script.js` by a relative path).

`node scripts/build.js [outDir]` builds this page alone (default `dist/`).

## Build

`scripts/build.js` copies `index.html` and `script.js`, puts the hub's tag
where `index.html` has `<!-- analytics -->`, and writes `config.js` from
`site.json`.

## Form submission

The form signs the visitor up in the hub's Supabase project
(`ulqdjuiffpazzixnwwso`) with `supabase.auth.signUp`, carrying name, calendar,
paper usage, hardest part, `source: landing-page` and
`experiment: best-day-ever`.

`site.json` holds the project URL and publishable key. Both are public by
design (every visitor's browser gets them) and row-level security does the
protecting, so they're committed rather than set as env vars.

## Analytics

Google Analytics through the hub's tag, `/_hub/tag.js`, like every hub page.

- The tag labels the visit, sends the page view, and routes events: Labs, Ads
  and Best Day Ever's own property on labs; Labs (dev) on any other host.
- Events come only from `analytics-events.json`: `bde_waitlist_form_started`,
  `bde_waitlist_joined`, `bde_waitlist_error`. `script.js` sends them with
  `window.bhdTrack`, queued in `window.bhdq` until the tag loads. The tag adds
  `experiment_slug: best-day-ever`.
- Tests: `tests/experiments/best-day-ever-analytics.test.ts` and
  `tests/landing/build-output.test.ts` in the hub.

## Layout

Page follows Figma spec: flex column, align start, max-width 992px, white
background. Design: warm neutrals, accent color, print-inspired typography per
`docs/landing-page-content.md`.
