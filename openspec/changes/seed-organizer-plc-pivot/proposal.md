## Human anchor

> I also want to put a section referring ppl to my blog from the landing page of the seed organizer.

> lets consider it a pivot - into a tool that brings traffic to my blog and vice versa. And also a source of content for the ecosystem.

— Katy, 2026-12-23

**Pivot:** Simple Seed Organizer was sunset in July 2026, after its second validation gate drew clicks but no signups. It stayed online for Katy's own use. This change gives it a new job: it no longer has to win signups. It has to trade readers with Peace Love & Compost (PL&C) and give the ecosystem something to write about.

## Outcomes

- **Who:** Home gardeners who land on simpleseedorganizer.app and care about their seeds, whether or not they want another app.
- **Job:** Get something useful from Katy's gardening writing, even if they never sign up.
- **Done when:**
  - A signed-out visitor to simpleseedorganizer.app sees a section that introduces Peace Love & Compost, says Katy writes it, and links to it.
  - The section works on phone and desktop, and the signup form still works as it does today.
  - Every link says it came from the organizer's landing page, so PL&C's analytics can count those visits.
  - Clicks can be counted in both directions, so "is this trading traffic?" has a number.
- **Not doing:**
  - Anything on the PL&C side. Links from the blog to the organizer are handled in separate work.
  - Publishing anything from the organizer to the blog. See "Decision for Katy" below.
  - Changes to the signed-in app, pricing or signup.
  - New ads.
  - Changing the experiment's status. That lives only in the Notion BHD Labs Database, where it stays Sunset until Katy says otherwise.

## Why

The blog already points to the organizer: a Tools menu, a footer call to action, the gift guide and two seed articles, all live since 2026-12-06. Nothing points back. A gardener who doesn't want the app leaves with nothing.

**Expect small numbers at first.** From 2026-12-07 to 2026-12-22, Google Analytics shows:

| | Organizer | PL&C |
| --- | --- | --- |
| Page views | 8 | 158 |
| Sessions started | 8 | 135 |
| Arrived from the other site | 3 | not tagged yet |

These counts aren't filtered for Katy's own visits. Search sent the organizer 0 clicks and 6 impressions in the 30 days to 2026-12-22.

So the section completes the loop, but it can't bring the blog much traffic by itself. The larger gains would come from the organizer being found in search, or from its data feeding articles people search for. That is the third part of the pivot.

## What changes

The pivot has three parts. This change builds only the second.

| Part | Direction | State |
| --- | --- | --- |
| 1 | Blog → organizer | Live since 2026-12-06 (`plc-tools-touchpoints`) |
| 2 | Organizer → blog | **This change** |
| 3 | Organizer as a content source | Direction only. Needs Katy's decision, then its own change |

**The landing page section:**

- One new section on the signed-out home page. Suggested place: between "Stop struggling with your seed collection" and the signup form. The section before it ends on "Don't know which are still viable", which leads straight into the blog's seed-life article. The Figma round settles the position.
- It says in plain words that Katy built the organizer and writes the blog.
- Suggested links: [How long do seeds last](https://peaceloveandcompost.com/how-long-do-seeds-last/), the current month's Central Texas planting guide, and the blog's home page. It leaves out the seed organizer comparison, which would send readers back to where they started.
- Links use `utm_source=simple-seed&utm_medium=referral&utm_campaign=landing`, mirroring the `utm_source=plc` tags on the blog's links.
- A click sends one new Analytics event, added to the organizer's `EVENTS` list so the hub's instrumentation reads it.

## Decision for Katy

**What does "a source of content for the ecosystem" include?** Two of her earlier decisions pull against each other:

- **2026-11-11:** the keyword note proposed turning each logged seed into a variety page on PL&C.
- **2026-12-05:** Katy ruled that out: "I don't want to publish from the seed organizer to the blog -- that feels weird." The keyword strategy page marks it dropped, but the Simple Seed Organizer row still shows the idea without that note.

This proposal keeps the 12/05 decision: nothing is published from the organizer to the blog. The suggested reading of part 3 is that the organizer is *raw material*. Katy's own seed list, viability dates and use-first picks prompt articles and posts that she writes and approves. If she wants variety pages back, that reverses 12/05 and should be said outright.

Part 2 doesn't depend on the answer.

## Capabilities

### New Capabilities

- `seed-organizer-blog-referral`: the landing page section that sends organizer visitors to Peace Love & Compost, with tagged links and a counted click.

### Modified Capabilities

None. `plc-tools-touchpoints` already covers the blog → organizer direction and stays as it is.

## Impact

- **Code:** `experiments/simple-seed-organizer/prototype/app/`
  - a new section component, placed in `components/LandingPage.tsx`
  - `lib/analytics-events.ts` and `lib/analytics.ts` for the click event
  - The older static page in `experiments/simple-seed-organizer/landing/` isn't what the domain serves, and stays untouched.
- **Where it was checked (2026-12-23):** simpleseedorganizer.app answers 200 from the Vercel project `simple-seed-organizer`, production deployment of commit `d81ffdf` (2026-12-06).
- **Deploys are manual:** `vercel.json` turns off automatic Git deployments, so merging won't publish the section. Going live needs a deploy with Katy's yes. That deploy also carries one merged fix that isn't live yet (`f3da79d`, the `experiment_slug` label on page views).
- **Search value:** the landing page's content loads in the browser. The HTML the server sends holds only the header and a loading spinner, so search engines may see the blog links late or not at all. Fixing that is outside this change, but it matters if part 3 leans on search.
- **Risk:** a link out of the page could cost signups. With 8 sessions and no `sign_up` events in the 16 days measured, there is little to lose, and signups are no longer the goal.

## Figma round

**Not drawn yet.** The Notion decision of 2026-12-23 sets the order: proposal, then Figma, with a stop for Katy's approval after each. The schema normally asks for a first round alongside the proposal, so this proposal's scope stays provisional until that round is approved.

Next, once this is approved: a design file titled `seed-organizer-plc-pivot`, page `02 Proposed`, auto layout only, showing the section in place at desktop and phone widths. Later rounds each get a new page and carry forward any edits Katy makes by hand.

## Optional links

- PRD: `experiments/simple-seed-organizer/docs/PRD.md`
- Experiment directory: `experiments/simple-seed-organizer/`
- Notion: [Simple Seed Organizer](https://app.notion.com/p/399b908d7b378066856ee828e8301f9f) (status and pivot decision) and [Keyword strategy](https://app.notion.com/p/415b908d7b37815ba674e30754d186b5)
- Blog → organizer work: `openspec/changes/archive/2026-12-06-plc-gardening-tools/`
- Current landing design: [Simple Seed Organizer Figma file](https://www.figma.com/design/S8YJQugvMmn5jaRqwFM5XO/Simple-Seed-Organizer?node-id=18-2709), node `18:2709`
