## Outcomes

- **Who:** Katy, writing to the readers who confirmed.
- **Job:** send a useful garden email each week in a few minutes, without WordPress.
- **Done when:** a finished draft is waiting in Resend when she asks for one, she tests it on herself, and she presses Send.
- **Not doing:** automatic sending, a separate email for every post, or open and click tracking.

## ADDED Requirements

### Requirement: Katy gets a finished draft, and only Katy sends it

She asks once the Thursday post is live. The draft is ready to read, edit and send.

**Fails until:** a draft made on request opens in Resend's editor with every part filled in and its status still "draft".

Claude SHALL create the weekly email as a Resend draft and SHALL NOT send or schedule it.

#### Scenario: Katy asks for this week's email

- **WHEN** Katy asks for the weekly email after the Thursday post is live
- **THEN** a draft SHALL be in Resend with a subject, this week's garden jobs, a link to the post, and any other posts published since the last email

#### Scenario: Katy checks it before it goes

- **WHEN** Katy opens the draft in Resend
- **THEN** she SHALL be able to edit it, send herself a test and press Send there

#### Scenario: The post isn't live yet

- **WHEN** Katy asks before the week's post is published
- **THEN** Claude SHALL say so and make no draft with a dead link

### Requirement: Readers recognize the email and can write back

It looks like it comes from the blog, because it does.

**Fails until:** a test email shows the blog's name as sender, and a reply to it reaches Katy.

Every email SHALL come from "Katy at Peace Love & Compost" at `news.peaceloveandcompost.com`, with replies going to `hello@peaceloveandcompost.com`.

#### Scenario: A reader replies

- **WHEN** a reader replies to the confirm email or a newsletter
- **THEN** the reply SHALL reach an inbox Katy already reads, without showing readers that inbox's address

#### Scenario: The email arrives in a normal inbox

- **WHEN** a test goes to a Gmail address that has never heard from the blog
- **THEN** it SHALL land outside spam and pass Gmail's sender checks (SPF, DKIM and DMARC)

### Requirement: Every newsletter can be left in one tap and carries a mailing address

Leaving is easy, and the email meets US rules.

**Fails until:** a test unsubscribe works in one tap, and a draft without a mailing address is refused.

Every newsletter SHALL include Resend's unsubscribe link and the mailing address Katy chose, and no draft SHALL be made until she has chosen one.

#### Scenario: A reader leaves

- **WHEN** a reader taps unsubscribe
- **THEN** they SHALL get no more newsletters, with no login and no questions required

#### Scenario: No mailing address has been chosen

- **WHEN** Katy asks for a newsletter before choosing a mailing address
- **THEN** Claude SHALL ask her for one, and SHALL NOT use her home address unless she gives it for this purpose

### Requirement: Katy can tell if it's worth continuing

One number answers the six-week question.

**Fails until:** the count of confirmed readers can be read from Resend on request, with Katy's own addresses left out.

The six-week check SHALL report confirmed readers against the proposal's keep, hold and stop numbers.

#### Scenario: Six weeks have passed

- **WHEN** six weeks have passed since the footer swap
- **THEN** Katy SHALL see the count of confirmed readers, how many have left, and which of keep, hold or stop it points to
