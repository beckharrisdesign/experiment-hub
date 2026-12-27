## Human anchor

> write a proposal to get the real logo for simple seed organizer into the landing page after we do the ux review work

> Yes, write it

— Katy, 2026-12-27. The second line answered: "Should I write the proposal for building those 22 UX fixes next? It would work from the fixed landing page, and stop for your approval before any code."

## Outcomes

- **Who:** Gardeners who open simpleseedorganizer.app without an account, many of them arriving from the Peace Love & Compost (PL&C) blog.
- **Job:** See what the app does, know what each plan really gives them, and get in without a surprise.
- **Done when:**
  - Nobody can pay before they have an account, and every paid plan belongs to one.
  - The first screen shows the real seed list and says it's free.
  - Creating an account and signing in are two separate forms, and a mistyped email never opens a second account.
  - Everything the page says about plans, AI and canceling matches what the app does.
  - The blog section still sends readers to PL&C, and clicks are still counted.
- **Not doing:**
  - The real logo. `simple-seed-real-logo` ([PR #793](https://github.com/beckharrisdesign/experiment-hub/pull/793)) owns it and starts once these fixes are live. The header and footer keep the current sprout until then.
  - The signed-in app's new look (round two of `seed-organizer-plc-pivot`).
  - Prices, plan limits, or any existing order, product or customer in Stripe.
  - New ads, a new address, or the experiment's status, which lives in Notion.

## Why

A UX review of the live landing page on 2026-12-27 found 22 things to fix. One is about money: the landing page can start a payment for someone who has no account.

**How the fixes fit the pivot.** The organizer was sunset as a paid product and now trades readers with PL&C. It no longer has to win sign-ups. So this change favors the fixes that make the page honest and clear, and drops the one that would push the blog down (UX D1).

**The numbers are small.** From 2026-12-23 to 2026-12-27, Google Analytics shows 13 sessions, 1 blog click and no sign-ups. That isn't filtered for Katy's visits or our own checks.

## What changes

Two releases, so the payment fix doesn't wait for a design round.

### Release 1: account first, then payment

Ships by itself. It needs no new design, because the Pricing page already works this way for visitors with no account.

- **Today:** Subscribe on the landing page goes straight to checkout. If the buyer has no account, the payment isn't stored against one, so the plan they paid for may never reach them.
- **After:** with no account, the Home Garden button leads to the sign-up form, using the "Get started" wording Katy approved for Pricing on 2026-12-23. Checkout itself also refuses anyone who isn't signed in, and takes the plan and email from the account instead of from the browser.
- **For now:** someone who wants to pay creates an account, then upgrades from Pricing. Release 2 joins those into one path.

### Release 2: the rest, plus the joined-up path to pay

Twenty of the other 21 fixes. Number 9, moving the blog, was dropped in UX D1. It follows the fixed landing page in Figma, with the corrections below.

## The 22 fixes, matched to the code

Checked on `main` at `e813423`. None is finished. Number 1 is half built. Files are under `experiments/simple-seed-organizer/prototype/app/`, in `components/` unless a folder is named.

**Kinds:** _Copy_ changes words only. _Layout_ changes what's drawn. _App_ changes how something works.

| #   | Fix                                           | Where                                                                                                         | Today                                                                                | Kind   |
| --- | --------------------------------------------- | ------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ | ------ |
| 1   | Create the account first, then pay            | `app/api/stripe/checkout/route.ts`, `LandingPricingSection.tsx`, `LandingPage.tsx`, then `AuthForm.tsx`       | Half built: Pricing already asks for an account. The landing page and checkout don't | App    |
| 2   | Show a real seed list, not the painting       | `LandingHero.tsx`, one new picture per screen size                                                            | Shows `plc/seed-box.jpg`                                                             | Layout |
| 3   | Say what the AI does on the plan line         | `LandingPricingSection.tsx`, `app/pricing/page.tsx`                                                           | "10 AI packets/month"                                                                | Copy   |
| 4   | Split Create account and Sign in              | `AuthForm.tsx`, `LandingSignupSection.tsx`, `app/login/page.tsx`                                              | One form tries to sign in, then creates an account if that fails                     | App    |
| 5   | Say it renews yearly and how to cancel        | `PricingCard.tsx`, both plan pages                                                                            | Only Terms and the signed-in Profile say it                                          | Copy   |
| 6   | Create account in the phone header            | `PlcHeader.tsx`                                                                                               | Hidden below 768px                                                                   | Layout |
| 7   | Say packets keep depth and spacing            | `LandingFeaturesSection.tsx`                                                                                  | The app stores both. The page doesn't say so. Adds a fourth feature                  | Layout |
| 8   | "Create a free account" on the main button    | `LandingHero.tsx`                                                                                             | "Get started"                                                                        | Copy   |
| 9   | Move the blog below the form                  | `LandingPage.tsx`                                                                                             | Blog sits above the form. **It stays there, UX D1**                                  | Layout |
| 10  | Answer three questions under the plans        | New section on the landing page                                                                               | Nothing                                                                              | Layout |
| 11  | Say the packet year turns on Use-First        | `LandingFeaturesSection.tsx`                                                                                  | Not mentioned                                                                        | Copy   |
| 12  | Head the paid plan "Unlimited seed packets"   | Both plan pages                                                                                               | "Everything unlocked"                                                                | Copy   |
| 13  | Two names only: Create account, Sign in       | `PlcHeader.tsx`, `Header.tsx`, `LandingHero.tsx`, `AuthForm.tsx`, `LandingSignupSection.tsx`, both plan pages | Login, Sign in, Continue, Get started                                                | Copy   |
| 14  | Show the message under the box it's about     | `AuthForm.tsx`                                                                                                | The browser's own bubble. The MVDS `Field` already has an `error` line               | App    |
| 15  | Lighter examples, password rule stays in view | `AuthForm.tsx`, `app/plc-theme.css`                                                                           | Examples are as dark as typed text. The MVDS `Field` already has a `help` line       | Layout |
| 16  | 8 characters everywhere                       | `AuthForm.tsx`, `app/reset-password/page.tsx`, `lib/auth-actions.ts`                                          | The hint says 8. Three places accept 6                                               | App    |
| 17  | One "Enter your email and password"           | `LandingSignupSection.tsx`, `AuthForm.tsx`, `app/login/page.tsx`                                              | Appears twice on each page                                                           | Copy   |
| 18  | Open with finding any packet in seconds       | `LandingHero.tsx`                                                                                             | "Super simple seed inventory." and three "No" lines                                  | Copy   |
| 19  | Icons that match each problem                 | `LandingProblemSection.tsx`                                                                                   | Check mark, clock and dollar sign                                                    | Layout |
| 20  | Drop "Instant"                                | `LandingFeaturesSection.tsx`                                                                                  | "Instant Search"                                                                     | Copy   |
| 21  | Say who writes the blog                       | `LandingBlogSection.tsx`                                                                                      | "I write about gardening, too." See below                                            | Copy   |
| 22  | No heading ends on a single word              | Hero, plans and other section headings                                                                        | Headings wrap wherever they run out of room                                          | Layout |

**Totals:** 10 copy, 8 layout, 4 app. Only number 1 touches payment.

## Corrections to the drawn design

The fixed landing page says a few things the app doesn't do. The next Figma round carries these instead.

| #   | Drawn                                           | What the app does                                        | Use instead                                                |
| --- | ----------------------------------------------- | -------------------------------------------------------- | ---------------------------------------------------------- |
| 3   | AI fills in 10 packets a month from your photos | Counts photos, not packets. A front and a back use two   | AI reads 10 packet photos a month and fills in the details |
| 10  | Open your profile and choose Manage billing     | The Profile button is called Manage subscription         | Open your profile and choose Manage subscription           |
| 11  | Add the packet year                             | A new packet already has this year filled in             | Check the packet year                                      |
| 2   | A list where Zinnia and Basil say "Vegetable"   | The sample seeds were saved with the default type        | The same screen with the types set right                   |
| 9   | Drawn stand-ins for the two blog pictures       | The app already holds the painted covers for every month | Keep today's pictures. Nothing new to paint                |

- **Number 16 has a catch.** The 8-character rule applies when someone creates an account or picks a new password. Signing in must keep accepting older, shorter passwords, or those people get locked out.
- **Number 15 changes one shared color**, the quieter text color in `plc-theme.css`. The blog has no value for it. At 70% of the text color it stays readable at 5.9:1 on white and 5.4:1 on cream. Design settles the value.

## Fixes that change something Katy already approved

- **2, 8 and 18** replace the painting, button and opening words from the approved round 02.7.
- **21** would rewrite her own heading, "I write about gardening, too." She edited that line herself and said "Don't lose my copy edits." This proposal keeps it, and adds her name to the small line above: "From Katy at Peace Love & Compost".
- **9** would reverse an approved spec, which puts the blog just before the form. Katy kept the spec (UX D1).

## UX D1: where does the blog section go?

**Decided 2026-12-27: 1, above the form.** Katy: "UX 1". Her answer also approved this proposal. So number 9 isn't built, and the next Figma round moves the blog back above the form.

|                     | **1. Stays above the form** _(chosen)_                                    | **2. Moves below the form**                    |
| ------------------- | ------------------------------------------------------------------------- | ---------------------------------------------- |
| Helps               | Sending readers to the blog, which is the organizer's job since the pivot | Sign-ups, which stopped being the goal         |
| Costs               | Three links lead away just before the form                                | Fewer people scroll far enough to see the blog |
| In the fixed design | Needs one section moved back                                              | As drawn                                       |
| Approved spec       | No change                                                                 | `seed-organizer-blog-referral` changes         |

With the blog above, "Create a free account" on the first screen and Create account in the header still give anyone who wants an account a direct way in.

## Order of work

| Step                                                  | Waits for                                                       |
| ----------------------------------------------------- | --------------------------------------------------------------- |
| 1. This proposal                                      | Approved 2026-12-27, with UX D1                                 |
| 2. Payment spec, design note and tasks, one at a time | Step 1. Spec and design note approved 2026-12-27 (UX D2, UX D3) |
| 3. Release 1 built, merged and put live               | Step 2, then Katy's yes to go live                              |
| 4. Landing page spec                                  | Step 1                                                          |
| 5. Figma round and design.md                          | Step 4, and Katy's reaction to the fixed landing page           |
| 6. Tasks                                              | Step 5                                                          |
| 7. Release 2 built, merged and put live               | Step 6, then Katy's yes to go live                              |
| 8. `simple-seed-real-logo` starts its spec and design | Step 7                                                          |

- **One change, two pull requests in turn.** Release 1 lands in the pull request that holds this proposal. Release 2 opens the next one after it merges.
- **Merging doesn't publish.** Automatic deploys are off for this site, so each release goes live on its own yes.

## Figma round

**The fixed landing page counts as the first round, but not the final one.** It is a high fidelity prototype of all 22 fixes on desktop and phone, with four versions of the form. It lives in Katy's Simple Seed review file, on page `04 Fixed landing page` (`31:1005`), beside `03 Proposed changes` (`29:959`). Another task is still working in that file, so this change only reads it.

One more round is needed before the build, because:

- Katy hasn't reacted to it yet.
- It needs the corrections above, and the blog back above the form (UX D1).
- The tablet width, the Pricing page and the full Sign in page aren't drawn.

That round gets its own file, named `simple-seed-ux-fixes`. It starts from the fixed page as it stands then, keeps any edits Katy makes by hand, uses MVDS components with the PL&C tokens, and puts each new round on a new page.

## Only Katy can supply

- **Her reaction** to the fixed landing page.
- **A look at live Stripe** for anyone who paid without an account. It isn't connected here, so nobody has checked. Release 1 stops new cases but doesn't repair an old one.
- **One Stripe setting to confirm:** that customers can cancel from the billing page. The new copy promises it, and the code can't show it.
- **The 8-character minimum in Supabase**, so the server enforces what the form says. It's an account security setting.
- **A yes for each release** before it goes live.

Not needed: new paintings.

## Capabilities

### New Capabilities

- `seed-organizer-account-first`: creating an account and signing in as separate steps, and paying only from an account.
- `seed-organizer-landing-clarity`: what the signed-out landing page shows and promises, and that it matches the app.

### Modified Capabilities

- `seed-organizer-blog-referral`: the small line above the heading. Its position doesn't change.

## Impact

- **Code:** the files in the table, plus their tests. `components/LoginForm.tsx` and `components/SignUpForm.tsx` are older forms nothing uses. Release 2 deletes them, so there's one of each form.
- **MVDS:** stays on 0.7.0, which already has what the forms need. No new gaps found. The error icon drawn beside each message isn't in the MVDS `Field`, so the page shows the MVDS default.
- **People with accounts:** nobody has to sign in again or change a password.
- **Data:** no database change.
- **Risk:** Release 1 is small but touches payment, so it's tested in Stripe's test mode only, never with a live card. Release 2 changes how people get in, so sign-up, sign-in and password reset are each walked through before it goes live.
- **The picture on the first screen will date.** It shows the signed-in app's current green look. Round two of the pivot has to retake it.
- **Undo:** redeploy the previous version.

## Found on the way, not in this change

After paying, people return to `/?checkout=success`, and nothing on the page reads it. They get no "you're upgraded" message. It isn't one of the 22, so it's left out unless Katy adds it.

## How we'll know

- **Release 1:** with no account, no button and no direct request can start a checkout. A test-mode purchase from a signed-in account shows Home Garden on that same account.
- **Release 2:** a new visitor can create an account, sign out, sign in and reset a password. A mistyped email at Sign in offers Create account and creates nothing.
- **Every claim on the page** is checked against the running app before launch.
- **30 days after Release 2:** compare sessions, `sign_up` and `blog_click` with the 30 days before.

**Decision rule:** with fewer than 50 sessions in those 30 days, the numbers are too small to judge, and nothing changes. With 50 or more and no blog clicks, the blog section gets redesigned before anything else on the page.

## Optional links

- PRD: `experiments/simple-seed-organizer/docs/PRD.md`
- Experiment directory: `experiments/simple-seed-organizer/`
- Current look and its approvals: `openspec/changes/seed-organizer-plc-pivot/`
- Follows this change: `simple-seed-real-logo`, [PR #793](https://github.com/beckharrisdesign/experiment-hub/pull/793)
- Notion: [Simple Seed Organizer](https://app.notion.com/p/399b908d7b378066856ee828e8301f9f) (status and decisions)
