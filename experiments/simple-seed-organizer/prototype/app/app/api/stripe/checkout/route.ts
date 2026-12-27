import { NextRequest, NextResponse } from 'next/server';
import { stripe } from '@/lib/stripe';
import { rateLimit } from '@/lib/rate-limit';
import { getUpgradeUrl } from '@/lib/subscriptions';
import { createAdminSupabaseClient } from '@/lib/supabase-admin';
import { createServerSupabaseClient } from '@/lib/supabase-server';

/**
 * POST /api/stripe/checkout
 * Where Upgrade leads, for someone signed in. The account, its email and the
 * price all come from the server, so the request has no body.
 */
export async function POST(request: NextRequest) {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return NextResponse.json({ error: 'Not configured' }, { status: 500 });
  }
  const { data: { user } } = await supabase.auth.getUser();
  if (!user?.email) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const rl = rateLimit(`checkout:${user.id}`, { windowMs: 60_000, max: 10 });
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Too many requests', message: 'Please wait a moment before trying again.' },
      { status: 429, headers: rl.retryAfter ? { 'Retry-After': String(rl.retryAfter) } : {} }
    );
  }

  const db = createAdminSupabaseClient();
  if (!stripe || !db) {
    console.error('[Stripe Checkout] STRIPE_SECRET_KEY or SUPABASE_SERVICE_ROLE_KEY is missing');
    return NextResponse.json({ error: 'Billing is not configured' }, { status: 500 });
  }

  try {
    const url = await getUpgradeUrl({
      stripe,
      db,
      user: { id: user.id, email: user.email },
      origin: request.nextUrl.origin,
    });
    return NextResponse.json({ url });
  } catch (err) {
    console.error('[Stripe Checkout] Failed:', err);
    return NextResponse.json({ error: 'Checkout failed' }, { status: 500 });
  }
}
