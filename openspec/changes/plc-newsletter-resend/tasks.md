<!-- Approved by Katy 2026-12-26 (Newsletter D5). This file is the only task list for this change. -->
# Tasks: plc-newsletter-resend

A box is ticked only with a dated receipt: what was checked, where, and what it showed.

## 0. Katy's steps

These are the only steps that need Katy. Dates are suggestions, and nobody outside is waiting on them. If one moves, the ones after it move too.

| # | Step | How long | Suggested date | It holds up |
| --- | --- | --- | --- | --- |
| K1 | ~~Say yes to the account setup in section 3 (Newsletter D6)~~ Done 2026-12-27: "Set them up" | One answer | Done | |
| K2 | Approve Resend's records at IONOS with the one-click link, then add two more by hand (values below) | About 10 minutes | Sun Jan 3, 1 to 5 PM | Any test email |
| K3 | At IONOS, forward `hello@peaceloveandcompost.com` to an inbox she already reads. Same visit as K2 | About 5 minutes | Sun Jan 3 | The reply test |
| K4 | Create the Resend key and a random password, and put both in the BHD Labs vault (details below). Claude never sees either | About 10 minutes | Sun Jan 3 | Any test email |
| K5 | Try the signup on her own phone. Then run `bash scripts/sync-secrets.sh --apply`, add `news.peaceloveandcompost.com` to the hub's project in Vercel, mark the PR ready and merge it (Newsletter D7) | About 15 minutes | Tue Jan 5 | The footer swap |
| K6 | Say yes to the live blog changes in section 6, on the day (Newsletter D8) | One answer | Wed Jan 6 | Readers seeing the new form |
| K7 | Choose the mailing address for the bottom of newsletters | One answer, longer if she wants a PO box | Wed Jan 13 | The first newsletter |
| K8 | Read the draft in Resend, test it on herself and press Send | About 10 minutes | Thu Jan 14, then weekly | That week's email |

Dates moved on 2026-12-27: Katy is in Dallas Dec 28 to 29 and in Seguin Dec 30 to Jan 2.

### K2: records at IONOS

The one-click link comes from Resend and adds the first three. If it doesn't work, all of them can be typed in: **Domains & SSL**, the gear beside `peaceloveandcompost.com`, **DNS**, **Add record**. IONOS adds `.peaceloveandcompost.com` to each host name.

| Added by | Type | Host name | Value |
| --- | --- | --- | --- |
| One click | TXT | `resend._domainkey.news` | `p=MIGfMA0GCSqGSIb3DQEBAQUAA4GNADCBiQKBgQC5zBg4L78En/JYF4w75iqk2YVAGWGHT6dMOIW0mkRlUCILyeVH5fOvtdRdjsr786sN5TnkentIQVCSl8Ra+O17V1i8NTWgd18fMX5l993o+Gwo5EuzvUl2uRORg9HMfW3xFHRgpvsDlCINCB97Okr+XjZcAm5dVLOz5mXha4Uy7wIDAQAB` |
| One click | MX, priority 10 | `send.news` | `feedback-smtp.us-east-1.amazonses.com` |
| One click | TXT | `send.news` | `v=spf1 include:amazonses.com ~all` |
| By hand | CNAME | `news` | `3f69b38d032da298.vercel-dns-017.com` |
| By hand | TXT | `_dmarc.news` | `v=DMARC1; p=none;` |

Resend also lists a CNAME, `rsend.news` to `send.forge.rmta.net`, for a newer sending system of theirs. Their docs don't say whether it's needed. If the domain doesn't verify without it, it gets added too.

None of these touch the blog's own address or its existing email.

### K4: the two secrets

In the **BHD Labs** vault, one new item named **Resend PLC newsletter** with two password fields:

- `credential`: a new key from Resend's API keys page, named "PLC newsletter", with **full access**. Resend shows it once
- `link secret`: a random password of 32 characters or more, made by 1Password

This table is where these steps are tracked. Notion keeps the decisions and a link here, not a second list.

## 1. User outcomes (from spec scenarios)

**Signing up** ([spec](specs/plc-email-signup/spec.md))

