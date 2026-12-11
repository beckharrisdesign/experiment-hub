# Etsy Listing Kit

One design file → 6 curated, Etsy-ready 2000px listing images, for **$3**, no account.

## Reopened 2026-12-03

**Decision (Katy, 2026-12-03): test the $3 pack again, with a second product type.**

The free listing check can't read a stranger's listing (production has no Etsy API key, so it
only works on two W&H fixture listings), and the pack only spoke to embroidery sellers. Burst 2
(2026-12-01 → 03) went back to the pack with test1's keywords and paid $5.77 for one click with
no max bid, then was paused early ([`docs/ADS.md`](../../docs/ADS.md)). Neither result says
whether sellers want the pack.

Change [`elk-wall-art-pack`](../../openspec/changes/elk-wall-art-pack/) ships in two PRs:

1. **Landing page and product type.** The page leads with the pack and drops the free check.
   Every order records its product type (`elk_orders.product_type`, migration 036). Embroidery
   is the only type offered, and its images are frozen by 18 reference images.
2. **Wall-art scenes.** Wall art & printables as a second type, with six frame and room scenes.
   Waits on Katy's template photos.

**Keep-or-close rule after burst 3** (from the proposal): a type stays open if its ad group
brings at least one stranger's paid order, or at least 5 upload starts from ad clicks.
Otherwise that type closes again, and this README says why. Burst 3 launched 2026-12-04 after
PR 2 shipped and runs to 2026-12-07, $10 per type: one campaign per type, plans in
[`ads/burst3-wall-art.json`](ads/burst3-wall-art.json) and
[`ads/burst3-embroidery.json`](ads/burst3-embroidery.json). Readout below.

### Burst 3 readout: inconclusive

**Decision (Katy, 2026-12-07): inconclusive, not closed.** Neither type met the keep-or-close
rule, but four clicks can't test it. What burst 3 measured is reach, not demand, so both types
stay open.

Read 2026-12-07 evening (Google Ads, Labs GA4 by session campaign, hub Supabase `elk_orders`).
Both campaigns ran to 23:59 that night, so the last day is partial.

| 2026-12-04 → 07 | Wall art | Embroidery |
| --- | --- | --- |
| Impressions | 30 | 33 |
| Clicks (cost) | 2 ($5.40) | 2 ($5.90) |
| `upload_started` from ad sessions | 1 | 2 |
| `preview_viewed` | 0 (1 `preview_failed`) | 2 |
| `checkout_started` / stranger paid orders | 0 / 0 | 0 / 0 |

- **Reach was the limit.** Ad rank lost 45–90% of eligible impressions on most days, even with
  the ceiling at $3 (the plans said $1.40), and clicks cost $2.41–$3.00. Budget never ran out:
  $11.30 of $20 spent. Every keyword is under 300 searches a month.
- **People who clicked tried the kit.** Three of the five visitors GA4 counted from the ads
  (four billed clicks) started an upload. Both
  embroidery visitors saw a preview and stayed 2–3 minutes; neither went on to checkout.
- **One wall-art upload failed to preview.** One of the few wall-art visits hit `preview_failed`.
- **Exact match still leaked once.** One embroidery click ($2.90) came from "embroidery template
  maker", a design query; the others were on target ("embroidery mockup", "art on wall mockup").
- The only order that week (wall art, 2026-12-07) is Katy's own (`traffic_type` internal).

## Listing copilot (in build, 2026-12-11)

Change [`elk-listing-copilot`](../../openspec/changes/elk-listing-copilot/proposal.md). A new page,
`/etsy-listing-kit/copilot`, tests a different opening. Instead of a silent preview, the seller
uploads product photos and the copilot says what it sees: one sentence, a chip per field with how
sure it is and why, and "Is that right?". The seller confirms or fixes each field before anything
is written. It reads any product photo, so it doesn't need a hoop or frame template.

- **PR 1 (intake):** the card, its records (`elk_intakes`, `elk_intake_fields`, migration 040),
  the throttle (5 readings per visitor per hour), a $1.00 daily model-cost cap, and photo deletion
  after 30 days. The page is `noindex` and linked from nowhere until PR 2.
- **PR 2 (handoff):** Looks right passes the confirmed fields to the kit's text writer.

### Decision rules

- **Intake, read after the honesty run:** if more than 1 in 10 high-confidence values disagree
  with the answer key, over at least 40 such values, high confidence stops showing plain.
  `ELK_COPILOT_CHECK_ALL=1` (a Vercel env change and a redeploy) puts "check this" on every chip
  until a revised prompt passes on the 10 held-out photos.
- **Strangers, read at the next ad burst:** the copilot stays open if at least 3 of the first 10
  stranger sessions that reach the card press Looks right. Otherwise it closes, and this README
  says why.

### Honesty run

Not run yet. It needs Katy's phone photos and the answer key first (tasks K.1, K.2). Then, from
Katy's terminal:

