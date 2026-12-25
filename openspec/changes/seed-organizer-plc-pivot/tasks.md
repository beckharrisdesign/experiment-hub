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

- [x] 2.1 Save "before" captures of the signed-in screens at 390 and 1440px, with a test account: seed list, seed details, add, import and profile, including hover, open and error states
  - 2026-12-23, PR #790: Saved at 390 and 1440px from the untouched app, signed in against a stand-in database that holds sample seeds.
- [x] 2.2 Open the MVDS issues: one for each of the six gaps, plus one for the Figma library (→ 1.13)
  - 2026-12-23, PR #790: beckharrisdesign/mvds #159 to #165.
- [x] 2.3 Draw the signed-out pricing page on a new Figma page, `02.8`: no "Current plan", both buttons "Get started", and the plan named "Stash Starter". Every other frame on 02.7 stands
  - 2026-12-23, PR #790: Figma page `02.8`, desktop `45:15` and phone `45:76`.
- [x] 2.4 Get the pictures: 12 month covers, the seed life picture and the hero painting. Needs peaceloveandcompost.com allowed in the session's network, or the files from Katy
  - 2026-12-23, PR #790: 14 pictures in `public/plc/`, taken from the blog. July is the basil crop.
- [x] 2.5 Install `@beckharrisdesign/mvds` at exactly 0.7.0 in the app, and import its stylesheet in `app/globals.css`
  - 2026-12-23, PR #790: Pinned to 0.7.0 in `package.json`; the lockfile installs unchanged with pnpm 10.33.0.
- [x] 2.6 Add the hold block to `app/globals.css`, then compare signed-in screens with the 2.1 captures. Nothing may change. Stop here if anything does
  - 2026-12-23, PR #790: 1 of 3,408 measured states differed, and that same one differs between two runs of the untouched app.
- [x] 2.7 Add `app/plc-theme.css` with the blog's token values, and load Fraunces through `next/font`
  - 2026-12-23, PR #790: `app/plc-theme.css`; Fraunces loads in `app/layout.tsx`.

## 3. Implementation

For the logic in 3.1 to 3.4, write the test first and see it fail.

**Blog links and month card**

- [x] 3.1 Blog link helper that adds the three tags for `landing` or `footer` (→ 1.6)
  - 2026-12-23, PR #790: `lib/blog-links.ts`, test written first.
- [x] 3.2 `lib/plc-guides.ts` with 12 months of title, text, link, picture and alt text, and the current month in `America/Chicago`. Test all 12 months and both sides of midnight on the first (→ 1.4, 1.5)
  - 2026-12-23, PR #790: `lib/plc-guides.ts`, test written first.
- [x] 3.3 Add `blog_click` to the event list and a `trackBlogClick` helper that names the link, plus the month for a month guide. Test that one click sends one event, and that nothing breaks when analytics is missing (→ 1.7, 1.8)
  - 2026-12-23, PR #790: `trackBlogClick` in `lib/analytics.ts`, test written first.
- [x] 3.4 `AppShell` chooses the look by page: PL&C on the six signed-out addresses for everyone, and on `/` when no one is signed in. Test each address, signed in and out
  - 2026-12-23, PR #790: `lib/look.ts` and `components/AppShell.tsx`, test written first.

**Pages, built from MVDS to the approved frames**

- [x] 3.5 Header and footer: "by Peace Love & Compost", section links that work from every page, and the tagged blog link in the footer (→ 1.6, 1.9)
  - 2026-12-23, PR #790: `PlcHeader` and `LandingFooter`. Section links checked from Privacy and Sign in.
- [x] 3.6 Landing page: hero, features, pricing, problem and signup on the shared 12-column grid (→ 1.9, 1.10)
  - 2026-12-23, PR #790: `Landing*` components. Built page is 3,777px tall at 1440, against 3,789 in the frame.
- [x] 3.7 The blog section, with Katy's copy exactly as approved (→ 1.1, 1.2, 1.3)
  - 2026-12-23, PR #790: `LandingBlogSection.tsx`.
- [x] 3.8 Sign-in and both password pages, with the same steps and messages as today (→ 1.12)
  - 2026-12-23, PR #790: `app/login`, `app/forgot-password`, `app/reset-password`.
- [x] 3.9 Pricing: the signed-out wording from 2.3. Signed-in visitors keep "Current plan" and their upgrade and downgrade buttons. The plan's stored name stays "Seed Stash Starter", because billing and limits depend on it
  - 2026-12-23, PR #790: `app/pricing`, checked signed out, on the free plan and on the paid plan.
- [x] 3.10 Privacy and Terms on the shared template, with the legal text unchanged
  - 2026-12-23, PR #790: `LegalPage`. The words of both pages match the earlier version exactly.
- [x] 3.11 Let people pinch to zoom, and match the browser bar color to the new header (→ 1.11)
  - 2026-12-23, PR #790: `app/layout.tsx`.
- [x] 3.12 Clear out old styles from the signed-out files: no typed-in colors, fonts or corners, no Inter, and no greens outside the logo. Add a test that fails if they return (→ 1.9)
  - 2026-12-23, PR #790: `lib/plc-look.guard.test.ts`.

## 4. QA

**Before the pull request is ready for review**

- [x] 4.1 Automated: app tests, lint and build, plus the hub's analytics event test
  - 2026-12-23, PR #790: 419 app tests, 39 hub analytics tests, build passes, lint has 0 errors.
- [x] 4.2 Browser check of all signed-out pages at 390, 1024 and 1440px: WCAG AA contrast, full keyboard pass, and the width of every element measured, because the page hides sideways scroll (→ 1.11)
  - 2026-12-23, PR #790: 8 page states at 3 widths, all pass. Lowest text contrast 11.4:1, lowest focus outline 3.06:1, nothing wider than the screen, every link and field reachable by keyboard. Checked by script in Chromium; not tried with a screen reader.
- [x] 4.3 Compare signed-in screens with the 2.1 captures again, including hover and open states
  - 2026-12-23, PR #790: One deliberate difference on all 16 screens: `body` now clips sideways overflow instead of hiding it, so the new header can stay in place on scroll. Otherwise only the one state that also varies in the untouched app.
- [~] 4.4 Manual walkthrough on a test account: read the page, open each blog link, sign up, sign out, sign in, reset the password, open Pricing signed in and out
  - 2026-12-23, PR #790: Every step passes in a scripted browser against a stand-in database, with blog pages and billing answers faked. Remaining: the same walk on a real test account, including the emailed reset link.
- [x] 4.5 Set the date to each month in turn and check the card's text, picture and link
  - 2026-12-23, PR #790: All 12 months, plus both sides of midnight Central on January 1 from two other time zones.
- [x] 4.6 Place captures of the built pages beside the approved frames in Figma, and list any mismatch for Katy
  - 2026-12-23, PR #790: Figma page `03`, `54:5`. Mismatches: July has a photo without a painted title; "Page not found" was never drawn and keeps the old look.

**Going live, only with Katy's yes**

- [ ] 4.7 Katy reviews and merges the pull request. Merging doesn't publish the site
- [x] 4.8 Deploy after a separate yes from Katy. The deploy also carries the merged `experiment_slug` fix (`f3da79d`)
  - 2026-12-23: Katy said "just deploy it already". Deployed from this branch at `7c3ee3af`, before the merge, as `dpl_HgxKHYFq82S7fLG3r9tbLLqYnUe6`. simpleseedorganizer.app points to it, and `/`, `/login` and `/pricing` return 200. To roll back: `dpl_4d47aQeb9JSjNDzK5f9jTYSdknMx`.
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
