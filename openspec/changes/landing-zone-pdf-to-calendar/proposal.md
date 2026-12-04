## Human anchor

> "I didn't see a reminder buried in an email — and my kids missed the Kona Ice Truck. There's got
> to be a better way for parents to keep up with this stuff." (founder, Landing Zone's Notion row)

> "Plan the next step" (founder, 2026-12-04, on Landing Zone's Nov 11 keyword plan to lead with a
> free "PDF to calendar" tool page)

## Outcomes

- **Who:** working parents with school-age kids who get event dates in PDFs (school calendars,
  sports schedules, newsletters) and search "pdf to calendar" to stop retyping them.
- **Job:** upload one PDF, check the events it found, and take them away as a .ics file or
  Google Calendar adds. Then say whether they'd pay for it to happen automatically.
- **Done when:**
  - A visitor to `labs.beckharrisdesign.com/pdf-to-calendar` can upload a PDF (up to 10 pages,
    10 MB) and see a list of events with date, time and title.
  - They can edit or untick any row, then download a .ics file or add each event to Google
    Calendar.
  - The page says in one line that files are read and never stored, and the server keeps no
    copy.
  - Under the result, a priced early-access offer ("Forward school emails to one address,
    $70/yr") takes an email and fires the experiment's one conversion action.
  - Each visit records four events: upload start, events extracted, .ics or Google add, waitlist
    join. Ad visits carry `utm_campaign=landing-zone-burst1`.
  - Before any spend, 4 of 5 of Katy's own PDFs give events she'd keep with 2 fixes or fewer
    each.
- **Decision rule after burst 1** ($10 over 3 days, US, exact match):
  - **Keep:** at least 1 stranger joins the priced waitlist, or at least 5 upload starts from ad
    clicks with 3 or more taking events away.
  - **Narrow:** uploads and downloads but no waitlist joins. The page stays as a free SEO tool and
    the paid product is shelved.
  - **Close:** fewer than 2 upload starts from 10 or more clicks. Status goes back to Ideation in
    Notion, with the reason in the README.
- **Not doing:**
  - No email forwarding, newsletter parsing, Outlook, accounts or payments. They wait for a keep.
  - No stored files or event history.
  - No spoke pages yet (school calendar PDF to Google Calendar, sports schedule, newsletter,
    email to calendar). They follow a keep or narrow.
  - No status outside Notion. The BHD Labs Database row stays the only place Landing Zone's
    status is set (Validating today).
  - No CarPlay voice dropzone. That's a later direction (Katy, 2026-12-04), once hands-off capture
    proves out.

## Why

The business case (`experiments/ai-event-landing-zone/docs/business-case.md`) names willingness
to pay as the biggest unknown and recommends "GO on validation, not on a big build". No test has
run since it was written: the hub shows no Landing Zone campaign, waitlist or page beyond the
labs summary.

The Nov 11 keyword research ranks Landing Zone first of the Labs projects. "pdf to calendar" gets
5,400 US searches a month, is up 31%, has low ad competition and a $0.95 CPC. That search is
Landing Zone's core job as a converter, so a free tool earns the visit, and the priced offer
under it measures the paid product. One page tests both.

The results page is already busy: Taskade has a free converter, there are a few App Store apps,
and one Product Hunt launch. Keyword difficulty for "pdf to calendar" is still unchecked, so SEO
is the slow read and the burst is the fast one. About 10 clicks at $0.95 gives a direction, not
proof. The bar and dollars match ELK burst 3 on purpose, so readouts compare across experiments.

Extraction quality is the product. A wrong date on a school calendar breaks trust faster than a
missing one, which is why the dogfood check comes before any spend.

## What changes

- **Tool page** at `/pdf-to-calendar`, the same pattern as the PDF Metadata Viewer and Keyword
  Explorer pages: upload, an editable event list, then .ics download and per-event Google
  Calendar links built in the browser.
- **Extraction route** that reads the PDF in memory with the hub's PDF model default
  (`gpt-6.2-sol`, from #697), returns events as JSON, keeps nothing, and rate-limits per visitor
  to protect OpenAI credit.
- **Waitlist offer** with the price shown, one email field and one Ads conversion action. The
  action is recorded as a BHD Labs Assets row in Notion (Hub use: Ads conversion action), written
  only with Katy's OK.
- **Ads plan** `experiments/landing-zone/ads/burst1.json`, per `docs/ADS.md`: $10, 3 days,
  location US, exact match on pdf to calendar, convert pdf to calendar, school calendar pdf to
  google calendar, sports schedule to calendar, pdf to ics. Created paused; only `start`, from
  Katy's terminal, turns spend on.
- **Housekeeping:** move `experiments/ai-event-landing-zone/` to `experiments/landing-zone/` so
  the directory matches the Notion slug, and delete the two stale "Archived" status lines
  (`business-case.md`, `docs/ADS.md`), since Notion is the only status source.

## Capabilities

### New Capabilities

- `pdf-to-calendar-tool`: a visitor uploads a PDF, reviews the events found, and exports them as
  .ics or Google Calendar adds, with nothing stored.
- `landing-zone-waitlist`: a priced early-access offer under the tool that records one
  conversion per join for the experiment.

### Modified Capabilities

None.

## Impact

- New: `app/pdf-to-calendar/` (page), an API route under `app/api/`, an .ics builder in `lib/`,
  tests in `tests/`
- New: `experiments/landing-zone/ads/burst1.json`
- Moved: `experiments/ai-event-landing-zone/` → `experiments/landing-zone/`
- Edited: `docs/ADS.md` (Landing Zone row), `business-case.md` (status line removed)
- Notion: one BHD Labs Assets row for the conversion action, and Day 0 on the Landing Zone row,
  both only with Katy's OK
- Spend, each only with Katy's yes: $10 in Google Ads, plus an OpenAI top-up (about $3 was left
  at the Nov 23 notice)

## Optional links

- Experiment directory: `experiments/ai-event-landing-zone/` (becomes `experiments/landing-zone/`)
- Business case and market research: `experiments/ai-event-landing-zone/docs/`
- Keyword research: Notion note "Keyword strategy: BHD Labs projects + Peace Love & Compost"
  (2026-11-11)
- Burst pattern: `experiments/etsy-listing-kit/ads/burst3-wall-art.json`, `docs/ADS.md`
- Notion row: Landing Zone in the BHD Labs Database
- Figma: [landing-zone-pdf-to-calendar](https://www.figma.com/design/fpVpccqh2vOrbjB1BgMZ30), page
  `02 Proposed` (node `0:1`), frame `Proposed · Desktop 1024` (node `2:242`). Rough first round:
  upload, privacy line, editable event list with per-event Google links and .ics download, and
  the $70/yr early-access offer, all on MVDS Core.
