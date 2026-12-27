## Context

Release 1 makes people create an account before they pay. Katy approved the [payment spec](specs/seed-organizer-account-first/spec.md) on 2026-12-27 (UX D2). She approved this note the same day (UX D3). It covers Release 1 only. Release 2 gets its own section here after its Figma round.

Four facts about the app shape it:

- **Checkout already knows who is signed in**, but doesn't require it.
- **The plan is saved in one place**, the `subscriptions` table, with one row per account. Stripe's message (the webhook) writes that row.
- **Nothing happens when someone comes back from paying.** They land on `/?checkout=success`, and the app doesn't read it.
- **`/` shows the landing page or the seed list**, depending on who is signed in. So the landing page's prices are only ever seen by people who aren't.

## Goals / Non-Goals

**Goals:**

- All 8 scenarios in the payment spec pass.
- No new screen, no new wording and no database change.

**Non-Goals:**

- A thank-you message after paying. The app has none today, and new wording belongs in Release 2's Figma round.
- One joined path from picking a plan to paying. That's Release 2.
- Prices, limits, or anything already in Stripe.

## User flow / IA

| Who                                     | Presses                                | Then                                                                                                                         |
| --------------------------------------- | -------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| No account                              | **Get started** on Home Garden         | The sign-up form on the landing page. To pay, they then choose Upgrade on Pricing                                            |
| Signed in, free plan                    | **Upgrade** on Pricing                 | Stripe's payment page, with their email filled in. After paying, the app confirms it with Stripe, then opens their seed list |
| Signed in, backs out of paying          | Stripe's back link                     | **Pricing.** Today this goes to `/#pricing`, which shows a signed-in person their seed list instead                          |
| Already paying, or their renewal failed | **Upgrade**, for example in an old tab | Stripe's billing page for the plan they have, never a second payment                                                         |
| Already paying                          | **Manage subscription** in Profile     | Stripe's billing page, as today                                                                                              |

## Visual design / Figma

One button label changes, on a card that both pages share. Today's landing page and the approved wording are already drawn, so no new round was made.

| Item                | Value                                                                                                                                                                                                                                |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Primary file URL    | [`seed-organizer-plc-pivot`](https://www.figma.com/design/Vqr6VBy0O2D30LnymVIIC9)                                                                                                                                                    |
| As-is frame(s)      | Page `02.6`, landing page prices with "Subscribe": [`28:126`](https://www.figma.com/design/Vqr6VBy0O2D30LnymVIIC9?node-id=28-126). This is what's live                                                                               |
| Proposed frame(s)   | Page `02.8`, the same two cards with "Get started" on both: desktop [`45:15`](https://www.figma.com/design/Vqr6VBy0O2D30LnymVIIC9?node-id=45-15), phone [`45:76`](https://www.figma.com/design/Vqr6VBy0O2D30LnymVIIC9?node-id=45-76) |
| Libraries / version | `@beckharrisdesign/mvds` 0.7.0. The button and card are already MVDS                                                                                                                                                                 |
| Code Connect        | None                                                                                                                                                                                                                                 |
| Breakpoints         | S 480 / L 1024, unchanged                                                                                                                                                                                                            |
| Status              | `02.8` approved by Katy 2026-12-23 for Pricing. Approved for the landing page with this document, 2026-12-27 (UX D3)                                                                                                                 |

Release 2's round goes in a new file named `simple-seed-ux-fixes`, as the proposal says.

## Decisions

1. **The server decides everything about a payment.**
   - `/api/stripe/checkout` answers 401 to anyone not signed in, before it calls Stripe.
   - The account, its email and the Home Garden price come from the server. Anything the browser sends is ignored.
   - `LandingPage` and `LandingPricingSection` lose their checkout code. Both plan buttons link to `#signup`.
2. **Each account gets one Stripe customer, saved before the first payment page opens.**
   - Its ID goes in the account's `subscriptions` row with the status `free`, a value the table already allows for.
   - Stripe fills in that customer's email and locks it. If the customer was deleted in Stripe, the app makes a new one.
   - _Not chosen:_ letting Stripe make a customer at payment, as today. Until its message arrives, the app couldn't tell that someone had just paid.
3. **Nobody pays twice, checked with Stripe when Upgrade is pressed.**
   - A plan that is active, on trial, past due, unpaid or paused opens the billing page instead.
   - A payment page still open from earlier is reused, so two tabs lead to one payment.
   - Two presses at the same moment share one request key, so Stripe opens one page.
4. **One function saves a plan, `lib/subscriptions.ts`.** The return from paying and the webhook both use it.
   - It asks Stripe for the customer's subscriptions as they are now, instead of trusting the copy inside a message. Stripe can send messages late, twice or out of order, and running this again does no harm.
   - If a customer has more than one, it keeps the active one. So canceling a duplicate can't drop a paying account to free.
   - A price it doesn't recognize is logged and leaves the saved plan alone.
5. **Coming back from paying is its own step, `/api/stripe/return`.**
   - Stripe sends people there with the payment's ID. The app checks that the payment is complete and belongs to the signed-in account, saves the plan, then opens `/`.
   - If Stripe can't be reached at that moment, `/` opens anyway and the webhook saves the plan when it arrives.
   - Someone else's payment ID, or no sign-in, saves nothing and opens `/`.
6. **The webhook reports a failed save.** It answers 500, so Stripe sends the message again, for [up to three days](https://docs.stripe.com/webhooks). A completed payment with no account is logged and answered with 200, because trying again can't fix it.
7. **Plan, receipts and billing read only the account's row.**
   - The search by email in `lib/tier.ts` goes away. An account's ID never changes, and an email can.
   - The billing page opens for the customer saved on the row. The browser no longer sends or receives a customer ID.
   - Manage subscription shows once an account has had a plan. Someone who only opened a payment page still sees Upgrade.
8. **A plan that can't be read is an error, not the free plan.** AI limits then stop with an error instead of using the free plan's limit. Profile and Pricing show the message they already use for billing: "I'm having trouble reaching billing right now. Try reloading the page or waiting a few minutes."

## Data

No migration. Rows are written only by the server, as today. Existing rows already hold what this needs.

## How it's tested

- **Automated:** one test per scenario against a stand-in for Stripe, plus the cases above: late, repeated and out-of-order messages, two presses at once, someone else's payment ID, and a failed save.
- **By hand, in Stripe's test mode:** pay, come back, cancel, and pay again. This needs the app running locally with Stripe's test keys and a test database, never the live one.
- **Setup guide:** `STRIPE_SETUP.md` still describes Subscribe on the landing page, so it changes in the same pull request.

## Going live

1. Katy looks at live Stripe: subscriptions, the cancel setting, and that the webhook is on and receives its three messages.
2. Anyone paying whose plan isn't on their account gets it saved there first, one by one, on Katy's yes.
3. Check that the live app has its server key for the database. Checkout needs it now, and the webhook already does.
4. Publish on Katy's yes. Merging doesn't publish.
5. A day later, look again for payments made from pages that were already open.

**To undo it:** publish the previous version. The rows still work with it.

## Risks / Trade-offs

- **Paying takes one more step** for someone new, until Release 2 joins the path → accepted in the proposal. Sign-ups and sales are no longer the goal.
- **A landing page left open since before the switch** still says Subscribe. It opens no payment and shows today's "having trouble starting checkout" message → a reload fixes it.
- **Stripe will hold a few customers who never pay**, one for each person who opens a payment page and leaves → no charge, no email, and only once per account.
- **Upgrade makes a few more calls to Stripe** before the page opens → the button already says "Redirecting…".