- [ ] 1.1 A reader joins on a phone or a computer: typing an email in the footer opens "Check your inbox" with that address, and one confirm email arrives
- [ ] 1.2 A reader fixes a typo: they correct the address on "Check your inbox", and the email goes to the right one
- [ ] 1.3 Something breaks on our side: the page says the email didn't send, offers to try again, and never claims one is coming
- [ ] 1.4 One tap finishes the signup: "Yes, sign me up" opens "You're in" with a link to the latest garden post, and the address is on the list
- [ ] 1.5 The link is too old: after 7 days, the page offers a new link in one tap
- [ ] 1.6 A mail scanner opens the link first: nobody is added, and the link still works for the reader
- [ ] 1.7 Someone joins again: they're on the list once and see the same "You're in" page
- [ ] 1.8 A bot submits the form: no email goes out and no address is stored
- [ ] 1.9 The same address is entered over and over: no second email that day, and the page says to look for the first one
- [ ] 1.10 The daily limit is reached: after 50 confirm emails, the page asks the reader to try tomorrow, and Katy's other app emails still go out
- [ ] 1.11 Every subscribe spot uses the new signup: the footer has the new form, and the comment form has no subscribe checkbox
- [ ] 1.12 A new post goes live: Jetpack emails it to nobody
- [ ] 1.13 Katy wants the old form back: the saved footer goes back in one edit, and nobody on the list is lost
- [ ] 1.14 A link gets forwarded or logged: nobody can read the email address from the link or the logs
- [ ] 1.15 A reader checks the policy: it says what the newsletter collects, that Resend sends it, and how to leave

**The weekly email** ([spec](specs/plc-weekly-email/spec.md))

- [ ] 1.16 Katy asks for this week's email: a draft is in Resend with a subject, the week's jobs, the post link and any other new posts
- [ ] 1.17 Katy checks it before it goes: she can edit it, test it on herself and press Send in Resend
- [ ] 1.18 The post isn't live yet: Claude says so and makes no draft
- [ ] 1.19 A reader replies: the reply reaches an inbox Katy already reads, and the reader never sees that inbox's address
- [ ] 1.20 The email arrives in a normal inbox: a new Gmail address gets it outside spam, and it passes SPF, DKIM and DMARC
- [ ] 1.21 A reader leaves: one tap on unsubscribe stops the emails, with no login and no questions
- [ ] 1.22 No mailing address has been chosen: Claude asks for one, makes no draft, and never assumes Katy's home
- [ ] 1.23 Six weeks have passed: Katy sees confirmed readers, how many left, and keep, hold or stop

## 2. Checks before the build

Two of these are answered by reading. The other two can change how things get built, so they come first.

- [x] 2.1 **Does WordPress keep the form?** Save the form block in one unpublished draft on the blog, reopen it, and compare the code. Preview it signed out. Then trash that draft. If WordPress strips the form, it goes in the PLC Site Fixes plugin instead, and Katy hears about it first (→ 1.1)
  - 2026-12-26: WordPress kept it. The block went into unpublished draft 1763, and both the saved code and the code WordPress renders came back unchanged. The draft is in the trash. Not covered: how it looks in the live footer, which 6.4 checks
- [~] 2.2 **What does Canva's license allow for the florals?** Read on 2026-12-26. Two lines matter if the florals came from Canva's Pro library: a picture of unedited Pro content on a website is limited to 480,000 pixels, and nothing may be published so that someone can pull the original out as a file.
  - 2026-12-26: looked in Canva. All four pieces (the three florals and the tulip in the logo) are library graphics by other makers. Canva allows them in a design, and a logo that uses one can't be registered as a trademark. Still open: whether each one is Free or Pro
  - Until it's settled, no floral goes into the public repo.
  - Either way, each row is built from one small repeating picture that stays under the limit.
- [x] 2.3 **Do confirm emails count toward Resend's 100 a day?** Yes, by Resend's own limits page: the free 100 covers every single email sent or received. Newsletters are counted by reader instead, up to 1,000. The day ends at midnight UTC, which is 6 PM in Austin. So the 50 a day counter uses the same clock (→ 1.10)
  - 2026-12-26: read on resend.com. Task 5.6 confirms it with a real send.
- [ ] 2.4 **How do the emails look in real inboxes?** Gmail, Apple Mail and Outlook, on a phone and a computer, with pictures on and off. Look hardest at the floral row, which is a background picture that some inboxes drop. If Outlook leaves an ugly gap, the row becomes a normal picture. Needs K2 and K4 first (→ 1.20)

