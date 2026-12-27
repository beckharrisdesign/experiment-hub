These are the steps for **Release 1, account first, then payment**. Release 2 gets its own section here after its Figma round. Katy approved this list on 2026-12-27 (UX D4).

**What approval starts:** sections 2 to 4, on this change's branch and draft pull request. Merging (5.1) and going live (5.5) are each a separate yes.

## 1. User outcomes (from spec scenarios)

A box is checked only after the outcome is confirmed on the live site or in Stripe's test mode, with the date and what was checked. From the [payment spec](specs/seed-organizer-account-first/spec.md).

**Paying starts from an account**

- [ ] 1.1 A visitor without an account who picks Home Garden, on the landing page or on Pricing, reaches the sign-up form, and no payment page opens
- [ ] 1.2 Nobody can open a payment page without signing in, from the page or in any other way, and nothing is made in Stripe
- [ ] 1.3 Someone on the free plan can press Upgrade and get the Home Garden payment page, at the price shown, with their account's email filled in

**A payment always reaches the account that made it**

- [ ] 1.4 Someone who pays sees Home Garden when they come back, even if Stripe's message hasn't arrived
- [ ] 1.5 A paid plan that fails to save is tried again by Stripe until it's saved
- [ ] 1.6 Someone already on Home Garden can't pay for it twice, and reaches the page to manage the plan they have

**Plan and billing come from the account's own record**

- [ ] 1.7 Profile and Manage subscription show the plan, receipts and billing page saved for that account
- [ ] 1.8 Everyone who already pays and has an account still has Home Garden after the switch

## 2. Prototype shell

The app already exists. Run it from `experiments/simple-seed-organizer/prototype/app` with `npm run dev` (port 3009). Installs run from the repo root with `pnpm install --frozen-lockfile`.

- [x] 2.1 Install the packages the repo already lists, with no new ones, and run the app's tests, lint and build before any edit, so later failures are ours
  - 2026-12-27, PR #794: 419 tests pass, lint has 0 errors, the build passes. No new packages.
- [x] 2.2 Make a stand-in for Stripe and for the `subscriptions` table that the tests share. It can answer late, fail, and repeat a message
  - 2026-12-27, PR #794: `lib/test-support/fake-billing.ts`.
- [~] 2.3 Save "before" captures at 390 and 1440px: landing page prices, Pricing (no account, free plan, paid plan) and Profile's Subscription box (free plan, paid plan)
  - 2026-12-27, PR #794: This build machine has no browser, so there are no pictures. Saved what each page draws, as HTML, from the untouched app instead.

## 3. Implementation

For 3.1 to 3.7, write the test first and see it fail. Tests go in `lib/`, where the pull request checks already look.

**Saving and reading a plan**

- [x] 3.1 `lib/subscriptions.ts`: one function that asks Stripe for a customer's subscriptions as they are now and saves the right one to the account's row. Test repeats, wrong order, a canceled duplicate, an unknown price and a failed save (→ 1.4, 1.5, 1.8)
  - 2026-12-27, PR #794: 16 tests, written first.
- [x] 3.2 `lib/tier.ts`: read the plan from the account's row only. Remove the search by email here and in the six routes that pass one. A failed read is an error, not the free plan (→ 1.7, 1.8)
  - 2026-12-27, PR #794: Also covers a row that can't be read. Test written first.

**Paying**

- [x] 3.3 `/api/stripe/checkout`: refuse anyone not signed in before calling Stripe, and take the account, email and price from the server (→ 1.2, 1.3)
  - 2026-12-27, PR #794: `getUpgradeUrl` in `lib/subscriptions.ts`. Tests written first.
- [x] 3.4 In the same route: save one Stripe customer per account, send people who already have a plan to their billing page, reuse a payment page that's still open, and open only one when Upgrade is pressed twice at once (→ 1.6)
  - 2026-12-27, PR #794: Same function. An open payment page with an old price is closed before a new one opens.
- [x] 3.5 `/api/stripe/return`: check that the payment is complete and belongs to the signed-in account, save the plan, then open `/`. Test Stripe not answering, someone else's payment, and no sign-in (→ 1.4)
  - 2026-12-27, PR #794: Test written first.
