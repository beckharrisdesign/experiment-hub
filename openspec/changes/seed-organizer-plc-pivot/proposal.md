## Human anchor

> I also want to put a section referring ppl to my blog from the landing page of the seed organizer.

> lets consider it a pivot - into a tool that brings traffic to my blog and vice versa. And also a source of content for the ecosystem.

> the proposal should include shifting the look/feel of the seed organizer to be more in line with PLC, and also hosting the tool from a subdomain or subfolder of peaceloveandcompost.com. haven't made that decision yet.

— Katy, 2026-12-23

**Pivot:** Simple Seed Organizer was sunset in July 2026, after its second validation gate drew clicks but no signups. It stayed online for Katy's own use. This change gives it a new job: it no longer has to win signups. It has to trade readers with Peace Love & Compost (PL&C), look like it belongs to the blog, and give the ecosystem something to write about.

## Outcomes

- **Who:** Home gardeners who land on simpleseedorganizer.app and care about their seeds, whether or not they want another app.
- **Job:** Get something useful from Katy's gardening writing, even if they never sign up.
- **Done when:**
  - A signed-out visitor to the organizer's home page sees a section that introduces Peace Love & Compost in Katy's own copy and links to it.
  - The section works on phone and desktop, and the signup form still works as it does today.
  - The organizer looks like a sibling of the blog: a reader who crosses over can tell the same person made both.
  - The organizer opens at the address Katy picks (decision 1), and old simpleseedorganizer.app links still reach the right page.
  - Every link says it came from the organizer's landing page, so PL&C's analytics can count those visits.
  - Clicks can be counted in both directions, so "is this trading traffic?" has a number.
- **Not doing:**
  - New links from the blog to the organizer. Those are handled in separate work. If the address changes, existing blog links and click counting do need updating, and that is part of this change.
  - Restyling the blog. The organizer moves toward PL&C, not the other way.
  - Publishing anything from the organizer to the blog. See decision 3.
  - New features, or changes to pricing or how signup works.
  - New ads.
  - Changing the experiment's status. That lives only in the Notion BHD Labs Database, where it stays Sunset until Katy says otherwise.

## Why

The blog already points to the organizer: a Tools menu, a footer call to action, the gift guide and two seed articles, all live since 2026-12-06. Nothing points back. A gardener who doesn't want the app leaves with nothing.

**Expect small numbers at first.** From 2026-12-07 to 2026-12-22, Google Analytics shows:

|                             | Organizer | PL&C           |
| --------------------------- | --------- | -------------- |
| Page views                  | 8         | 158            |
| Sessions started            | 8         | 135            |
| Arrived from the other site | 3         | not tagged yet |

These counts aren't filtered for Katy's own visits. Search sent the organizer 0 clicks and 6 impressions in the 30 days to 2026-12-22.

So the section completes the loop, but it can't bring the blog much traffic by itself. The larger gains would come from the organizer being found in search, or from its data feeding articles people search for. That is the third part of the pivot.

## What changes

The pivot has three parts. This change builds the second, and brings the organizer closer to the blog in look and address.

| Part | Direction                     | State                                                      |
| ---- | ----------------------------- | ---------------------------------------------------------- |
| 1    | Blog → organizer              | Live since 2026-12-06 (`plc-tools-touchpoints`)            |
| 2    | Organizer → blog              | **This change**                                            |
| 3    | Organizer as a content source | Direction only. Needs Katy's decision, then its own change |

**1. The landing page section**