## 3. Account setup

Katy said yes to D6 on 2026-12-27. Everything here is free on today's plans: Resend shows 1 of 3 domains, 1 of 3 lists and 0 of 1,000 readers in use.

- [x] 3.1 Add `news.peaceloveandcompost.com` as a sending domain in Resend, with open and click tracking off. This gives the records for K2
  - 2026-12-27: added, sending only, with open and click tracking off. Its status is "not started" until K2. Resend now shows 2 of 3 domains
- [x] 3.2 Make the "Peace Love & Compost" list in Resend
  - 2026-12-27: made, with nobody on it. Resend now shows 2 of 3 lists. Its id is in `lib/plc-newsletter/config.ts`
- [~] 3.3 Add `news.peaceloveandcompost.com` to the hub's Vercel project, pointed at the test branch until the merge
  - 2026-12-27: Vercel refused this from Claude's connection: it can't change project settings. Moved to K5, on the day of the merge, so `news.` never shows the hub's own pages before then. Until the merge, tests run on the preview address
- [x] 3.4 Add the daily counter table to the hub's Supabase: a date and a number, no addresses (→ 1.10, 1.14)
  - 2026-12-27: migration 041 is on Experiment Hub 2.0. Checked there: two columns, a date and a number, no rows, and only the server can read it or use its two functions
- [ ] 3.5 After K2 and K4: confirm the domain shows verified and the key's name shows in Vercel, without opening its value
- [ ] 3.6 After K4: add both newsletter keys to the preview list in `.github/workflows/deploy-hub.yml`, so the test address can send before the merge. Not earlier: a preview fails to deploy when the vault has no such item

## 4. Build

**Where:** `beckharrisdesign/experiment-hub`, branch `claude/plc-newsletter-resend`, one draft PR that also carries these planning files. Nothing goes live until Katy merges.

For 4.2 to 4.7, write the test first and see it fail.

- [x] 4.1 Move the hub from MVDS 0.5 to 0.8.0. Take before and after pictures of the hub pages that use it. Stop and tell Katy if any page changes
  - 2026-12-26: compared the built code of 20 hub pages before and after, instead of pictures. Three small changes showed up: a lighter tint behind error badges on two pages, and an underline on one link's hover. Katy took all three (Newsletter D5.1). Adding the newsletter then changed no other page's styles
- [x] 4.2 Confirm link: an encrypted link that expires after 7 days, can be replaced when expired, and gives nothing away when broken (→ 1.4, 1.5, 1.14)
  - 2026-12-26: `tests/plc-newsletter/token.test.ts` passes: expiry, replacing an old link, tampering, and a cookie that can't pass as a link
- [x] 4.3 Sending: the hub's shared sender takes this newsletter's own key and refuses a repeat to the same address within 24 hours. It never writes an address to the logs. Today it does when no key is set (→ 1.1, 1.3, 1.9, 1.14)
  - 2026-12-26: `send-confirm.test.ts` passes against a stand-in for Resend: own key, one mark per address, no address in logs. Resend's real answers are checked in 5.4
- [x] 4.4 Daily counter: 50 a day on Resend's clock, counted only after the bot check and only for new sends (→ 1.10)
  - 2026-12-26: tests pass, and the table ran on a throwaway Postgres 16: 50 allowed and the 51st refused, and 24 requests at once with 10 slots left gave exactly 10. Not in Supabase yet (3.4)
- [x] 4.5 Bot check: Vercel BotID Basic, loaded on these pages only (→ 1.8)
  - 2026-12-26: in the code, on these pages only, and it refuses when the check can't answer. It only works on Vercel, so the real check is 5.4
- [x] 4.6 Joining: the form posts to `news.`, the address waits in an encrypted cookie for 30 minutes, and the reader lands on a clean page address (→ 1.1, 1.2)
  - 2026-12-26: run locally from the built site: the form post gives an encrypted 30 minute cookie and a clean `/check-your-inbox` address
- [x] 4.7 Confirming: only the page running in a browser adds the reader, once, with a button as backup (→ 1.4, 1.6, 1.7)
  - 2026-12-26: `routes.test.ts` passes: opening the link adds nobody, and the page's own request adds the reader. It can't add anyone for real until the list exists (3.2)
