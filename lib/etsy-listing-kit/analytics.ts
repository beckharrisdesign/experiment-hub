/**
 * Typed funnel analytics for Etsy Listing Kit. The funnel IS the primary KPI
 * (ad → checkout conversion + CAC), so events are named/typed here — but the
 * client transport reuses the hub's existing GA helper (no second analytics
 * system). The server-side verified purchase uses the GA4 Measurement Protocol.
 * All no-op safely when GA isn't configured — nothing is faked.
 */
import { sendAdsConversion, GOOGLE_ADS_ID } from '../analytics/ga';
import { createExperimentTracker } from '../analytics/experiment';
import { serverMeasurement } from '../analytics/server';
import { attributionFromLocation as sharedAttribution } from '../analytics/attribution';
import { parseTrafficType } from '../analytics/traffic';
import { EXPERIMENT_ID, PRICE_CENTS, CURRENCY } from './config';

/**
 * Google Ads conversion "Etsy Listing Kit purchase" (action id 7917701953) =
 * paid image view delivered. Both halves come from the action's event snippet
 * in Google Ads (account 671-160-6591), read live 2026-11-25. Seed Organizer's
 * signups go to a different action, "Sign-up".
 */
export const ADS_CONVERSION_PURCHASE = `${GOOGLE_ADS_ID}/824ACMGWur8dEO7Lx88o`;

/**
 * Google Ads conversion "Etsy Listing Kit checkout started (web)" (action id
 * 7931492591) = the pay button pressed. A webpage action, secondary, one per
 * click. send_to read from its event snippet in Ads account 671-160-6591,
 * 2026-12-05. It replaces the imported GA4 `FormSubmit` action 7917759574,
 * which counted every browser (instrument-from-day-one 3.12, D7).
 */
export const ADS_CONVERSION_CHECKOUT_STARTED = `${GOOGLE_ADS_ID}/REHgCO_xg8YdEO7Lx88o`;

/**
 * Funnel events. Every step a visitor can *attempt* has a start event and a
 * terminal event (success or failure) so the funnel measures both duration and
 * drop-off. A step with only a success event is invisible when it fails or when
 * the visitor abandons mid-step — that was the gap this list closes.
 *
 *   landing_view
 *     └─ upload_picker_opened → upload_started | upload_rejected
 *          └─ preview_requested → preview_viewed | preview_failed
 *               └─ checkout_started (+Ads conversion) → [Stripe] | checkout_failed
 *                    └─ result_delivered → download_clicked | restart_clicked | processing_failed
 *                       payment_cancelled (returned from Stripe unpaid)
 */
export const EVENTS = [
  'landing_view',
  'upload_picker_opened',
  'upload_started',
  'upload_rejected',
  'preview_requested',
  'preview_viewed',
  'preview_failed',
  'checkout_started',
  'checkout_failed',
  'payment_completed',
  'result_delivered',
  'download_clicked',
  'restart_clicked',
  'payment_cancelled',
  'processing_failed',
  // elk-listing-evaluation funnel (spec: evaluation events fire without PII)
  'evaluation_started',
  'evaluation_completed',
  'evaluation_failed',
  /** Superseded by kit_cta_click (Figma 02.27 legend, E4) — kept for history. */
  'pack_offer_click',
  // First-pass instrumentation per the approved 02.27 legend (task 3.9):
  'kit_cta_click', // E4 — props.placement: hero_skip | report_offer | kit_box | photo_size (+ product_type)
  'generation_completed', // E7 — server-side; duration_ms, scene_count, wording_thin
  'copy_clicked', // E8 — props.block: title | tags | alt
  // elk-wall-art-pack 3.13: which type and vibe sellers pick (props.product_type, props.vibe, props.rerun)
  'product_type_chosen',
  'vibe_chosen',
  // elk-listing-copilot (design decision 14): the intake card's funnel. Each
  // carries props.intake_id; field_edited carries props.field, failure_shown props.code.
  'copilot_reading_shown',
  'copilot_fix_something',
  'copilot_field_edited',
  'copilot_looks_right',
  'copilot_failure_shown',
  // elk-photo-size-page (design decision 7): the photo-size page's funnel.
  // Both carry the visit's ad tags; seller_type_picked carries
  // props.seller_type: prints | embroidery | photographed.
  'photo_size_view',
  'seller_type_picked',
  // Sent server-side by trackPurchaseServer after a verified payment. The
  // Notion Success event row for this experiment names it.
  'purchase',
  /**
   * Fed the imported Ads action 7917759574 until 2026-12-05; superseded by
   * trackCheckoutConversion (3.12). Kept for history.
   */
  'FormSubmit',
] as const;

export type FunnelEvent = (typeof EVENTS)[number];

