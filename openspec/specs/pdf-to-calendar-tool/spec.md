# pdf-to-calendar-tool Specification

## Purpose
A visitor to `/pdf-to-calendar` uploads a PDF, reviews the events found in it, and takes them away as a .ics file or single Google Calendar adds. The file and its events are never stored by the hub. Landing Zone's free tool, built to earn the "pdf to calendar" search (landing-zone-pdf-to-calendar, 2026-12-04).

## Requirements

### Requirement: A visitor uploads a PDF and sees the events in it

A visitor drops a PDF on `/pdf-to-calendar` and gets back a list of the events it holds, each with a date, a time and a title.

**Fails until:** uploading Katy's own school calendar PDF on the page shows its events as rows.

The page SHALL accept one PDF of up to 10 pages and 4 MB and SHALL list every event it extracts as a row with date, time (or "All day") and title.

#### Scenario: A school calendar becomes a list of events

- **WHEN** a visitor uploads a PDF school calendar within the limits
- **THEN** the page SHALL show one row per event found, each with a date, a time or "All day", and a title

#### Scenario: A file over the limits is turned away before upload

- **WHEN** a visitor picks a file that is not a PDF, or is over 4 MB, or over 10 pages
- **THEN** the page SHALL say which limit it broke and SHALL NOT send the file to the server

#### Scenario: A PDF with no dates says so

- **WHEN** a visitor uploads a PDF in which no events are found
- **THEN** the page SHALL say no dates were found and SHALL keep the upload area ready for another file

#### Scenario: A visitor over the rate limit is told to wait

- **WHEN** a visitor uploads more PDFs than the per-visitor limit allows
- **THEN** the page SHALL say they have reached the limit and when they can try again, and the server SHALL NOT call the model

### Requirement: A visitor fixes the list and takes the events away

The visitor edits or unticks any row, then downloads a .ics file or adds single events to Google Calendar.

**Fails until:** after unticking one row, the downloaded .ics opens in Apple Calendar with every other event and without the unticked one.

Only ticked rows SHALL be exported, with the visitor's edits applied.

#### Scenario: Edits and unticks carry into the .ics file

- **WHEN** a visitor edits a row's date, time or title, unticks another row, and downloads the .ics file
- **THEN** the file SHALL hold every ticked event with the edits applied and SHALL NOT hold the unticked one

#### Scenario: One event goes to Google Calendar

- **WHEN** a visitor presses "Add to Google" on a row
- **THEN** Google Calendar SHALL open with that event's date, time and title filled in

### Requirement: The file is read and forgotten

The page tells the visitor in one line that the file is read and never stored, and the server keeps no copy.

**Fails until:** a test of the extraction route shows no file, blob or row written for an upload.

The server SHALL read the PDF in memory only and SHALL NOT store the file or the events it found.

#### Scenario: The page says nothing is stored

- **WHEN** a visitor opens `/pdf-to-calendar`
- **THEN** one line next to the upload area SHALL say the file is read to find the dates and never stored

#### Scenario: No copy is kept after extraction

- **WHEN** an upload has been read and its events returned
- **THEN** no copy of the file or its events SHALL remain in storage, the database or logs