- [x] 4.8 The Peace Love & Compost look for MVDS, plus the 8 point grid and columns from Figma page 02.3
  - 2026-12-26: brand preset in `app/plc-newsletter/plc-theme.css`. The picture slots are empty until 2.2 is settled. How it looks is checked in 5.2
- [x] 4.9 The nine page states from Figma page 02.3, with the approved words, at 390 and 1024
  - 2026-12-26: all states are built and `pages.test.tsx` checks their words. How they look at 390 and 1024 is checked in 5.2. `/plc-newsletter/states` lists every state and both emails with made-up details, on previews only
- [x] 4.10 The confirm email, from the same page, with a plain text version
  - 2026-12-26: `emails.test.ts` checks every approved word in both versions. Real inboxes are 2.4
- [x] 4.11 The "This week in the garden" link reads the blog's newest weekly post, and falls back to the blog's home page (→ 1.4)
  - 2026-12-26: `weekly-post.test.ts` passes, including a feed that doesn't answer
- [x] 4.12 The address `news.` in `lib/own-hosts.ts`, kept out of search
  - 2026-12-26: `own-address.test.ts` passes, and the local run sent noindex on every page
- [x] 4.13 The footer form block, and a saved copy of today's footer for the undo (→ 1.11, 1.13)
  - 2026-12-26: both are in `blog/`. The saved footer matches WordPress's own content hash, `7f3bc269a3ba`
- [~] 4.14 The weekly email template in Resend, and the steps Claude follows to fill it (→ 1.16, 1.18, 1.22)
  - 2026-12-26: the builder (`scripts/plc-weekly-email.ts`) and the steps (`docs/plc-weekly-email.md`) are done and tested. It makes no email without a mailing address. Nothing is in Resend until section 3
- [ ] 4.15 MVDS issues for the three gaps in `design.md`

## 5. QA, before anything on the blog changes

- [ ] 5.1 All hub tests, types and lint pass
- [~] 5.2 The pages match Figma at 390 and 1024, and pass contrast, keyboard and screen reader checks
  - 2026-12-26: looked at the preview at 1024 and 500 (the phone layout, and the narrowest this browser goes). Layout and words match page 02.3, apart from the empty picture slots. Fixed there: buttons and links stood 1 pixel inside the margin, and "Yes, sign me up" could break across lines. Still open: 390 on a real phone, and the keyboard and screen reader checks
- [ ] 5.3 The full path with a brand-new address, on a phone and on a computer: join, confirm, unsubscribe, rejoin (→ 1.1 to 1.7, 1.21)
- [ ] 5.4 Bot, repeat and limit tests, including the 51st email refused (→ 1.8 to 1.10). Two answers Resend's docs don't give: whether "Try again" works after a failed send, and what adding someone already on the list returns (→ 1.3, 1.7)
- [ ] 5.5 Search the page addresses, server logs and analytics for the test addresses. None may appear (→ 1.14)
- [ ] 5.6 Send one confirm email and watch Resend's daily count go up by one (closes 2.3)
- [ ] 5.7 Inbox test from 2.4, plus a reply that reaches Katy (→ 1.19, 1.20)
- [ ] 5.8 After the merge, 5.3 once more on the real address, before section 6

## 6. Live blog changes

Each one waits for Katy's yes on the day (D8).

- [ ] 6.1 Swap the footer block (→ 1.11)
- [ ] 6.2 Turn off Jetpack's "email new posts" and the subscribe checkboxes under comments (→ 1.11, 1.12)
- [ ] 6.3 Add the newsletter paragraph to the Privacy Policy. Katy sees the words first (→ 1.15)
- [ ] 6.4 Join from the live footer on a phone and on a computer. If it fails, put the old footer back the same day (→ 1.1, 1.13)
- [ ] 6.5 Update the blog's email list row in Notion: provider, status and where it lives

## 7. After launch

- [ ] 7.1 First weekly draft, once the Thursday Jan 14 post is live and K7 is done (→ 1.16 to 1.18)
- [ ] 7.2 Six weeks after the swap, on Wed Feb 17 if it happens Jan 6: count readers and report keep, hold or stop. It goes on Katy's calendar as an all-day entry (→ 1.23)
- [ ] 7.3 Archive this change once section 1 is ticked or Katy waives what's left
