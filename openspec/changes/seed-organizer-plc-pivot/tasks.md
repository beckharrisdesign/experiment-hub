## 1. User outcomes (from spec scenarios)

A box is checked only after the outcome is confirmed on the live site, with the date and what was checked.

**Blog section** ([spec](specs/seed-organizer-blog-referral/spec.md))

- [ ] 1.1 A visitor sees the blog section before signing up: "I write about gardening, too.", "Visit the blog" and two article cards sit between "Stop struggling with your seed collection." and the signup form
- [ ] 1.2 The section says the same thing on a phone: at 390px the copy matches desktop, with the month card above the seed life card
- [ ] 1.3 Each link opens the right blog page: the home page, this month's planting guide and "How long do seeds last"
- [ ] 1.4 The card changes on the first of the month: on January 1, Central time, it shows January's guide with no edit or deploy
- [ ] 1.5 Every month leads to a real guide: all 12 links open that month's live guide, including July
- [ ] 1.6 The blog can tell where the reader came from: PL&C's analytics records source `simple-seed`, medium `referral`, and campaign `landing` or `footer`
- [ ] 1.7 Katy can compare the links: each click records one `blog_click` that names the link and carries the visitor or internal label
- [ ] 1.8 A blocked tracker never blocks the link: with analytics blocked, every blog link still opens

**Look and feel** ([spec](specs/simple-seed-organizer-design-system/spec.md))

- [ ] 1.9 A blog reader recognizes the organizer: every signed-out page has the blog's colors, Fraunces, square corners and "by Peace Love & Compost" in the header
- [ ] 1.10 Columns line up down the landing page: at 1440px every section sits on the same 12 columns with 24px gaps, in the approved layouts
- [ ] 1.11 Signed-out pages are readable and usable for everyone: at 390, 1024 and 1440px they meet WCAG AA contrast, work by keyboard with visible focus, and never scroll sideways
- [ ] 1.12 Signing up and signing in still work: creating an account, signing in and resetting a password work as before, and a new account counts as a `sign_up`
- [ ] 1.13 MVDS gaps stay MVDS work: each gap has an MVDS issue, and the organizer shows the MVDS default
- [ ] 1.14 The look holds after signing in: the seed list, seed details, add, import and profile screens match the signed-out pages (round two, section 5)
- [ ] 1.15 Seed ages stay easy to tell apart: each age has a label as well as a color, at WCAG AA contrast (round two, section 5)

## 2. Prototype shell

The app already exists, so this section adds what the build stands on. Run it from `experiments/simple-seed-organizer/prototype/app` with `npm run dev` (port 3009). Installs run from the repo root with `pnpm install`.

- [ ] 2.1 Save "before" captures of the signed-in screens at 390 and 1440px, with a test account: seed list, seed details, add, import and profile, including hover, open and error states
- [ ] 2.2 Open the MVDS issues: one for each of the six gaps, plus one for the Figma library (→ 1.13)
- [ ] 2.3 Draw the signed-out pricing page on a new Figma page, `02.8`: no "Current plan", both buttons "Get started", and the plan named "Stash Starter". Every other frame on 02.7 stands
- [ ] 2.4 Get the pictures: 12 month covers, the seed life picture and the hero painting. Needs peaceloveandcompost.com allowed in the session's network, or the files from Katy
- [ ] 2.5 Install `@beckharrisdesign/mvds` at exactly 0.7.0 in the app, and import its stylesheet in `app/globals.css`
- [ ] 2.6 Add the hold block to `app/globals.css`, then compare signed-in screens with the 2.1 captures. Nothing may change. Stop here if anything does
- [ ] 2.7 Add `app/plc-theme.css` with the blog's token values, and load Fraunces through `next/font`

## 3. Implementation

For the logic in 3.1 to 3.4, write the test first and see it fail.

**Blog links and month card**

