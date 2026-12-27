import { NextRequest, NextResponse } from 'next/server';
import { BILLING_UNAVAILABLE } from '@/lib/plans';
import { stripe } from '@/lib/stripe';
import { getBillingUrl } from '@/lib/subscriptions';
import { createServerSupabaseClient } from '@/lib/supabase-server';
import { getSubscriptionInfo, hasBilling } from '@/lib/tier';
import { rateLimit } from '@/lib/rate-limit';

/**
 * POST /api/stripe/portal
 * Opens Stripe's billing page for the customer saved on the signed-in account.
 */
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

  const rl = rateLimit(`stripe-portal:${user.id}`, { windowMs: 60_000, max: 20 });
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Too many requests', message: 'Please wait a moment before trying again.' },
      { status: 429, headers: rl.retryAfter ? { 'Retry-After': String(rl.retryAfter) } : {} }
    );
  }

  try {
    const info = await getSubscriptionInfo(user.id, supabase);
    if (!hasBilling(info)) {
      return NextResponse.json({ error: 'No billing for this account' }, { status: 404 });
    }
    const url = await getBillingUrl({
      stripe,
      customerId: info.stripeCustomerId,
      origin: request.nextUrl.origin,
    });
    return NextResponse.json({ url });
  } catch (err) {
    console.error('[Stripe Portal] Failed:', err);
    return NextResponse.json({ error: BILLING_UNAVAILABLE }, { status: 500 });
  }
}
