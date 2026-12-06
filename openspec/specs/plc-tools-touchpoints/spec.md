# plc-tools-touchpoints Specification

## Purpose
Peace Love & Compost points its readers to Simple Seed Organizer, the seed app Katy built, from the places a reader already looks: a Tools menu in the header, a call to action in the footer and the seed gifts in the gift guide. Every link says which spot sent the reader, so signups from the blog can be counted by spot.

## Requirements

### Requirement: A reader finds Simple Seed under Tools in the header

The PL&C header has a "Tools" item that opens a short menu with one link, Simple Seed Organizer, on every page.

**Fails until:** opening peaceloveandcompost.com logged out shows "Tools" in the header, and its menu links to simpleseedorganizer.app.

The header navigation (wp_navigation 99) SHALL hold a "Tools" submenu whose only item, "Simple Seed Organizer", links to the app with the `header` campaign tag.

#### Scenario: Desktop readers open Tools from the header

- **WHEN** a reader on a 980px-or-wider screen hovers or clicks "Tools"
- **THEN** a menu SHALL open with one link, "Simple Seed Organizer", and the header SHALL stay on one row

#### Scenario: Phone readers find Tools in the menu

- **WHEN** a reader on a 390px phone opens the header menu
- **THEN** "Tools" SHALL be listed, and one tap on it SHALL show "Simple Seed Organizer" under it

### Requirement: Every page ends with a call to action for Simple Seed

The footer on every page carries one line on what Simple Seed does and a button to the app.

**Fails until:** a post, a category page and the homepage each show the Simple Seed line and button in the footer, logged out.

The Footer template part SHALL hold the Simple Seed line and button, linked with the `footer` campaign tag, without removing the email signup.

#### Scenario: The footer offers Simple Seed on any page

- **WHEN** a reader scrolls to the footer of any page
- **THEN** they SHALL see one line on what Simple Seed does and a button that opens the app

#### Scenario: The email signup stays first

- **WHEN** the footer renders with the Simple Seed call to action
- **THEN** the email signup band SHALL still appear above it, unchanged

### Requirement: The gift guide points seed gifts to Simple Seed and says Katy made it

Where the gift guide talks about seeds, it mentions Simple Seed once or twice, each time saying Katy built it.

**Fails until:** the live gift guide (post 324) has a Simple Seed link next to a seed-related gift, with an "I built this" line beside it.

Each gift guide mention SHALL sit next to a seed-related gift, SHALL say Katy made the app, and SHALL use the `gift-guide` campaign tag.

#### Scenario: A seed gift carries the Simple Seed mention

- **WHEN** a reader reaches a seed-related gift in the guide
- **THEN** they SHALL see a link to Simple Seed with a plain line saying Katy built it

#### Scenario: The affiliate disclosure is unchanged

- **WHEN** the Simple Seed mentions are added
- **THEN** the guide's existing affiliate disclosure SHALL stay as it is, and the "I built this" line SHALL be separate from it

### Requirement: Every link to Simple Seed says which spot sent the reader

Each PL&C link to the app is tagged so signups from the blog can be counted by spot.

**Fails until:** every simpleseedorganizer.app link on PL&C carries `utm_source=plc`, and Simple Seed's analytics records a fresh tagged visit with that source.

Every PL&C link to Simple Seed SHALL use `utm_source=plc&utm_medium=referral&utm_campaign=<spot>`, where the spot is `header`, `footer`, `gift-guide` or the article slug.

#### Scenario: Each link carries its spot's tag

- **WHEN** a reader clicks any link to Simple Seed on PL&C
- **THEN** the app URL SHALL carry `utm_source=plc`, `utm_medium=referral` and that spot's campaign name

#### Scenario: Simple Seed records the source

- **WHEN** a reader with no open Simple Seed session follows a tagged link from any spot
- **THEN** Simple Seed's analytics SHALL record the visit with source `plc`, medium `referral` and that spot's campaign
