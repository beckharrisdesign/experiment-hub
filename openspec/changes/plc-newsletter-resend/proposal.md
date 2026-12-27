<!-- Approved by Katy 2026-12-26 (Newsletter D2). -->
# plc-newsletter-resend

## Human anchor

> "review what putting an email in the newsletter submission does on PLC right now -- I don't want folks to have to log into WP in order to confirm their email address, and would love to not have a ton of reliance on wordpress in general to send out email updates."
> (founder, 2026-12-26)

> "2. Resend"
> (founder, 2026-12-26, Newsletter D1)

## Outcomes

- **Who:** readers of Peace Love & Compost who want the garden posts by email.
- **Job:** join in under a minute with one email address and no account.
- **Done when:**
  - Someone with a brand-new address joins from the blog footer, on a phone and on a computer, and never sees a WordPress screen.
  - Only people who tapped the button in their confirm email are on the list.
  - Katy opens a ready-made weekly email in Resend, tests it on herself, and presses Send.
  - Every email has a working one-tap unsubscribe.
  - If the blog ever leaves WordPress, the list, the pages and the emails keep working. Only the form gets pasted somewhere new.
- **Not doing:**
  - No popups, welcome series, paid plan or ads.
  - No automatic sending. Claude drafts, Katy sends.
  - No import of old addresses. Everyone on the list asked to be there.
  - No other brand's list. This is Peace Love & Compost only.

## Why

- Today's form is Jetpack's. Its confirm button goes through a WordPress.com login link, and Jetpack says confirming creates a WordPress.com account.
- The blog's last 10 posts were never emailed to anyone.
- There is one subscriber, added today, so almost certainly Katy's own test. Nobody has to be moved.

## What changes

Flow sketch (FigJam, page "02 Proposed"): https://www.figma.com/board/SszH1bFRgynbjYdfzvXR02

### What a reader sees

| Step | Phone and computer | Where it lives |
| --- | --- | --- |
| 1 | Same footer box, same words: types an email, taps Subscribe | Blog (WordPress) |
| 2 | "Check your inbox", with the address they typed and a way to fix it | Your page |
| 3 | An email from Peace Love & Compost with one button: "Yes, sign me up" | Resend |
| 4 | "You're in", with a link to this week's garden post | Your page |
| 5 | "This week in the garden", with unsubscribe at the bottom | Resend |

If the link is over 7 days old, the page offers a new one. If someone joins twice, they see the same friendly page.

### Recommendations

| Question | Recommendation | Why |
| --- | --- | --- |
| **Where do the pages live?** | In experiment-hub on Vercel, at a new address: `news.peaceloveandcompost.com` | The hub already sends mail through Resend and holds this blog's custom code. WordPress keeps only the form itself. |
| **How does confirming work?** | The email button carries a signed link. Nothing is saved until they tap it, then they're added to Resend. | Resend has no built-in confirm step that I found. This needs no database of addresses, and unconfirmed people never use up the 1,000 free contacts. |
| **What about mail scanners that open links?** | The page finishes the signup itself in the browser, with a button as backup | Simple scanners fetch links without running the page, so they shouldn't sign people up by accident. Still one tap for a person. |
| **How are bots stopped?** | Vercel's free invisible check on page 2, one confirm email per address per day, and a cap of 50 confirm emails a day | An earlier Jetpack form collected 712 responses that were deleted unread in November, so expect junk. |
| **Who is it from?** | "Katy at Peace Love & Compost", from `news.peaceloveandcompost.com` | Keeps newsletter reputation apart from the blog's own mail. The current sender, `send.beckharrisdesign.com`, would look like a stranger. |
| **Where do replies go?** | A Peace Love & Compost mailbox that isn't tied to any account login | The blog's current mailbox is also how several accounts get recovered, so it shouldn't be printed in every email. The specs settle which address. |
| **How do people leave?** | Resend's own unsubscribe link in every newsletter | Resend records it and stops sending. Nothing to build. |
| **Where is the key kept?** | A new Resend key just for this, in Vercel and the BHD Labs vault. Never in the repo, which is public. | The hub's setup guide has its shared key as send-only, which can't add people to a list. Resend's only other key type is full access, so it stays on the server. |

