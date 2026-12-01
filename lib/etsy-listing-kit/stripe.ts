/**
 * Stripe for Etsy Listing Kit (server-only). The client and key handling are
 * the hub's shared ones (lib/stripe.ts); this path stays so the kit's routes
 * and test mocks keep one seam. The kit's webhook endpoint uses the default
 * STRIPE_WEBHOOK_SECRET_<MODE> secret.
 */
export { stripe, stripeMode, secretKey, isLiveMode, webhookSecret } from "../stripe";