- [x] 3.6 `/api/stripe/webhook`: save through 3.1 and answer 500 when a save fails. A payment with no account is logged and answered with 200 (→ 1.5)
  - 2026-12-27, PR #794: Test written first.
- [x] 3.7 `/api/stripe/portal` and `/api/stripe/subscription`: use the customer saved on the account's row. The browser no longer sends or receives a customer ID (→ 1.7)
  - 2026-12-27, PR #794: Test written first.

**Pages**

- [x] 3.8 Landing page: both plan buttons say "Get started" and lead to the sign-up form. Remove the checkout code from `LandingPage.tsx` and `LandingPricingSection.tsx` (→ 1.1)
  - 2026-12-27, PR #794: Test written first, `components/account-first.test.tsx`.
- [x] 3.9 Pricing and Profile: work without a customer ID, and show the existing billing message when a plan can't be read. Someone who opened a payment page but never paid still sees Upgrade (→ 1.7)
  - 2026-12-27, PR #794: Profile also stops naming a plan in About you and Usage when it can't be read.
- [x] 3.10 Backing out of paying returns to Pricing
  - 2026-12-27, PR #794: Set in `getUpgradeUrl`.
- [x] 3.11 `STRIPE_SETUP.md`: describe the new steps, and how to test without the live database
  - 2026-12-27, PR #794: Sections 5 to 7.

## 4. QA

- [x] 4.1 Automated: one test for each of 1.1 to 1.8, then all app tests, lint and build
  - 2026-12-27, PR #794: 482 tests pass, 63 of them new, lint has 0 errors, the build passes.
- [~] 4.2 Browser walkthrough on the built app with the stand-in from 2.2: no account, free plan, paying, backing out, coming back and already paying, at 390 and 1440px
  - 2026-12-27, PR #794: Every step passes over HTTP against the built app, with the real Stripe library talking to the stand-in: 21 checks. **Not done:** seeing it in a browser. That joins 5.2.
- [~] 4.3 Compare with the 2.3 captures. The only difference is the landing page's Home Garden button
  - 2026-12-27, PR #794: Compared as HTML, 6 page states: the landing page's Home Garden button is the only difference. **Not done:** comparing pictures. That joins 5.2.
- [x] 4.4 Read the whole diff once more for anything that trusts the browser or could reach live Stripe
  - 2026-12-27, PR #794: Nothing a browser sends is used for the account, email, price or customer. Every test runs without a network call to Stripe.
- [ ] 4.5 Push to the draft pull request, list what was and wasn't tested, and log 5.2 and 5.3 for Katy in Notion

## 5. Merging and going live, only with Katy's yes

- [ ] 5.1 Katy reviews and merges the pull request. Merging doesn't publish the site
- [ ] 5.2 **With Katy:** one full run in a browser, in Stripe's test mode: pay with a test card, come back, manage, cancel, and pay again (→ 1.3 to 1.7). Look at the landing page, Pricing and Profile on a phone and a computer too. It needs Stripe's test keys and a test database, never the live one
- [ ] 5.3 **Katy:** look at live Stripe for anyone who paid without an account, the cancel setting, and that the webhook is on. Already in her Notion tasks
- [ ] 5.4 Check that every paying account has its plan saved, and that the live app has its server key for the database. Fix any gap first, one at a time, on Katy's yes (→ 1.8)
- [ ] 5.5 Publish after a separate yes from Katy. Write down the version before it, to go back to
- [ ] 5.6 On the live site, confirm 1.1, 1.2, 1.7 and 1.8 without paying
- [ ] 5.7 A day later, look again for payments made from pages that were already open

## Not in these tasks

- **Release 2:** the two separate forms, the joined path from picking a plan to paying, and the other landing page fixes. Its Figma round comes first.
- **A thank-you message after paying.** It needs new wording, so it belongs in that round.
- **The real logo**, which [PR #793](https://github.com/beckharrisdesign/experiment-hub/pull/793) adds once these fixes are live.
