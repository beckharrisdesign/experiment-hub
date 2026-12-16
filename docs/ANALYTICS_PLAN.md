# Analytics plan — Etsy Listing Kit

The funnel is the **primary KPI** (ad → checkout conversion + CAC), so events are typed in `lib/etsy-listing-kit/analytics.ts` (client delegates to the hub's `trackEvent`; server purchase uses the GA4 Measurement Protocol). All no-op without GA keys.

Every step a visitor can *attempt* has a **start** event and a **terminal** event (success or failure), so each step yields both a duration and a drop-off count. A step with only a success event is invisible when it fails or when the visitor abandons mid-step.

| Event | Trigger | Source | Key props | Funnel stage | Dedup |
| --- | --- | --- | --- | --- | --- |
| `landing_view` | Landing mounts | client | experiment_id | Awareness | per pageview |
| `upload_picker_opened` | "Choose file" / dropzone click | client | had_file | Activation (start) | — |
| `upload_started` | Valid file accepted | client | file_type, file_size_mb, ms_since_picker | Activation (ok) | — |
| `upload_rejected` | File failed validation | client | file_type, file_size_mb, reason, ms_since_picker | Activation (fail) | — |
| `preview_requested` | Preview button clicked | client | file_type | Value (start) | — |
| `preview_viewed` | 6 previews rendered | client | image_count, **duration_ms** | Value (ok) | — |
| `preview_failed` | Preview request errored | client | reason, **status** (0 = no reply), file_type and file_size_mb of the file sent, shrunk, product_type, duration_ms | Value (fail) | — |
| `checkout_started` | Pay button clicked | client | — | Intent (start) | — |
| `FormSubmit` | **No longer sent since 2026-12-05.** Was: pay button clicked | client | experiment_id | Intent (start) | — |
| `checkout_failed` | Never reached Stripe | client | reason | Intent (fail) | — |
| `payment_completed` | (reserved) verified pay | — | — | Conversion | — |
| `purchase` (GA4 std) | Fulfillment (verified) | **server** (Measurement Protocol) | transaction_id, value, currency | Conversion | once/order (fires on first fulfilment) |
| `result_delivered` | Result page fulfilled | client | **wait_ms** (post-payment wait) | Delivery | on status change |
| `download_clicked` | Zip or single image downloaded | client | kind, image_id | Delivery (ok) | — |
| `payment_cancelled` | Return with `?canceled=1` | client | — | Drop-off | — |
| `processing_failed` | Result status refunded/failed | client | status, wait_ms | Failure | on status change |
| `photo_size_view` | Photo-size page (`/etsy-photo-size`) mounts | client | utm_*, click_id, landing_path | Awareness (guide) | per pageview |
| `seller_type_picked` | "What are you listing?" answered on the photo-size page | client | **seller_type** (`prints` \| `embroidery` \| `photographed`), ad tags | Audience | each pick; readouts count the first per session |
| `kit_cta_click` | Photo-size offer's button pressed (opens the kit, same tab, type preset) | client | **placement** `photo_size`, product_type (`wall-art` \| `embroidery`), ad tags | Interest | — |

**Reading the funnel.** Drop-off between any start and its terminal event is abandonment *within* that step; a missing terminal event after `upload_picker_opened` means the visitor opened the file dialog and dismissed it (the browser fires no event for that, so absence is the signal). `duration_ms` / `ms_since_picker` / `wait_ms` give per-step timing without needing to difference GA4 event timestamps. Measured locally, `preview_requested → preview_viewed` runs ~6.7s — the longest in-page wait and the most likely abandonment point.

**Attribution:** UTM params + `gclid`/`fbclid` captured on the landing, appended to the checkout `FormData`, persisted on the order row, and carried through Stripe. CAC = ad spend ÷ `purchase` count.

**Google Ads conversions.** One Ads id, `AW-10904266222`. It belongs to Ads account **671-160-6591**, where the `etsy-listing-kit-test1` campaign runs. It is `gtag('config', …)`'d once, in `app/layout.tsx`, which covers every hub page including ELK. Guarded by `tests/etsy-listing-kit/ads-conversion.test.ts`.

**Correction, 2026-11-25.** From 2026-08-07 (PR #363) this plan and the code said ELK had its own Ads account, `AW-277034089`. The `Sign-up` action's event snippet in 671-160-6591, read live, shows `AW-10904266222/dX8MCLuApMQcEO7Lx88o`. Nothing recorded says where `AW-277034089` came from, and its owner is unknown. While it was in place no ELK sale could reach `Sign-up`.

| Ads action | Id | How it is fed |
| --- | --- | --- |
| `Etsy Listing Kit purchase` | 7917701953 | Created 2026-11-25. Event snippet `AW-10904266222/824ACMGWur8dEO7Lx88o`, fired by `trackAdsConversion()` on the result page once the order reaches `fulfilled`. `transaction_id = order.id` dedupes refreshes. Purchase, primary, counts every sale, uses the sale's value ($3 if missing), 90-day click window, data-driven. |
| `Etsy Listing Kit checkout started (web)` | 7931492591 | Created 2026-12-05. Event snippet `AW-10904266222/REHgCO_xg8YdEO7Lx88o`, fired by `trackCheckoutConversion()` on checkout submit, through `sendAdsConversion`, so visitors only. Begin checkout, secondary (reported, not bid on), one per click, $1 fixed value. |
| `Etsy Listing Kit checkout started` | 7917759574 | **Replaced 2026-12-05 by the webpage action above**, and removed in Google Ads once that deploy is live. It was a GA4 import of `FormSubmit` from Beck Harris Design (506820302, `G-120M120GDY`), which counted every browser, Katy's included. The code no longer sends `FormSubmit`. |
| `SwiftSketchAI (web) FormSubmit` | 6657647682 | **Old import, removed in Google Ads 2026-11-25.** It read GA4 SwiftSketchAI (408528688), which receives no data, and had 0 conversions all-time. |

`Sign-up` (7659388987, `AW-10904266222/dX8MCLuApMQcEO7Lx88o`) now belongs to simple-seed-organizer alone, which fires it when an account is created. The seed code sends no value, so the fallback applies to every signup. It was the kit's $3 until 2026-11-25 and is now $0: signups still count, with no revenue attached.

`Etsy Listing Kit purchase` and `Sign-up` are both in account-default goals, so a campaign using the account defaults would count both. Since 2026-11-25 each campaign has its own goal instead: `SSO-validation-phase1` uses Sign-ups (it had no goal selected), and `etsy-listing-kit-test1` uses Purchases (it was on Sign-ups). The kit campaign bids Maximize clicks, so its goal affects reporting only. A new campaign still starts from the account defaults, so set its goal too.

**Whose events:** every client event carries `traffic_type` (`visitor`, `internal` or `dev`), and readouts count visitors. Katy's browsers are marked by signing in to `/admin`; nothing is blocked except Google Ads conversions, which go out for visitors only (`sendAdsConversion` in `lib/analytics/ga.ts`). The server purchase event is first-party (no cookie) and carries no traffic type yet.

**Verification:** GA4 realtime should show `landing_view → checkout_started → purchase`; the server `purchase` carries `transaction_id = order.id` so it de-dupes against any client purchase event.
