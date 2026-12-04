# Archive — landing-zone-pdf-to-calendar

**Archived:** 2026-12-04 · **Created:** 2026-12-04 · **Tasks:** 28/41 (5 more partly verified)
**Outcome:** SHIPPED to PR #714, not yet merged or live

`/pdf-to-calendar` is built and tested, and its preview deploys: PDF upload with browser and server limits (4 MB, 10 pages), extraction that stores nothing, editable rows, .ics and Google exports, the $70/yr waitlist and campaign-tagged funnel events. Katy archived it the same day so a wider dropzone (screenshots, photos, paste) could follow as its own change: "lets ship a wider acceptance dropzone, lets write a new proposal and mark the first one completed".

**Evidence:**
- `app/pdf-to-calendar/` and `lib/landing-zone/` on PR #714 (commits `0ecfb263`, `7e2db793`); Deploy Hub run 47387340579 green for `7e2db793`
- 43 tests in `tests/landing-zone/`, with the no-storage check in `extract-route.test.ts`
- promoted specs `openspec/specs/pdf-to-calendar-tool/spec.md` and `openspec/specs/landing-zone-waitlist/spec.md`

**Left open:** carried into `landing-zone-screenshot-upload`, to be checked on the wider page: partly verified outcomes 1.1, 1.6, 1.10, 1.12, 1.13; preview QA 4.1 and 4.3; Katy's launch steps 4.4 to 4.9 (dogfood check, copy and price, OpenAI budget, Ads conversion action and Assets row, Day 0, burst 1).
