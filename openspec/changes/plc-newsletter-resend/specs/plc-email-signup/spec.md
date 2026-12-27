## Outcomes

- **Who:** readers of Peace Love & Compost who want the garden posts by email.
- **Job:** join in under a minute with one email address and no account.
- **Done when:** a brand-new address joins from the footer on a phone and on a computer, confirms with one tap, and never sees a WordPress screen.
- **Not doing:** popups, a welcome series, importing old addresses, or lists for other brands.

"Your pages" means the small pages at `news.peaceloveandcompost.com`. Exact page and email wording comes in `design.md`, for Katy to approve.

## ADDED Requirements

### Requirement: A reader joins from the blog footer with only an email address

The footer looks the same as today. The reader types an email, taps Subscribe, and lands on a page that tells them to check their inbox.

**Fails until:** a test address typed in the footer form opens "Check your inbox" and receives one confirm email.

The signup SHALL ask for an email address and nothing else, and SHALL show no WordPress screen at any step.

#### Scenario: A reader joins on a phone or a computer

- **WHEN** a reader enters their email in the footer and taps Subscribe, on a 390px phone or a computer
- **THEN** "Check your inbox" SHALL open showing the address they typed, and one confirm email SHALL be sent

#### Scenario: A reader fixes a typo

- **WHEN** a reader sees the wrong address on "Check your inbox"
- **THEN** they SHALL be able to correct it there and get the email at the right address

#### Scenario: Something breaks on our side

- **WHEN** the confirm email can't be sent
- **THEN** the page SHALL say so plainly and offer to try again, and SHALL NOT say an email is on its way

### Requirement: Nobody is on the list until they confirm

One tap in the email finishes the job. Someone who never taps leaves nothing behind.

**Fails until:** an address that never confirms is absent from Resend, and one that taps the button is present.

A reader SHALL be added to the Resend list only after the confirm page runs in their browser from a valid link that is under 7 days old.

#### Scenario: One tap finishes the signup

- **WHEN** a reader taps "Yes, sign me up" within 7 days
- **THEN** "You're in" SHALL open with a link to the latest garden post, and their address SHALL be on the list

#### Scenario: The link is too old

- **WHEN** a reader taps the button after 7 days
- **THEN** the page SHALL offer to send a new link in one tap

#### Scenario: A mail scanner opens the link first

- **WHEN** a mail filter fetches the link without running the page
- **THEN** nobody SHALL be added, and the link SHALL still work for the reader

#### Scenario: Someone joins again

- **WHEN** a reader confirms twice, or comes back after unsubscribing
- **THEN** they SHALL be on the list once, and SHALL see the same "You're in" page

### Requirement: Bots can't fill the list or use up the day's emails

Real readers never notice a check. Etsy Listing Kit order emails share the same daily allowance, so signups can never use all of it.

**Fails until:** the 51st confirm email in a day is refused in a test, and a request that fails the bot check sends nothing.

Confirm emails SHALL go only to requests that pass the bot check, at most once per address per day and 50 in total per day.

#### Scenario: A bot submits the form

- **WHEN** a request fails the bot check
- **THEN** no email SHALL be sent and no address SHALL be stored

#### Scenario: The same address is entered over and over

- **WHEN** an address is submitted again on the same day
- **THEN** no second email SHALL be sent, and the page SHALL say to look for the first one, including in spam

#### Scenario: The daily limit is reached

- **WHEN** 50 confirm emails have gone out that day
- **THEN** the page SHALL ask the reader to try again tomorrow, and other emails Katy's apps send SHALL be unaffected

### Requirement: The blog stops sending readers to WordPress

The new form replaces Jetpack's everywhere a reader could subscribe, and the change can be undone.

**Fails until:** the live footer and comment form contain no Jetpack subscribe control.

The blog SHALL offer only the new signup, held in one block that also works if pasted on another site.

#### Scenario: Every subscribe spot uses the new signup

- **WHEN** a reader looks at the footer or leaves a comment
- **THEN** the footer SHALL show the new form, and the comment form SHALL show no subscribe checkbox

#### Scenario: A new post goes live

- **WHEN** Katy publishes a post
- **THEN** Jetpack SHALL NOT email it to anyone

#### Scenario: Katy wants the old form back

- **WHEN** Katy asks to undo the swap
- **THEN** the saved footer SHALL go back in one edit, and nobody already on the list SHALL be lost

### Requirement: A reader's address stays private

The address goes to Resend and nowhere else.

**Fails until:** a full test signup leaves no readable address in page addresses, server logs or analytics, and the Privacy Policy names the newsletter.

Email addresses SHALL be kept only in Resend, and SHALL NOT appear in links, logs, analytics or the public repo.

#### Scenario: A link gets forwarded or logged

- **WHEN** someone reads the confirm link or the server logs
- **THEN** they SHALL NOT be able to read the email address from it

#### Scenario: A reader checks the policy

- **WHEN** a reader opens the Privacy Policy
- **THEN** it SHALL say what the newsletter collects, that Resend sends it, and how to leave