- One new section on the signed-out home page. Suggested place: between "Stop struggling with your seed collection" and the signup form. The section before it ends on "Don't know which are still viable", which leads straight into the blog's seed-life article. The Figma round settles the position.
- It uses Katy's own copy, edited in Figma on 2026-12-23: "I write about gardening, too." The full copy is in the `seed-organizer-blog-referral` spec.
- Suggested links: [How long do seeds last](https://peaceloveandcompost.com/how-long-do-seeds-last/), the current month's Central Texas planting guide, and the blog's home page. It leaves out the seed organizer comparison, which would send readers back to where they started.
- Links use `utm_source=simple-seed&utm_medium=referral&utm_campaign=landing` (`footer` for the footer's blog link), mirroring the `utm_source=plc` tags on the blog's links.
- A click sends one new Analytics event, added to the organizer's `EVENTS` list so the hub's instrumentation reads it.

**2. Look and feel, closer to PL&C**

- **Today they look unrelated.** The organizer uses Inter, with bright and dark greens on cool grays. The blog's own blocks use Fraunces and Figtree, with muted seasonal colors: slate blue `#5B7491`, leaf green `#4F8540`, terracotta `#C4512B` and ochre `#9A6F16`.
- **What shifts:** type, color, buttons and surfaces, plus a visible "by Peace Love & Compost" tie in the header or footer. The Figma round sets the exact values against the blog's current design.
- **What stays:** page structure, features and the seed list's readability. Seed-age colors carry meaning, so they change only if they stay easy to tell apart.
- **Size of the job:** 46 component and page files have colors typed in directly. They need to move to shared color names first, or the restyle will be patchy.
- Order: signed-out pages first, then the signed-in app (decision 2).

**3. The address**

- Moving under peaceloveandcompost.com is on the table, but Katy has not decided. The options are in decision 1.
- If it moves, the old address redirects page by page, and the simpleseedorganizer.app registration is kept so old links don't break.

## Open decisions for Katy

### 1. Where should the organizer live?

**Undecided. This proposal doesn't recommend one.** Today the blog is WordPress on IONOS, which also runs its DNS. The app is a separate Next.js deploy on Vercel.

|                       | **A. Subdomain**                                                                 | **B. Subfolder**                                                                       | **C. Stay put for now**   |
| --------------------- | -------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- | ------------------------- |
| Example               | `seeds.peaceloveandcompost.com`                                                  | `peaceloveandcompost.com/seeds`                                                        | `simpleseedorganizer.app` |
| Reads as              | A sister site                                                                    | Part of the blog                                                                       | A separate product        |
| Search                | Google can treat it as its own site, so it may share less of the blog's standing | Sits on the blog's own site, the closest tie of the three                              | No tie beyond links       |
| WordPress and the app | Stay fully separate. One new DNS record at IONOS points to Vercel                | Share one address, so something must send `/seeds` to Vercel and the rest to WordPress | No change                 |
| App code              | Small: site address and sign-in settings                                         | Larger: every path gains a prefix, including 18 direct calls to `/api`                 | None                      |
| If it goes wrong      | Only the organizer is affected                                                   | The blog can be affected too                                                           | Nothing to go wrong       |
| Privacy and security  | Browser storage stays separate from WordPress                                    | WordPress plugins' scripts share an origin with signed-in seed accounts                | Separate                  |
| Undoing it            | Easy                                                                             | Harder                                                                                 | Not needed                |

**B needs a feasibility check first.** Either IONOS forwards `/seeds` to Vercel, which its hosting plan may not allow (not checked), or the whole blog is routed through Vercel, which puts every blog page behind a new layer.

**A and B both need:**

- Permanent redirects from simpleseedorganizer.app, page by page, keeping the source tags. Little search standing is at risk: 6 impressions and 0 clicks in 30 days.
- Everyone to sign in again once, because sign-in is remembered per address.
- The new address added to Supabase's sign-in redirect list before the switch, plus a check of Stripe checkout and the installed phone app.
- The blog's click counter updated. The PLC Site Fixes plugin counts clicks, and an Ads conversion, only on links to simpleseedorganizer.app.
- A Search Console property that covers the new address, and the Key URLs in Notion updated once it's live.

### 2. How far does the new look go?

**Decided 2026-12-23: C.** Katy: "choose C".

- **A. Signed-out pages only:** landing, pricing, login and legal pages. Smallest job, but the look changes when someone signs in.
- **B. Everything at once:** consistent from day one, and the largest single change to review.
- **C. Signed-out pages first, then the signed-in app** _(chosen)_: readers from the blog see the match soonest, and each step is small enough to review.

### 3. What does "a source of content for the ecosystem" include?

On 2026-12-05 Katy ruled out turning logged seeds into blog pages: "I don't want to publish from the seed organizer to the blog -- that feels weird." The Simple Seed Organizer row in Notion still shows that 2026-11-11 idea without a note that it was dropped.

- **A. Raw material only** _(assumed here)_: Katy's seed list, viability dates and use-first picks prompt posts that she writes and approves. Nothing is published automatically.
- **B. Bring back variety pages:** seed data becomes pages on the blog. This reverses the 12/05 decision and needs its own change.

**What each decision holds up:** decision 2 is settled. Decision 1 is needed before the address work is specified, but not before the Figma round. Decision 3 holds up nothing in this change.

## Capabilities

### New Capabilities

- `seed-organizer-blog-referral`: the landing page section that sends organizer visitors to Peace Love & Compost, with tagged links and a counted click.
- `seed-organizer-address`: where the organizer is served from, and how old links reach it. Written only after decision 1. If Katy picks C, it drops out of this change.

### Modified Capabilities

- `simple-seed-organizer-design-system`: the organizer's design system takes its type and color direction from PL&C.
- `plc-tools-touchpoints`: only if the address changes, because it names simpleseedorganizer.app as the link target.

## Impact

- **Code:** `experiments/simple-seed-organizer/prototype/app/`
  - a new section component, placed in `components/LandingPage.tsx`
  - `lib/analytics-events.ts` and `lib/analytics.ts` for the click event
  - `app/globals.css`, `app/layout.tsx` and the 46 files with typed-in colors, for the new look
  - `lib/site-url.ts`, `public/manifest.json` and redirects, if the address changes. A subfolder also touches `next.config.ts` and every direct `/api` call
  - The older static page in `experiments/simple-seed-organizer/landing/` isn't what the domain serves, and stays untouched.
- **Outside the repo, if the address changes:** IONOS DNS, Vercel domains, Supabase, the PLC Site Fixes plugin and the blog's existing links. Each is a live change that needs Katy's yes.
- **Where it was checked (2026-12-23):** simpleseedorganizer.app answers 200 from the Vercel project `simple-seed-organizer`, production deployment of commit `d81ffdf` (2026-12-06).
- **Deploys are manual:** `vercel.json` turns off automatic Git deployments, so merging won't publish the section. Going live needs a deploy with Katy's yes. That deploy also carries one merged fix that isn't live yet (`f3da79d`, the `experiment_slug` label on page views).
- **Search value:** the landing page's content loads in the browser. The HTML the server sends holds only the header and a loading spinner, so search engines may see the blog links late or not at all. Fixing that is outside this change, but it matters if part 3 leans on search.
- **Risk:** a link out of the page could cost signups. With 8 sessions and no `sign_up` events in the 16 days measured, there is little to lose, and signups are no longer the goal.

## Figma round

**Fifth drawing, approved by Katy on 2026-12-23:** "I changed the copy for that matched pair section, but otherwise I approve this iteration. Don't lose my copy edits." She had called the blog section in round 02.4 "awkward", then picked from four options on page 02.5: "the matched pair is the best one, so lets look at the whole landing page again with that". On round 02.3: "this is a lot of three cols left aligned. Lets mix it up a little bit before moving forward." On round 02.2: "I need the columns to align from section to section", "make sure we're using tokens wherever we can, and that this set of pages uses the same tokens as PLC." Before that: "we should be using MVDS for all experiment work or blog work."

|                    |                                                                                                                                                                                                                                                                                                                  |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| File               | [`seed-organizer-plc-pivot`](https://www.figma.com/design/Vqr6VBy0O2D30LnymVIIC9)                                                                                                                                                                                                                                |
| Current round      | Page [`02.6 Proposed — landing with matched pair`](https://www.figma.com/design/Vqr6VBy0O2D30LnymVIIC9?node-id=28-73) (`28:73`), high fidelity prototype                                                                                                                                                         |
| Landing and signup | `Proposed · Landing · Desktop 1440` (`28:84`), `Proposed · Landing · Phone 390` (`28:237`)                                                                                                                                                                                                                       |
| Sign-in            | `Proposed · Sign in · Desktop 1440` (`28:381`), `Proposed · Sign in · Phone 390` (`28:434`)                                                                                                                                                                                                                      |
| Library            | MVDS Core, checked against `@beckharrisdesign/mvds` 0.7.0                                                                                                                                                                                                                                                        |
| Tokens             | `PL&C site tokens (WordPress)` holds the blog's values; `PL&C — MVDS preset` links MVDS token names to them, in light and dark modes                                                                                                                                                                             |
| Superseded         | `02 Proposed` (`3:4`), `02.1 Proposed — sign-in page` (`5:151`), `02.2 Proposed — built on MVDS` (`11:317`), `02.3 Proposed — shared grid, blog tokens` (`20:117`), `02.4 Proposed — varied layouts, same grid` (`23:70`), `02.5 Options — blog section` (`26:70`), and the local kit on `00 Components` (`0:1`) |

- **Grid:** MVDS Grid, 12 columns with 24px gaps, inside the 1280px Container. Every section uses the same thirds (112, 525 or 939px at 1440) or halves (112 or 732px).
- **Section layouts at desktop:** each one differs, and only Features keeps three even columns.
  - Hero: text on one third, painting on two.
  - Features: centered, three columns.
  - Pricing: heading and intro on halves, over two half-width cards.
  - Problem: heading on one third, a ruled list on the other two.
  - From the blog: a centered heading and button over two equal, half-width article cards.
  - Signup: centered, with the form in the middle third, as on the sign-in page.
- **Katy's copy edits:** on the desktop frame the blog heading is now "I write about gardening, too." and the intro paragraph is gone. Her copy applies at every width. The phone frame on 02.6 (`28:321`) still shows the old copy; page `02.7` (`34:4`) corrects it.
- **Phone:** one column. Features, the blog heading and the signup heading are centered.
- **Look:** the blog's cream, near-black, white and black, square corners, Fraunces throughout. The black header and footer are the preset's dark mode. The signup band is the blog's dark background; the green in earlier rounds isn't a blog token.
- **Tie to the blog:** the blog section above signup, "by Peace Love & Compost" in the header and footer, and a blog link in the footer.
- **Added beyond the section:** a hero painting, reused from the blog's seed organizer article.
- **Unchanged:** the live page's section order and wording, except a shorter password hint and the new blog section.
- **Drawn since, for [`design.md`](design.md):** the current pages (`01 Current state`), and round `02.7` with the phone copy, a tablet landing page, pricing, password reset and legal pages. Katy approved round 02.7 with the design on 2026-12-23. The signed-in app isn't drawn yet.

### Blog tokens

Read from WordPress on 2026-12-23: Riverbank theme presets plus the site's global styles (id 52).

| MVDS token                                   | Blog token                     | Value                      |
| -------------------------------------------- | ------------------------------ | -------------------------- |
| `background`                                 | `ti-bg`                        | `#ECE6DC`                  |
| `foreground`                                 | `ti-fg`                        | `#1F2127`                  |
| `primary`                                    | `ti-accent`                    | `#1D1F25`                  |
| `primary-foreground`, `secondary-foreground` | `ti-fg-alt`                    | `#FFFFFF`                  |
| `secondary`                                  | `ti-bg-inv`                    | `#1F2125`                  |
| `muted`, `accent`                            | `ti-bg-alt`                    | `rgba(245, 245, 242, 0.7)` |
| `background` (dark mode)                     | `black`                        | `#000000`                  |
| `font-heading`, `font-sans`                  | `fraunces`                     | Fraunces                   |
| `text-display`, `text-h1`                    | `huge`                         | 64px                       |
| `text-h2` / `text-h3` / `text-h4`            | `x-large` / `large` / `medium` | 40 / 32 / 28px             |
| `text-body-lg`, `text-body`                  | `normal`                       | 20px                       |
| `text-small`, `text-caption`                 | `small`                        | 16px                       |
| `radius`                                     | button radius                  | 0                          |

The blog has no value for some MVDS tokens. The preset uses its nearest one: white for `card`, `ti-fg` for `muted-foreground`, `ti-accent` for `border` and `input`. Status colors aren't set yet.

### MVDS gaps

What the package can't express yet. This is work for MVDS, not something to patch in the organizer. The round shows what MVDS does today instead of working around it.

1. **Line height.** The blog uses 1.7 for body and 1.25 to 1.4 for headings. MVDS fixes its own, tighter values.
2. **Button text.** The blog's is 20px at weight 600. MVDS buttons use the small size at 500.
3. **Figtree for dates and captions.** MVDS has one font token for headings and one for everything else.
4. **A highlighted card.** The Home Garden plan loses its dark outline.
5. **A 3:2 photo frame.** The hero painting is cropped to 16:9.
6. **A 48px text field.** The largest is 40px.

Where the Figma library trails the package: no 48px button, card and photo corners not tied to the radius token, no room for content inside Section, Chrome and Card (those are detached in the round), and an older Field.

The organizer already runs React 19 and Tailwind 4, which MVDS needs. It doesn't have MVDS installed.

Later rounds each get a new page and carry forward any edits Katy makes by hand.

## Optional links

- PRD: `experiments/simple-seed-organizer/docs/PRD.md`
- Experiment directory: `experiments/simple-seed-organizer/`
- Notion: [Simple Seed Organizer](https://app.notion.com/p/399b908d7b378066856ee828e8301f9f) (status and pivot decision) and [Keyword strategy](https://app.notion.com/p/415b908d7b37815ba674e30754d186b5)
- Blog → organizer work: `openspec/changes/archive/2026-12-06-plc-gardening-tools/`
- PL&C design file: [Figma](https://www.figma.com/design/m62hKkECghZbu0RQtQ9VmD)
- Current landing design: the live code in `experiments/simple-seed-organizer/prototype/app/components/`. The [Simple Seed Organizer Figma file](https://www.figma.com/design/S8YJQugvMmn5jaRqwFM5XO/Simple-Seed-Organizer) holds an older landing that doesn't match the live site.
