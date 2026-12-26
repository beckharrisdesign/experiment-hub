<!-- Approved by Katy 2026-12-26 (Newsletter D4, page 02.3). -->
## Context

Katy approved the proposal and both specs on 2026-12-26. This document says what readers see, in the exact words they'll read, and how the pieces fit together.

What shapes the design:

- **Email is the front door.** Most readers meet these pages for a few seconds, on a phone, between two apps.
- **The blog's look is already settled.** It uses black, cream and near-black, square corners, and Fraunces. The PL&C theme for MVDS was approved in `seed-organizer-plc-pivot` (round 02.6), and this change reuses it.
- **Bot checking needs a page we control.** The WordPress form runs no script, so the check happens on "Check your inbox".

## Goals / Non-Goals

**Goals:**

- Every page has one job, one heading and at most one button.
- A reader can tell the blog, the pages and the emails come from the same person.
- When something goes wrong, the page says what happened and whether an email is coming.

**Non-Goals:**

- A new look for the blog's footer. The form changes underneath and looks nearly the same.
- A menu, popups or a preferences page.
- Resend's unsubscribe page. It's Resend's own and isn't drawn here.

## User flow / IA

| Step | What the reader sees | Address |
| --- | --- | --- |
| 1 | Footer form on the blog | any page on `peaceloveandcompost.com` |
| 2 | Check your inbox | `news.peaceloveandcompost.com/check-your-inbox` |
| 3 | Confirm email | their inbox |
| 4 | Adding you now, then You're in | `news.peaceloveandcompost.com/confirm` |
| 5 | Weekly email | their inbox |

**When something else happens:**

| What happened | Page | What the reader can do |
| --- | --- | --- |
| Wrong address | 2a, on the same page | Type the right one and send again |
| Same address again within a day | 2b, Look for the first email | Search their inbox, or fix the address |
| Our side breaks, or the bot check fails | 2c, That didn't send | Try again |
| 50 confirm emails already sent that day | 2d, Try again tomorrow | Go back to the blog |
| The page can't finish by itself | 4a, Adding you now | Tap "Finish signing up" |
| Link older than 7 days | 4b, This link has expired | Get a new link in one tap |
| Link cut off or changed | 4c, This link doesn't work | Type their email for a new one |
| Joined before, or came back after leaving | 4, You're in | Same page as everyone else |

An empty or mistyped address in the footer gets the browser's own message, in the reader's language. The block needs no script for that.

## Visual design / Figma

