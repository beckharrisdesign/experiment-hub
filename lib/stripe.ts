/**
 * The hub's Stripe client (server-only), shared by every hub experiment that
 * takes payments. Moved here from lib/etsy-listing-kit/stripe.ts on
 * 2026-12-01 (review queue #33); the experiments' own stripe modules now
 * re-export it.
 *
 * Store BOTH test and live secrets once (STRIPE_SECRET_KEY_TEST / _LIVE) and
 * flip STRIPE_MODE to switch, with no editing of secret values. The client is
 * null when unconfigured so routes can return a clean 500.
 *
 * Webhook signing secrets are per endpoint, because Stripe signs per
 * endpoint: each experiment resolves its own with `webhookSecret(prefix)`.
 */
import Stripe from "stripe";

/** 'test' (default) or 'live', from STRIPE_MODE. */
export function stripeMode(): "test" | "live" {
  return (process.env.STRIPE_MODE || "").toLowerCase() === "live" ? "live" : "test";
}

/** Resolve the secret key for the current mode (with unsuffixed back-compat). */
export function secretKey(): string | undefined {
  const byMode =
    stripeMode() === "live" ? process.env.STRIPE_SECRET_KEY_LIVE : process.env.STRIPE_SECRET_KEY_TEST;
  return byMode || process.env.STRIPE_SECRET_KEY;
}

/**
 * Resolve an endpoint's webhook signing secret for the current mode:
 * `<prefix>_LIVE` or `<prefix>_TEST`, falling back to `<prefix>`. The default
 * prefix is the Etsy Listing Kit's endpoint; Estate Sale Planner passes
 * `ESP_STRIPE_WEBHOOK_SECRET`.
 */
export function webhookSecret(prefix = "STRIPE_WEBHOOK_SECRET"): string | undefined {
  const byMode = process.env[`${prefix}_${stripeMode() === "live" ? "LIVE" : "TEST"}`];
  return byMode || process.env[prefix];
}

const key = secretKey();
export const stripe = key ? new Stripe(key) : null;

/** True when the resolved key is a live (or restricted-live) key — ground truth. */
export function isLiveMode(): boolean {
  const k = secretKey() || "";
  return k.startsWith("sk_live_") || k.startsWith("rk_live_");
}
