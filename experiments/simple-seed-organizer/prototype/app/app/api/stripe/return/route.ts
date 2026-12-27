import { NextRequest, NextResponse } from 'next/server';
import { stripe } from '@/lib/stripe';
import { rateLimit } from '@/lib/rate-limit';
import { idOf, saveSubscription } from '@/lib/subscriptions';
import { createAdminSupabaseClient } from '@/lib/supabase-admin';
import { createServerSupabaseClient } from '@/lib/supabase-server';

/**
 * GET /api/stripe/return?session_id=…
 * Stripe sends people here after paying. The payment is confirmed and saved
 * before the app opens, so the plan is there even if the webhook is late.
 * Whatever happens, the app opens. The webhook saves anything missed here.
 */
export async function GET(request: NextRequest) {
  const openApp = NextResponse.redirect(new URL('/', request.nextUrl.origin), 303);

  const sessionId = request.nextUrl.searchParams.get('session_id');
  if (!sessionId || !stripe) return openApp;

  try {
    const supabase = await createServerSupabaseClient();
    const user = supabase ? (await supabase.auth.getUser()).data.user : null;
    const db = createAdminSupabaseClient();
    if (!user || !db) return openApp;
    if (!rateLimit(`stripe-return:${user.id}`, { windowMs: 60_000, max: 20 }).allowed) {
      return openApp;
    }

    const session = await stripe.checkout.sessions.retrieve(sessionId);
    const customerId = idOf(session.customer);
    const isTheirs = session.client_reference_id === user.id;
    const isPaid = session.status === 'complete' && session.payment_status !== 'unpaid';
    if (!isTheirs || !isPaid || !customerId) return openApp;

    await saveSubscription({
      stripe,
      db,
      userId: user.id,
      customerId,
      subscriptionId: idOf(session.subscription),
    });
  } catch (err) {
    console.error('[Stripe Return] Not confirmed, leaving it to the webhook:', err);
  }
  return openApp;
}