- [ ] 3.1 Blog link helper that adds the three tags for `landing` or `footer` (→ 1.6)
- [ ] 3.2 `lib/plc-guides.ts` with 12 months of title, text, link, picture and alt text, and the current month in `America/Chicago`. Test all 12 months and both sides of midnight on the first (→ 1.4, 1.5)
- [ ] 3.3 Add `blog_click` to the event list and a `trackBlogClick` helper that names the link, plus the month for a month guide. Test that one click sends one event, and that nothing breaks when analytics is missing (→ 1.7, 1.8)
- [ ] 3.4 `AppShell` chooses the look by page: PL&C on the six signed-out addresses for everyone, and on `/` when no one is signed in. Test each address, signed in and out

**Pages, built from MVDS to the approved frames**

- [ ] 3.5 Header and footer: "by Peace Love & Compost", section links that work from every page, and the tagged blog link in the footer (→ 1.6, 1.9)
- [ ] 3.6 Landing page: hero, features, pricing, problem and signup on the shared 12-column grid (→ 1.9, 1.10)
- [ ] 3.7 The blog section, with Katy's copy exactly as approved (→ 1.1, 1.2, 1.3)
- [ ] 3.8 Sign-in and both password pages, with the same steps and messages as today (→ 1.12)
- [ ] 3.9 Pricing: the signed-out wording from 2.3. Signed-in visitors keep "Current plan" and their upgrade and downgrade buttons. The plan's stored name stays "Seed Stash Starter", because billing and limits depend on it
- [ ] 3.10 Privacy and Terms on the shared template, with the legal text unchanged
- [ ] 3.11 Let people pinch to zoom, and match the browser bar color to the new header (→ 1.11)
- [ ] 3.12 Clear out old styles from the signed-out files: no typed-in colors, fonts or corners, no Inter, and no greens outside the logo. Add a test that fails if they return (→ 1.9)

## 4. QA

**Before the pull request is ready for review**

- [ ] 4.1 Automated: app tests, lint and build, plus the hub's analytics event test
- [ ] 4.2 Browser check of all signed-out pages at 390, 1024 and 1440px: WCAG AA contrast, full keyboard pass, and the width of every element measured, because the page hides sideways scroll (→ 1.11)
- [ ] 4.3 Compare signed-in screens with the 2.1 captures again, including hover and open states
- [ ] 4.4 Manual walkthrough on a test account: read the page, open each blog link, sign up, sign out, sign in, reset the password, open Pricing signed in and out
- [ ] 4.5 Set the date to each month in turn and check the card's text, picture and link
- [ ] 4.6 Place captures of the built pages beside the approved frames in Figma, and list any mismatch for Katy

**Going live, only with Katy's yes**

- [ ] 4.7 Katy reviews and merges the pull request. Merging doesn't publish the site
- [ ] 4.8 Deploy after a separate yes from Katy. The deploy also carries the merged `experiment_slug` fix (`f3da79d`)
- [ ] 4.9 Register `link` as a custom dimension in the organizer's Google Analytics, so clicks can be compared by link (→ 1.7)
- [ ] 4.10 On the live site, confirm 1.1 to 1.13 except 1.4. Click each blog link once and find the visit in both sites' analytics
- [ ] 4.11 Confirm 1.4 on the first day of the next month after launch
- [ ] 4.12 Update the experiment's status in the Notion BHD Labs Database, with Katy's yes

## 5. Round two: the signed-in app

Starts after round one is live. Nothing here is built until Katy approves its Figma round.

- [ ] 5.1 Draw the signed-in screens on a new Figma page: seed list, seed details, add, import and profile, at phone and desktop widths
- [ ] 5.2 Katy approves the round, and `design.md` gains its decisions
- [ ] 5.3 Write the build tasks here, including deleting the hold block (→ 1.14, 1.15)

## Not in these tasks

- **The organizer's address.** It gets its own spec after Katy decides.
- **The organizer as a content source.** Direction only until Katy picks what it includes.
