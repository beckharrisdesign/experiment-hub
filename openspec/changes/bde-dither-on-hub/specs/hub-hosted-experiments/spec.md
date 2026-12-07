# hub-hosted-experiments

## Outcomes

See [proposal Outcomes](../../proposal.md#outcomes). Who: Katy, and visitors to the Best Day Ever waitlist and the Dither tool. Job: every experiment's page on one site, with one tag and one deploy. Done when: the proposal's four items.

## ADDED Requirements

### Requirement: Best Day Ever's waitlist lives on the hub

A visitor finds the Best Day Ever waitlist on labs.beckharrisdesign.com, and it looks and works as it does today.

**Fails until:** `labs.beckharrisdesign.com/best-day-ever` returns the waitlist page, and `best-day-ever-nine.vercel.app` doesn't serve its own copy.

SHALL serve the waitlist from `experiments/best-day-ever/landing/` at `/best-day-ever`, and redirect `best-day-ever-nine.vercel.app` there permanently.

#### Scenario: Best Day Ever's waitlist opens on the hub

- **WHEN** a visitor opens `labs.beckharrisdesign.com/best-day-ever`
- **THEN** they see the waitlist page as it looks on `best-day-ever-nine.vercel.app` today

#### Scenario: Joining the waitlist from the hub works as before

- **WHEN** a visitor submits the waitlist form on the hub
- **THEN** they see the success message and their sign-up is in Best Day Ever's Supabase project, as today

#### Scenario: The old Best Day Ever address sends visitors to the hub

- **WHEN** a visitor opens `best-day-ever-nine.vercel.app` or any path under it
- **THEN** they land on `labs.beckharrisdesign.com/best-day-ever` with a permanent redirect

### Requirement: Dither is served by the hub at its own address

Dither keeps the address Search Console and visitors know, while the hub builds and serves it.

**Fails until:** `dither.beckharrisdesign.com` is a domain of the hub's Vercel project and returns the same pages it returns today.

SHALL serve Dither's build from the hub at `dither.beckharrisdesign.com`, with the same paths, sitemap and canonical URLs as today.

#### Scenario: Dither answers at its own address from the hub

- **WHEN** a visitor opens `dither.beckharrisdesign.com` or one of its material pages
- **THEN** the hub serves the page, and it looks and works as it does today

#### Scenario: Dither's search URLs don't change

- **WHEN** Search Console or a crawler reads Dither's sitemap, robots.txt and canonical links after the move
- **THEN** every URL in them is the same as before the move

#### Scenario: The hub path sends visitors to Dither's own address

- **WHEN** a visitor opens Dither under `labs.beckharrisdesign.com`
- **THEN** they land on the same page at `dither.beckharrisdesign.com`, so search sees one address per page

### Requirement: Both pages' events reach Labs and their own property through the hub's tag

The hub's tag and routing cover both pages, so no per-site analytics code is left to keep in step.

**Fails until:** neither page loads its own Google tag, and Best Day Ever has a `GA4 mirror property` row.

SHALL send both pages' page views and events through the hub's tag, to Labs and to the experiment's own property in production, and to Labs (dev) only elsewhere.

#### Scenario: A Best Day Ever waitlist join reaches Labs and its own property

- **WHEN** a visitor joins the Best Day Ever waitlist on production
- **THEN** `bde_waitlist_joined` shows in Labs and in Best Day Ever's property, with `experiment_slug: best-day-ever`

#### Scenario: A Dither download reaches Labs and Dither's property

- **WHEN** a visitor downloads a PNG from Dither on production
- **THEN** `png_downloaded`, with its `mode` and `export_for`, shows in Labs and in Dither's property, with `experiment_slug: image-dithering`

#### Scenario: Previews of either page send to Labs (dev) only

- **WHEN** a visitor uses either page on a hub preview or localhost
- **THEN** its page views and events go to Labs (dev) and to no other property

### Requirement: Merging to main deploys both pages

Nobody deploys Best Day Ever or Dither by hand any more.

**Fails until:** the hub's deploy builds Dither, and neither experiment has a deploy script or Vercel project serving traffic.

SHALL build and deploy both pages with the hub's own deploy on every merge to main.

#### Scenario: A merge to main updates both pages

- **WHEN** a change to `experiments/best-day-ever/landing/` or Dither's source merges to main
- **THEN** the production hub serves the change after its deploy, with no other step

#### Scenario: Their old Vercel projects serve no traffic

- **WHEN** the move is complete
- **THEN** the `best-day-ever` project only redirects, and the `dither-halftone-generator` project has no domain serving visitors

### Requirement: The organic readout keeps counting Dither through Week 6

The move doesn't leave a gap in the numbers Dither's search test reports.

**Fails until:** design.md names where Dither's Week 6 visitor counts come from after the move.

SHALL give the organic readout Dither visitor counts for every week through Week 6 (2026-12-24), and name any change of source in that row.

#### Scenario: Dither's Week 6 row still has visitor counts

- **WHEN** the organic readout writes Dither's Week 6 row
- **THEN** the row has visitor counts, and says where they came from if the source changed after the move
