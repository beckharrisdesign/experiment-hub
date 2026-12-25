## Outcomes

- **Who:** Readers who cross between Peace Love & Compost (PL&C) and the organizer, and people who already keep seeds in it.
- **Job:** Tell at a glance that the same person made both, and keep using the organizer without relearning it.
- **Done when:** The signed-out pages look like the approved Figma round. The signed-in app follows in a second round.
- **Not doing:** Restyling the blog, adding features, or changing pricing or how signup works.

**Design:** the approved Figma round, page [`02.6 Proposed — landing with matched pair`](https://www.figma.com/design/Vqr6VBy0O2D30LnymVIIC9?node-id=28-73). The [proposal](../../proposal.md#blog-tokens) maps each blog token to its MVDS name.

**Order:** signed-out pages first, then the signed-in app (decision 2). The signed-in app isn't drawn yet. It gets its own Figma round and Katy's approval before any of it is built.

## MVDS work this depends on

These belong in the MVDS package, not in the organizer. Until MVDS has them, the organizer shows what MVDS does today.

| Gap in the MVDS package       | What the organizer shows meanwhile          |
| ----------------------------- | ------------------------------------------- |
| The blog's looser line height | MVDS line height                            |
| 20px, weight 600 button text  | MVDS button text                            |
| Figtree for small text        | Fraunces throughout                         |
| A highlighted card            | Home Garden looks the same as Stash Starter |
| A 3:2 photo frame             | The hero painting cropped to 16:9           |
| A 48px text field             | A 40px field                                |

The MVDS Figma library also trails the package. It needs a 48px button, corners tied to the radius token, room for content inside Section, Chrome and Card, and the current Field.

## ADDED Requirements

### Requirement: Signed-out pages look like Peace Love & Compost

A reader who crosses over from the blog sees the same colors, type and square corners on every page they can open without an account.

**Fails until:** the landing, pricing, sign-in, password reset, privacy and terms pages all show the blog's look, with no Inter and no leftover greens outside the logo.

Signed-out pages SHALL be built from MVDS components, themed by one PL&C preset that holds the blog's token values, with no color, font or corner values typed into page or component files.

#### Scenario: A blog reader recognizes the organizer

- **WHEN** a reader opens any signed-out page
- **THEN** it SHALL use the blog's colors, Fraunces and square corners, and show "by Peace Love & Compost" in the header

#### Scenario: Columns line up down the landing page

- **WHEN** the landing page is viewed at 1440px
- **THEN** every section SHALL sit on the same 12-column grid with 24px gaps, in the section layouts approved in Figma

#### Scenario: Signed-out pages are readable and usable for everyone

- **WHEN** a signed-out page is checked at 390, 1024 and 1440px
- **THEN** text and controls SHALL meet WCAG AA contrast, every control SHALL work by keyboard with visible focus, and nothing SHALL scroll sideways

#### Scenario: Signing up and signing in still work

- **WHEN** a visitor creates an account, signs in or resets a password after the restyle
- **THEN** each SHALL work as it does today, and a new account SHALL still count as a `sign_up`

#### Scenario: MVDS gaps stay MVDS work

- **WHEN** the design needs something on the MVDS gap list
- **THEN** the organizer SHALL show the MVDS default, and the gap SHALL be tracked as an MVDS issue instead of patched in the organizer

### Requirement: The signed-in app follows without losing meaning

Once someone signs in, the look carries on, and their seed list is as easy to read as before.

**Fails until:** signing in from the restyled landing page no longer changes the look, and the round's design is approved.

The signed-in app SHALL move to the same preset in a second round, after Katy approves its own Figma round.

#### Scenario: The look holds after signing in

- **WHEN** someone signs in once the second round is live
- **THEN** the seed list, seed details, add, import and profile screens SHALL use the same colors, type and corners as the signed-out pages

#### Scenario: Seed ages stay easy to tell apart

- **WHEN** someone looks at seeds of different ages in their list
- **THEN** each age SHALL still be told apart by its label as well as its color, at WCAG AA contrast
