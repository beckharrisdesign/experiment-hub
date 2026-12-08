# Deploying Best Day Ever

The hub deploys this page. There's nothing to do here for a normal change:
push, and Deploy Hub builds it into `public/_sites/best-day-ever/` and ships it
with the hub. Its address is `https://bestdayever.beckharrisdesign.com/`;
on production, `https://labs.beckharrisdesign.com/best-day-ever/` redirects
there (`lib/own-hosts.ts`) (bde-dither-on-hub D1, D2).

## The old Vercel project

`best-day-ever` (`best-day-ever-nine.vercel.app`) served this page until
2026-12. Its last deploy is a redirect: `vercel.json` here sends every path to
`https://labs.beckharrisdesign.com/best-day-ever/` (308) and builds nothing.

Git deploys are off for it, so that last deploy was by hand, from this folder
(done 2026-12-07):

```bash
vercel deploy --prod --local-config vercel.json
```

`--local-config` matters: without it the CLI reads the repo root's
`vercel.json` and runs the hub's build command. The project's Root Directory
setting is empty, because the deploy uploads this folder as the project root.

Check it with

```bash
curl -sI https://best-day-ever-nine.vercel.app/ | grep -i '^location'
```

which should print the labs address. After that, leave the project alone: its
only job is the redirect.

`best-day-ever.vercel.app` (no `-nine`) is someone else's site, not ours.