**The 50-a-day cap matters.** Resend's free plan allows 100 single emails a day across everything Katy runs, including Etsy Listing Kit order emails. A bot flood without a cap could block a buyer's order email. Newsletters don't count toward that 100.

### How the weekly email gets made

1. The Thursday garden post goes live, as it does now.
2. Katy asks here, and Claude drafts the email in Resend: this week's jobs, a link to the post, and any other new posts that week.
3. Katy opens it in Resend, sends herself a test, and presses Send.

After two good sends, we can decide whether the draft should appear every Thursday by itself.

### The footer swap, and undoing it

- **Swap:** in the footer, one core Custom HTML block replaces the Jetpack box. Headline, text and colors stay.
- **Turn off Jetpack's email side:** "email new posts" by default, and the subscribe checkboxes under comments, which are Jetpack's too. Jetpack itself stays for stats and security.
- **Privacy Policy:** add a short paragraph on the newsletter and Resend. The policy says nothing about either today.
- **Undo:** the current footer is saved first. Putting it back takes one edit, and nobody on the list is lost.
- Each of these changes a live page, so each waits for Katy's yes that day.

## How we'll know

- **Before the swap:** a brand-new address joins on a phone and on a computer, lands in the Gmail inbox and not spam, then unsubscribes.
- **Six weeks after the swap,** count confirmed readers in Resend, leaving out Katy's own addresses:
  - **Keep going:** 3 or more.
  - **Hold:** 1 or 2. Move the form to the end of posts before writing more emails.
  - **Stop the weekly email:** 0. The form stays, and the time goes back to posts.
- These numbers are provisional. Google Analytics shows about 135 visits to the blog from Dec 7 to 22, Katy's own included, so a handful is a real result.

## What only Katy can do, later

None of this is needed to approve the proposal.

| When | Step |
| --- | --- |
| Before the build is tested | Add the new address's records at IONOS, where the domain's DNS is managed |
| Before the build is tested | Create the Resend key and put it in the vault and Vercel |
| Before the first newsletter | Choose the mailing address shown at the bottom. US rules allow a street address, a registered PO box, or a registered private mailbox. This proposal never assumes her home. |
| Every week | Press Send |

## Capabilities

### New Capabilities

- `plc-email-signup`: a reader joins and confirms by email with no account and no WordPress screen.
- `plc-weekly-email`: Katy gets a ready-to-send weekly draft in Resend, with unsubscribe and mailing address in place.

### Modified Capabilities

- None.

## Impact

- **New in experiment-hub:** three small pages (check your inbox, you're in, link expired), the signup and confirm steps, a daily counter in the hub's Supabase that holds no addresses, tests. Pages use MVDS themed to Peace Love & Compost.
- **New in Resend:** sending domain (2 of 3 free), one list for this blog (2 of 3 free), one key.
- **Changed on the blog:** footer block, two Jetpack settings, Privacy Policy paragraph.
- **Spend:** $0 up to 1,000 readers. A PO box or private mailbox would cost extra, and is Katy's call.
- **Upkeep:** no server or plugin to update beyond the hub itself.

## Not checked yet

- Whether WordPress keeps the form's code when it is saved through the connector. If it strips it, the form goes in the existing PLC Site Fixes plugin instead.
- Whether IONOS offers one-click setup for Resend's records. If not, it is four or five records to paste.
- Whether Resend counts confirm emails against the 100 a day. This proposal assumes it does.

## Optional links

- Resend free plan: https://resend.com/pricing.md
- Resend key types: https://resend.com/docs/dashboard/api-keys/permissions.md
- Vercel's bot check: https://vercel.com/docs/botid
- US rules on commercial email: https://www.ftc.gov/business-guidance/resources/can-spam-act-compliance-guide-business
- Related: `seed-organizer-plc-pivot` has an open choice about putting Simple Seed on a Peace Love & Compost address. `news.` doesn't get in its way.
