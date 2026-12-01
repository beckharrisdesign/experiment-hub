/**
 * Stripe for Estate Sale Planner (server-only). The client and key pair are
 * the hub's shared ones (lib/stripe.ts, STRIPE_SECRET_KEY_TEST / _LIVE flipped
 * by STRIPE_MODE).
 *
 * The webhook signing secret is this experiment's own: Stripe signs per
 * endpoint, and /estate-sale-planner/api/webhook is a different endpoint from
 * ELK's. ESP_STRIPE_WEBHOOK_SECRET_<MODE> in the registry.
 */
import { webhookSecret as endpointSecret } from "../stripe";

export { stripe, stripeMode, isLiveMode } from "../stripe";

export function webhookSecret(): string | undefined {
  return endpointSecret("ESP_STRIPE_WEBHOOK_SECRET");
}
