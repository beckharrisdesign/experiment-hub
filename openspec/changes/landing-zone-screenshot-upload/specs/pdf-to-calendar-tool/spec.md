# pdf-to-calendar-tool

## Outcomes

(See [proposal.md](../../proposal.md) — Who / Job / Done when / Not doing.)

## RENAMED Requirements

- FROM: `### Requirement: A visitor uploads a PDF and sees the events in it`
- TO: `### Requirement: A visitor brings a PDF, screenshot or paste and sees the events in it`

## MODIFIED Requirements

### Requirement: A visitor brings a PDF, screenshot or paste and sees the events in it

A visitor drops, picks or pastes whatever holds the dates (a PDF, up to 5 screenshots or photos, or copied text) and gets back one list of the events in it, each with a date, a time and a title.

**Fails until:** a screenshot of a school email, pasted on the page with Cmd+V, shows its events as rows.

The page SHALL accept per read one PDF (up to 10 pages and 4 MB), up to 5 PNG, JPEG, WebP or pasted images, or pasted text up to 20,000 characters, and SHALL list every event it extracts as a row with date, time (or "All day") and title.

#### Scenario: A school calendar becomes a list of events

- **WHEN** a visitor uploads a PDF school calendar within the limits
- **THEN** the page SHALL show one row per event found, each with a date, a time or "All day", and a title

#### Scenario: A screenshot becomes a list of events

- **WHEN** a visitor drops or picks a PNG, JPEG or WebP screenshot or photo that shows dates
- **THEN** the page SHALL show one row per event found, the same way it does for a PDF

#### Scenario: A pasted image or text becomes a list of events

- **WHEN** a visitor presses Cmd+V or Ctrl+V anywhere on the page with an image or text on the clipboard
- **THEN** the page SHALL read it as an upload and show one row per event found

#### Scenario: Several screenshots of one email become one list

- **WHEN** a visitor adds 2 to 5 overlapping screenshots of one email and starts the read
- **THEN** the page SHALL show one list of the events across them, with an event that appears on two screenshots listed once

#### Scenario: A sixth image is turned away

- **WHEN** a visitor already has 5 images chosen and adds another, or tries to add a PDF to chosen images
- **THEN** the page SHALL say a read holds up to 5 images and no PDFs alongside them, and SHALL keep the 5 already chosen

#### Scenario: A large photo is shrunk to fit

- **WHEN** a visitor picks one or more images that together are larger than 4 MB
- **THEN** the browser SHALL shrink them to fit under 4 MB together before sending, and the page SHALL NOT refuse them for size

#### Scenario: A file over the limits is turned away before upload

- **WHEN** a visitor picks a file that is not a PDF, PNG, JPEG or WebP (a `.heic` file included), a PDF over 4 MB or 10 pages, or pastes text over 20,000 characters
- **THEN** the page SHALL say which limit it broke, with a way round it for a `.heic` file, and SHALL NOT send anything to the server

#### Scenario: A PDF with no dates says so

- **WHEN** a visitor uploads a PDF in which no events are found
- **THEN** the page SHALL say no dates were found and SHALL keep the upload area ready for another file

#### Scenario: A screenshot or paste with no dates says so

- **WHEN** a visitor uploads an image or pastes something in which no events are found
- **THEN** the page SHALL say no dates were found and SHALL keep the upload area ready for another try

#### Scenario: A visitor over the rate limit is told to wait

- **WHEN** a visitor uploads more than the per-visitor limit allows, counting each read once, however many images it holds
- **THEN** the page SHALL say they have reached the limit and when they can try again, and the server SHALL NOT call the model

#### Scenario: Each upload says what kind it was

- **WHEN** a visitor starts an upload or has one refused
- **THEN** the recorded event SHALL say whether it was a PDF, images, pasted images or pasted text, and how many images, and SHALL NOT carry any of its content

### Requirement: The file is read and forgotten

The page tells the visitor in one line that what they upload or paste is read and never stored, and the server keeps no copy.

**Fails until:** a test of the extraction route shows no file, blob, row or text written for a PDF, an image or a paste.

The server SHALL read each upload in memory only and SHALL NOT store it, its text or the events it found.

#### Scenario: The page says nothing is stored

- **WHEN** a visitor opens `/pdf-to-calendar`
- **THEN** one line next to the upload area SHALL say what they upload or paste is read to find the dates and never stored

#### Scenario: No copy is kept after extraction

- **WHEN** a PDF, image or paste has been read and its events returned
- **THEN** no copy of it or its events SHALL remain in storage, the database or logs

## ADDED Requirements

### Requirement: The tool's name doesn't say PDF

Visitors see a name that fits screenshots and paste too, while the address and the tracking keep "pdf" for this validation run.

**Fails until:** the page heading, the browser tab title and the share card all show the new name, and none of them says "PDF to calendar".

The page heading, browser title and Open Graph and Twitter titles SHALL NOT say "PDF to calendar"; the URL `/pdf-to-calendar` SHALL stay as it is.

#### Scenario: The page's name doesn't say PDF

- **WHEN** a visitor opens `/pdf-to-calendar` or sees it shared
- **THEN** the heading, tab title and share card SHALL show the new name and SHALL NOT say "PDF to calendar", and the page SHALL still be at `/pdf-to-calendar`