```bash
npx tsx --conditions=react-server scripts/elk-copilot-honesty.ts init
npx tsx --conditions=react-server scripts/elk-copilot-honesty.ts run --model openai/gpt-6-luna
npx tsx --conditions=react-server scripts/elk-copilot-honesty.ts run --model anthropic/claude-haiku-5.5
npx tsx --conditions=react-server scripts/elk-copilot-honesty.ts score --run experiments/etsy-listing-kit/honesty/<run>
```

Each run's readings, the review sheet and the report go in `experiments/etsy-listing-kit/honesty/`.
Both runs, the model chosen and the rule's reading go here.

- **Model until then:** `openai/gpt-6-luna`, the kit's text-writer model. `ELK_COPILOT_MODEL`
  overrides it without a commit.
- **Limits of the sample:** the W&H heroes are one product type, and they are mockups. The phone
  photos are what make the run say anything about other products, and ten is a small sample.

## Closed 2026-11-12 (superseded by the reopening above)

**Decision (Katy, 2026-11-12): close it out. No further ad spend.**

The question was whether an Etsy seller would pay a few dollars, right now, to skip
listing-asset prep. In three and a half months, no stranger did.

| Measure (hub Supabase, read 2026-11-12) | Count |
| --- | --- |
| Live paid orders | 8, **all Katy's own** (2026-07-27 → 2026-08-31) |
| Paid orders from strangers | **0** |
| Orders attributed to an ad (`utm_source` or `click_id`) | **0** |
| Free listing checks (`elk_evaluations`, after the 2026-08-30 pivot) | 2, both 2026-08-31 |
| Any activity in the last 30 days | none |

**What this does and doesn't show.** It is not a clean "no":
- The first ad burst (2026-08-04 → 06) ran with conversion tracking broken and is void
  ([`docs/AD_CAMPAIGN_GOOGLE.md`](../../docs/AD_CAMPAIGN_GOOGLE.md), PR #365). Tracking was
  repaired 2026-08-07/09; the campaign log stops on 2026-08-09, and Google's impression and click
  numbers after that were never written down.
- The free-check funnel that replaced the paid-first funnel on 2026-08-30 never had traffic
  sent to it.

So what is known is narrower: with ads as the only channel and roughly a month of them, nobody
outside the shop bought. The zero-sales Etsy question it pivoted toward continues in
[`etsy-zero-sales-funnel`](../../openspec/changes/etsy-zero-sales-funnel/) and the tag positioning
experiment, not here.

**Left as they are:** the `/etsy-listing-kit` route stays live in the hub, and the Stripe account,
webhook and Google Ads id `AW-10904266222` (account 671-160-6591) stay configured. Until
2026-11-25 the code used `AW-277034089`, which is not that account's id, so Google could not
record kit sales. The Ads campaign
`etsy-listing-kit-test1` is paused (confirmed by Katy, 2026-11-12).

- **Funnel** lives in the hub app: `app/etsy-listing-kit/` (route `/etsy-listing-kit`), deploys to the Vercel production subdomain.
- **Owner view:** `/admin/etsy-listing-kit` (gated by the hub's `hub-edit`/`ADMIN_SECRET` middleware).
- **OpenSpec change:** [`openspec/changes/etsy-listing-kit`](../../openspec/changes/etsy-listing-kit).
- **Design:** Figma `5oeip2GtLOFpGWpmhyd0fK`, page `02.3`.

## Run locally

```bash
pnpm dev   # hub app on :3000 → http://localhost:3000/etsy-listing-kit
```

Preview generation (upload → 6 watermarked) works with **no keys**. Checkout/webhook/fulfillment need env (see [`docs/LAUNCH_PLAN.md`](../../docs/LAUNCH_PLAN.md)):
`STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, plus optional `RESEND_API_KEY`, GA keys, `ELK_LAUNCHED_AT`, `ELK_SITE_URL`.

## Test

```bash
./node_modules/.bin/vitest run tests/etsy-listing-kit   # 206 tests
pnpm revenue:test                                        # truthful revenue gauge (red until real live $)
```

## Architecture (key files)

| Area | File |
| --- | --- |
| Config (price, target, pack) | `lib/etsy-listing-kit/config.ts` |
| 6-image generator (sharp/SVG) | `lib/etsy-listing-kit/generator.ts` |
| Stripe checkout | `app/etsy-listing-kit/api/checkout/route.ts` |
| Webhook (idempotent + auto-refund) | `app/etsy-listing-kit/api/webhook/route.ts` |
| Fulfillment / orders / storage | `lib/etsy-listing-kit/{fulfillment,orders}.ts` |
| Email (Resend adapter) | `lib/etsy-listing-kit/email.ts` |
| Analytics (funnel + purchase) | `lib/etsy-listing-kit/analytics.ts` |
| Zip download | `lib/etsy-listing-kit/zip.ts` |
| Revenue test | `scripts/revenue-test.mjs` + `lib/etsy-listing-kit/revenue.ts` |
| DB migration | `supabase/migrations/007_elk_orders.sql` |
