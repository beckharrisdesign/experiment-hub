import { NextRequest, NextResponse } from 'next/server';
import type Stripe from 'stripe';
import { BILLING_UNAVAILABLE } from '@/lib/plans';
import { stripe } from '@/lib/stripe';
import { createServerSupabaseClient } from '@/lib/supabase-server';
import { getSubscriptionInfo, hasBilling } from '@/lib/tier';
import { rateLimit } from '@/lib/rate-limit';

export async function POST(request: NextRequest) {
  if (!stripe) {
    return NextResponse.json(
      { error: 'Stripe is not configured' },
      { status: 500 }
    );
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return NextResponse.json({ error: 'Not configured' }, { status: 500 });
  }
  const { data: { user } } = await supabase.auth.getUser();
  if (!user?.email) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const rl = rateLimit(`stripe-subscription:${user.id}`, { windowMs: 60_000, max: 30 });
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Too many requests', message: 'Please wait a moment before trying again.' },
      { status: 429, headers: rl.retryAfter ? { 'Retry-After': String(rl.retryAfter) } : {} }
    );
  }

  try {
    // The plan comes from the account's own row. The browser never gets the customer ID.
    const info = await getSubscriptionInfo(user.id, supabase);
    const { tier, status, currentPeriodEnd, cancelAtPeriodEnd } = info;

    if (!hasBilling(info)) {
      return NextResponse.json({
        tier,
        status,
        currentPeriodEnd: null,
        cancelAtPeriodEnd: false,
        hasBilling: false,
        invoices: [],
      });
    }

    // Invoice history still needs a direct Stripe call
    const invoices = await stripe.invoices.list({
      customer: info.stripeCustomerId,
      limit: 10,
      status: 'paid',
    });

    const invoiceList = invoices.data.map((inv: Stripe.Invoice) => ({
      id: inv.id,
      amountPaid: inv.amount_paid ? inv.amount_paid / 100 : 0,
      currency: inv.currency,
      date: inv.status_transitions?.paid_at
        ? new Date(inv.status_transitions.paid_at * 1000).toISOString()
        : null,
      hostedUrl: inv.hosted_invoice_url,
    }));

    return NextResponse.json({
      tier,
      status,
      currentPeriodEnd,
      cancelAtPeriodEnd,
      hasBilling: true,
      invoices: invoiceList,
    });
  } catch (err) {
    console.error('[Stripe Subscription] Failed:', err);
    return NextResponse.json({ error: BILLING_UNAVAILABLE }, { status: 500 });
  }
}
