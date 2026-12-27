import { NextRequest, NextResponse } from 'next/server';
import type Stripe from 'stripe';
import { stripe } from '@/lib/stripe';
import { headers } from 'next/headers';
import { createAdminSupabaseClient } from '@/lib/supabase-admin';
import {
  idOf,
  isAccountId,
  saveSubscription,
  saveSubscriptionForCustomer,
} from '@/lib/subscriptions';

/**
 * Stripe webhook handler.
 * A message only says that something changed. lib/subscriptions.ts then asks
 * Stripe for the current state and saves it to the account's row.
 *
 * Events handled:
 *   checkout.session.completed      → save the plan for the account that paid (client_reference_id)
 *   customer.subscription.updated  → save the plan again for that customer's account
 *   customer.subscription.deleted  → same, which ends the plan if nothing else is active
 *
 * A failed save answers 500, so Stripe sends the message again for up to three days.
 *
 * Setup: STRIPE_SETUP.md, section 6.
 */
export async function POST(request: NextRequest) {
  if (!stripe) {
    return NextResponse.json({ error: 'Stripe is not configured' }, { status: 500 });
  }

  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!webhookSecret) {
    return NextResponse.json(
      { error: 'STRIPE_WEBHOOK_SECRET is not set' },
      { status: 500 }
    );
  }

  // Verify Stripe signature
  let event: Stripe.Event;
  try {
    const stripeSignature = (await headers()).get('stripe-signature');
    if (!stripeSignature) {
      return NextResponse.json({ error: 'Missing stripe-signature header' }, { status: 400 });
    }
    const body = await request.text();
    event = stripe.webhooks.constructEvent(body, stripeSignature, webhookSecret);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unknown error';
    console.error('[Stripe Webhook] Signature verification failed:', msg);
    return NextResponse.json(
      { error: `Webhook signature verification failed: ${msg}` },
      { status: 400 }
    );
  }

  const permittedEvents = [
    'checkout.session.completed',
    'customer.subscription.updated',
    'customer.subscription.deleted',
  ];

  if (!permittedEvents.includes(event.type)) {
    return NextResponse.json({ received: true }, { status: 200 });
  }

  const db = createAdminSupabaseClient();
  if (!db) {
    console.error('[Stripe Webhook] Supabase admin client not configured — SUPABASE_SERVICE_ROLE_KEY missing');
    return NextResponse.json({ error: 'Database not configured' }, { status: 500 });
  }

  try {
    if (event.type === 'checkout.session.completed') {
      const session = event.data.object as Stripe.Checkout.Session;
      const userId = session.client_reference_id;
      const customerId = idOf(session.customer);
      const subscriptionId = idOf(session.subscription);

      if (!isAccountId(userId) || !customerId || !subscriptionId) {
        // A payment made without an account, or for another product. Trying
        // again can't fix it, so it's logged and answered with 200.
        console.warn('[Stripe Webhook] Payment with no account here:', session.id);
      } else {
        await saveSubscription({ stripe, db, userId, customerId, subscriptionId });
      }
    } else {
      const customerId = idOf((event.data.object as Stripe.Subscription).customer);
      if (customerId) await saveSubscriptionForCustomer({ stripe, db, customerId });
    }
  } catch (err) {
    console.error('[Stripe Webhook] Handler error:', err);
    return NextResponse.json({ error: 'Webhook handler failed' }, { status: 500 });
  }

  return NextResponse.json({ received: true }, { status: 200 });
}
