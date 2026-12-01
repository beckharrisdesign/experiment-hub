import Stripe from 'stripe';

/**
 * The app's one Stripe client (server-only). Null when STRIPE_SECRET_KEY is
 * unset, so each route can answer "not configured" instead of throwing.
 * Before 2026-12-01 each Stripe route and lib/tier.ts built its own copy.
 */
export const stripe = process.env.STRIPE_SECRET_KEY
  ? new Stripe(process.env.STRIPE_SECRET_KEY)
  : null;
