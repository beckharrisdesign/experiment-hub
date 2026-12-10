# Archive — organic-readout

**Archived:** 2026-12-10 · **Created:** 2026-12-01 · **Tasks:** 38/38
**Outcome:** SHIPPED

One command reads an experiment's Search Console, index status, GA4 and Vercel numbers for a date range, prints the README checkpoint row, and saves a dated copy. Dither's Day 28 row went into its README exactly as printed. When Google dropped the account's access to Dither's old `vercel.app` property, that property's last reading was stored in its Notion row so ranges that span the move still count it.

**Evidence:**
- PR #684 (the readout), #686 (site moves and more sites), #773 (stored reading, download split, Day 28)
- `experiments/image-dithering/readouts/2026-11-12_2026-12-10.md`, read 2026-12-10, and its row in `experiments/image-dithering/README.md`
- `scripts/organic/readout.ts`, `lib/organic/`, `docs/ORGANIC_READOUT.md`
- promoted specs `openspec/specs/organic-search-readout/spec.md` and `openspec/specs/site-analytics-readout/spec.md`

**Left open:**
- Dither's Week 6 decision row (2026-12-24) is run the same way; `bde-dither-on-hub` 1.12 and 4.5 check its visitor counts.
- None of Dither's 113 impressions by Day 28 were for its six keyword-family terms; the searches came from close variants like "halftone dither effect". Whether to change the family is a Week 6 question.
- Nov 30 was still being processed when the stored reading was taken on 2026-12-01, so any late impressions for that day are lost with the old property.