| Item | Value |
| --- | --- |
| Primary file URL | [`plc-newsletter-resend`](https://www.figma.com/design/Swlxly4YftxYYBm5Nmbcgm) (design file) |
| As-is frame(s) | Page [`01 Current state`](https://www.figma.com/design/Swlxly4YftxYYBm5Nmbcgm?node-id=0-1) (`0:1`): Footer form, Computer 1024 `3:73`, Phone 390 `3:112`. Redrawn from the live site on 2026-12-26. The phone frame is read from a 500px window, the narrowest available |
| Proposed frame(s) | Page [`02.3 Proposed`](https://www.figma.com/design/Swlxly4YftxYYBm5Nmbcgm?node-id=15-830) (`15:830`), high fidelity prototype. Computer 1024 / Phone 390: Footer form `15:1161` / `15:1164`, Check your inbox `15:831` / `15:854`, Confirm email `15:1061` / `15:1081`, You're in `15:962` / `15:986`, Link expired `15:1010` / `15:1026`, Weekly email `15:1101` / `15:1131`. Phone only: Fixing the address `15:876`, Already sent today `15:897`, Couldn't send `15:917`, Daily limit `15:932`, Finishing `15:947`, Broken link `15:1041` |
| Earlier rounds | Page [`02.2 Proposed`](https://www.figma.com/design/Swlxly4YftxYYBm5Nmbcgm?node-id=9-791) (`9:791`): same grid and words, with single florals on some footers. Katy asked for repeated rows on 2026-12-26. Page [`02.1 Proposed`](https://www.figma.com/design/Swlxly4YftxYYBm5Nmbcgm?node-id=1-2) (`1:2`): no grid, replaced before review |
| Libraries / version | MVDS Core (team library, confirmed on the file): Button, Input, Label, spacing scale. Themed with a local "PL&C — MVDS preset" that uses the values approved in `seed-organizer-plc-pivot` |
| Code Connect | None to update. The pages use MVDS components, which own their mappings |
| Breakpoints | S 480 / L 1024 (BHD Content Types). Drawn at 390 and 1024. One column below 768px |
| Status | Approved by Katy, 2026-12-26 (Newsletter D4) |

**Flow round (board):**

| Item | Value |
| --- | --- |
| Board URL | [`plc-newsletter-resend`](https://www.figma.com/board/SszH1bFRgynbjYdfzvXR02) (FigJam) |
| Round | Page `02 Proposed` (`0:1`). One flow diagram, no section |
| Library / version | FigJam conventions per `rules/figma.mdc` |
| Breakpoints | N/A — FigJam canvas, not a responsive screen |
| Code Connect | N/A — no code surface |

The file has no `00 Components` page. Each main component sits directly under the first frame that uses it, which is Katy's rule. Later rounds go on new pages.

### The idea

**The black footer is the soil.** A full row of Katy's florals stands on its top edge, on every page and in both emails. The row always runs off both sides. The mix tells the reader where they are:

- **Waiting** (Check your inbox, Fixing the address, Already sent today, Adding you now, confirm email): all ferns, still growing.
- **You're in** (and the weekly email): violets and ferns, in bloom.
- **Something went wrong** (That didn't send, Try again tomorrow, This link has expired, This link doesn't work): yellow blooms and ferns.

Katy, 2026-12-26: "I lean toward the repeated graphic elements like this one over the single graphic element in some footers. It looks broken."

On a phone, one floral stands whole in the middle and the ones beside it are cropped by about a third or more, so the crop reads as deliberate.

Each floral sits in a slot, so Katy can swap it without touching the layout. Text starts top left on every page. All spacing is auto layout.

### The grid

Columns and rows place things. The 8 point baseline grid places type, and its first line starts at the page margin.

| | Computer 1024 | Phone 390 |
| --- | --- | --- |
| Margins | 64 | 24 |
| Columns | 12 of 60, gutter 16 | 6 of 47, gutter 12 |
| Rows, from the text margin to the footer | 6 of 64, gutter 32 | 6 of 88, gutter 24 |
| Page title | 68, line height 72 | 34, line height 40 |
| Body | 20, line height 32 | 20, line height 32 |
| Small text and buttons | 16, line height 24 | 16, line height 24 |

- **The first line sits level with the left margin.** Capital letters start exactly 64 (or 24) below the header, the same distance as from the left edge.
- **Every line of type on the pages and in the footer form sits on the grid,** button and field labels included. Checked by script on all 14 frames.
- **Titles are 68 and 34, not the blog's 64 and 40.** At those sizes the capitals are exactly 48 and 24 tall, so top and baseline both land on the grid.
- **Emails can't hold a strict baseline,** because each inbox draws type its own way. They use line heights of 24, 32 and 40, and spacing in steps of 8.
- **The blog's footer below the form stays as it is live.** This change doesn't touch it, so it isn't on the grid.
- **In code:** `text-box: trim-both cap alphabetic`, plus a small top offset for each type size. Browsers without it still get line heights in steps of 8. Support gets checked at build time.

In Figma the grids are saved styles on each frame, and the small offsets are variables in "PL&C 8 point baseline".

## Words for approval

These are the exact words in the prototype.

### Pages

| Page | Heading | Text | Button or link |
| --- | --- | --- | --- |
| 2 | Check your inbox | Open the email I just sent and tap **Yes, sign me up**. No account, no password. / Sent to _their address_ / Nothing after a few minutes? Look in your spam folder. The link works for 7 days. | Wrong address? Fix it |
| 2a | Check your inbox | Your email address | Send it here / Cancel |
| 2b | Look for the first email | I already sent today's email to this address, so I won't send a second. Search your inbox for **Peace Love & Compost**, then check spam. | Wrong address? Fix it |
| 2c | That didn't send | Something broke on my side, so no email is on its way to _their address_. Your address wasn't saved. | Try again |
| 2d | Try again tomorrow | I can only send so many signup emails a day, and today's are gone. No email is on its way, and your address wasn't saved. | Back to the blog |
| 4a | Adding you now | This takes a second. If the page doesn't change, tap the button. | Finish signing up |
| 4 | You're in | I'll email you about once a week with what to do in the garden, plus any new posts. | Read this week's post |
| 4b | This link has expired | Links work for 7 days, and this one is older. I can send you a new one right now. | Send me a new link |
| 4c | This link doesn't work | Part of it may be missing. Type your email and I'll send a new one. | Send me a new link |

### Confirm email

- **From:** Katy at Peace Love & Compost
- **Subject:** One tap to get my garden emails
- **Heading:** One tap and you're in
- **Text:** You asked for new posts from Peace Love & Compost. Tap the button and I'll email you about once a week with what to do in the garden, plus any new posts.
- **Button:** Yes, sign me up
- **Under it:** The button works for 7 days. If you didn't ask for this, ignore this email and you won't be added.
- **Footer:** Central Texas vegetable gardening, month by month. Questions? Just reply. It comes to me.

### Weekly email

The parts are fixed and the words change each week. The prototype uses the real Dec 25 post.

1. Subject: "This week in the garden:" plus that week's most useful job
2. "This week in the garden" and the dates
3. Up to three jobs, each a bold name and a sentence
4. Button: Read the full list
5. New on the blog: links to posts since the last email
6. Katy's name
7. Footer: why they got it, the mailing address, Unsubscribe

The mailing address is a labelled gap in the prototype until Katy picks one.

## Decisions

1. **The address never appears in a link.** The footer form posts to `news.`, which puts the address in an encrypted cookie in the reader's own browser and sends them to a clean page address. The cookie lasts 30 minutes.
2. **The confirm link is encrypted, not only signed.** A signed link would still show the address to anyone who decoded it. The key is a server-only setting in Vercel.
3. **An expired link can still be replaced in one tap,** because the server can read who it was for. A broken one can't be read, so that page asks for the address.
4. **"Already sent today" uses Resend's own memory.** Each send carries a key made from the address and an app secret. Resend remembers it for 24 hours and refuses a second send, so we store nothing. A day here means 24 hours.
5. **The 50-a-day count is one number per day** in the hub's Supabase. It holds no addresses, and a refused repeat doesn't count. The day follows Resend's, which ends at midnight UTC (6 PM in Austin in winter).
6. **The confirm page finishes from the browser.** It loads as "Adding you now", then asks the server to add them. A scanner that only fetches the link adds nobody.
7. **"You're in" reads the newest weekly post from the blog's public feed,** saved for an hour. If the blog can't be reached, the button goes to the blog's home page. This is the only place these pages look at WordPress, and signup works without it.
8. **The host follows the hub's existing pattern** for experiments with their own address (`lib/own-hosts.ts`). The pages stay out of search results.
9. **Emails use Georgia for text.** Gmail doesn't load Fraunces. The header, with the logo and blog name, is one picture with alt text. The prototype shows Gelasio, which has the same letter widths as Georgia.
10. **Emails still work with pictures off.** The button is real text on a colored cell. The floral row is a repeating background picture, so it fills any width and needs no alt text. An inbox that drops background pictures shows plain white there. The inbox tests cover this, Outlook above all.
11. **The footer form is one Custom HTML block** with its own small styles. Two visible changes: the hint text is lighter (today's gray on black measures about 3:1, and AA asks for 4.5:1), and the band is a little shorter, because the field and button go from 52px to 48px and the spacing moves onto the grid.
12. **The hub needs a newer MVDS.** It asks for 0.5, and the 48px button came with 0.7.0. Moving up touches the hub's other pages, so it's its own task with a before and after check.

## Accessibility

- Lowest text contrast is 13:1 (near-black on cream). AA asks for 4.5:1.
- Buttons and fields are 48px tall.
- The page heading gets focus after each step, so a screen reader announces what changed.
- Fields have real labels. The footer's label is there for screen readers, as today.
- Florals are decoration and are hidden from screen readers.

## MVDS gaps

Seen in this round. This is work for MVDS, not something to patch here.

1. **A 48px field.** The largest is 40px, so a field and a button side by side don't match. Already on the list from `seed-organizer-plc-pivot`.
2. **A link button with no side padding,** so it lines up with the text above it.
3. **The Figma library's largest button is 40px.** The package has 48px since 0.7.0.

The build uses MVDS as it ships. If the first one hasn't landed, fields are 40px.

## Risks / Trade-offs

- **Junk signups could use up the day's 50** and turn away a real reader → the bot check runs before anything is counted. The page asks them back tomorrow.
- **A strict bot check could stop a real reader** → they see "That didn't send" and can try again. The test covers a phone on a home network and on mobile data.
- **Readers with scripts turned off can't finish** → the page says it needs JavaScript. The specs already require the page to run in the browser.
- **Florals and the public repo.** Katy started these in Canva, and the hub repo is public → the build uses finished, flattened pictures and doesn't commit the separate florals. Canva's license terms get read before the build.
- **Two typefaces in email** (picture header in Fraunces, text in Georgia) → they're both warm serifs, and most readers will never see Fraunces in Gmail.

## Not checked yet

- Whether WordPress keeps the form block when it's saved. First build task, in an unpublished draft.
- How the emails look in real Gmail, Apple Mail and Outlook. Checked with real test sends before the footer swap.
- Canva's license terms for these florals.

## Added while building (2026-12-26)

Small things the approved design didn't cover. None changes an approved word.

- **While the page works:** it shows its heading and "This takes a second."
- **Without JavaScript:** "This page needs JavaScript to send your email." and, on the confirm page, "This page needs JavaScript to finish signing you up."
- **When the blog's newest weekly post can't be read:** the button says "Back to the blog".
- **When someone opens "Check your inbox" without having typed an address:** the page shows the heading and the form.
- **Asking for a new link never shows the address.** Links get forwarded, so the page doesn't say whose it was.
- **The email field is 40 pixels tall,** the tallest MVDS has today.
