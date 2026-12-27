## Outcomes

- **Who:** Gardeners who want Home Garden, with or without an account today.
- **Job:** Pay once, from their own account, and have the plan right away.
- **Done when:** Nobody can pay before they have an account, and every payment ends up as a plan on the account that made it.
- **Not doing:** Splitting Create account from Sign in, new wording beyond one button, prices, limits, or any change to an existing order, product or customer in Stripe.

**This spec covers Release 1 only.** Release 2 adds the two forms and the joined-up path to pay to this same capability, as its own section, after the landing page's Figma round.

**Design:** no new screen. The one visible change is a button that already exists on Pricing: "Get started", approved by Katy on 2026-12-23 (`seed-organizer-plc-pivot`, round 02.8).

## What changes for people

| Who                             | Today                                        | After Release 1                                         |
| ------------------------------- | -------------------------------------------- | ------------------------------------------------------- |
| No account, on the landing page | Home Garden says Subscribe and opens payment | Home Garden says Get started and opens the sign-up form |
| No account, on Pricing          | Get started opens the sign-up form           | The same                                                |
| Signed in on the free plan      | Upgrades from Pricing                        | The same, and the plan is there when they come back     |
| Already paying                  | Keeps the plan and manages it from Profile   | The same                                                |

## ADDED Requirements

### Requirement: Paying starts from an account

Someone without an account is asked to make one before they see a payment page.

**Fails until:** a test that asks for checkout without signing in is refused, and the landing page has no Subscribe button.

Checkout SHALL open only for someone who is signed in, and every plan button shown to a visitor without an account SHALL lead to the sign-up form.

#### Scenario: A visitor without an account picks Home Garden

- **WHEN** a visitor who isn't signed in presses the Home Garden button on the landing page or on Pricing
- **THEN** they SHALL reach the sign-up form, and no payment page SHALL open

#### Scenario: Checkout refuses anyone who isn't signed in

- **WHEN** checkout is requested without a signed-in account, from the page or in any other way
- **THEN** it SHALL be refused, and nothing SHALL be created in Stripe

#### Scenario: Someone signed in can still upgrade

- **WHEN** someone on the free plan presses Upgrade on Pricing
- **THEN** the payment page SHALL open for Home Garden at the price shown, with their account's email filled in

### Requirement: A payment always reaches the account that made it

After paying, people have what they paid for, even if a message from Stripe is late or fails.

**Fails until:** tests show the plan saved for the right account when Stripe's message arrives, when it's late, and when the first save fails.

Each checkout SHALL carry the signed-in account, its email and the Home Garden plan as set by the server, never by the browser, and a completed payment SHALL be saved to that account.

#### Scenario: The plan is there when they come back

- **WHEN** someone finishes paying and returns to the organizer before Stripe's message has arrived
- **THEN** the organizer SHALL confirm the payment with Stripe for that account, and show Home Garden

#### Scenario: A failed save is tried again

- **WHEN** Stripe reports a completed payment and saving it fails
- **THEN** the organizer SHALL report the failure to Stripe, so Stripe sends it again

#### Scenario: Nobody pays twice for the same plan

- **WHEN** someone already on Home Garden asks for checkout again
- **THEN** a second subscription SHALL NOT start, and they SHALL be sent to manage the one they have

### Requirement: Plan and billing come from the account's own record

Each person sees their own plan, receipts and billing page, and nobody else's.

**Fails until:** tests show that plan, receipts and the billing page all come from the signed-in account's saved record.

Plan, receipts and the billing page SHALL be looked up from the record saved for the signed-in account, and from nothing else.

#### Scenario: Profile shows the account's own billing

- **WHEN** someone signed in opens Profile or presses Manage subscription
- **THEN** the plan, receipts and billing page SHALL be the ones saved for that account

#### Scenario: People who already pay keep their plan

- **WHEN** Release 1 goes live
- **THEN** everyone with an active Home Garden subscription and an account SHALL still have Home Garden

## Before it goes live

- **Katy looks at live Stripe first.** She checks for anyone who paid without an account, or whose plan isn't saved on their account yet. Each of those needs their plan saved before the switch, or they'd drop to the free plan.
- **Payment pages opened before the switch** can still be paid for up to 24 hours. Live Stripe gets one more look a day after launch.
- **Testing** uses Stripe's test mode only. No live card, and no change to live orders, products or customers.