export const SLUG = EXPERIMENT_ID;

type EventProps = Record<string, string | number | boolean | undefined>;

/**
 * Client-side funnel event, tagged with the slug by the shared tracker.
 * `experiment_id` stays on every event so reports built on it keep working.
 */
export const track = createExperimentTracker(SLUG, EVENTS, {
  base: () => ({ experiment_id: EXPERIMENT_ID }),
});

/** sessionStorage key holding the visit's ad tags (one tab, one visit). */
const ATTRIBUTION_KEY = 'elk_attribution';

/**
 * Ad attribution for this visit (E1 capture + checkout pass-through). One
 * reader so landing_view props and checkout payloads can never drift apart.
 * The logic is shared with Landing Zone in lib/analytics/attribution.ts.
 */
export function attributionFromLocation(): Record<string, string | undefined> {
  return sharedAttribution(ATTRIBUTION_KEY);
}

/**
 * Google Ads "checkout started" conversion, fired on checkout submit (the pay
 * button) alongside the `checkout_started` funnel event. Goes through the
 * shared gate, so only a visitor's checkout reaches Ads (D7).
 */
export function trackCheckoutConversion(): void {
  sendAdsConversion(ADS_CONVERSION_CHECKOUT_STARTED);
}

/**
 * Google Ads conversion — fired when the paid image view loads (result page
 * reaches 'fulfilled'). transaction_id lets Google Ads dedupe page refreshes.
 * Goes through the shared gate, so only a visitor's purchase reaches Ads.
 */
export function trackAdsConversion(orderId: string): void {
  sendAdsConversion(ADS_CONVERSION_PURCHASE, {
    value: PRICE_CENTS / 100,
    currency: CURRENCY.toUpperCase(),
    transaction_id: orderId,
  });
}

/**
 * The order's traffic class as an event param (instrument-from-day-one 3.18).
 * The key is always present, so it replaces any `traffic_type` a caller put in
 * params. An order with no class (placed before migration 038) gets
 * `undefined`, which JSON drops, so readouts count it as unlabelled rather
 * than as a visitor.
 */
function trafficParam(trafficType: string | null | undefined): { traffic_type: string | undefined } {
  return { traffic_type: parseTrafficType(trafficType) ?? undefined };
}

/**
 * Server-side GA4 purchase event (Measurement Protocol) after verified payment.
 * Idempotency is the caller's responsibility (fire once per fulfilled order).
 */
export async function trackPurchaseServer(order: {
  id: string;
  amount_total?: number | null;
  currency?: string | null;
  click_id?: string | null;
  traffic_type?: string | null;
}): Promise<void> {
  const target = serverMeasurement();
  if (!target) return; // not configured for this deploy → no-op
  const { measurementId, apiSecret } = target;
  const value = (order.amount_total ?? PRICE_CENTS) / 100;
  const currency = (order.currency ?? CURRENCY).toUpperCase();
  try {
    await fetch(`https://www.google-analytics.com/mp/collect?measurement_id=${measurementId}&api_secret=${apiSecret}`, {
      method: 'POST',
      body: JSON.stringify({
        client_id: order.id,
        events: [{
          name: 'purchase',
          params: {
            transaction_id: order.id,
            value,
            currency,
            ...trafficParam(order.traffic_type),
            experiment_id: EXPERIMENT_ID,
            experiment_slug: SLUG,
            items: [{ item_id: EXPERIMENT_ID, item_name: 'Etsy Listing Kit — 6 images', price: value, quantity: 1 }],
          },
        }],
      }),
    });
  } catch {
    // analytics must never break fulfillment
  }
}

/**
 * Server-side funnel event via Measurement Protocol (E7 generation_completed
 * — the 02.27 legend's product-health number: the "about a minute" promise,
 * measured). Same no-op/never-throw posture as trackPurchaseServer.
 * `trafficType` is the order's class; it wins over a `traffic_type` in params.
 */
export async function trackServerEvent(
  clientId: string,
  event: FunnelEvent,
  params: EventProps,
  trafficType?: string | null,
): Promise<void> {
  const target = serverMeasurement();
  if (!target) return;
  const { measurementId, apiSecret } = target;
  try {
    await fetch(`https://www.google-analytics.com/mp/collect?measurement_id=${measurementId}&api_secret=${apiSecret}`, {
      method: 'POST',
      body: JSON.stringify({
        client_id: clientId,
        // Reserved fields last, so a caller can't re-attribute the event.
        events: [{ name: event, params: { ...params, ...trafficParam(trafficType), experiment_id: EXPERIMENT_ID, experiment_slug: SLUG } }],
      }),
    });
  } catch {
    // analytics must never break fulfillment
  }
}
