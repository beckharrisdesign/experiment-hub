import type { SupabaseClient } from '@supabase/supabase-js';
import { BILLING_UNAVAILABLE } from '@/lib/plans';

export interface SubscriptionInfo {
  tier: string;
  status: string;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  stripeCustomerId: string | null;
}

const FREE_INFO: SubscriptionInfo = {
  tier: 'Seed Stash Starter',
  status: 'free',
  currentPeriodEnd: null,
  cancelAtPeriodEnd: false,
  stripeCustomerId: null,
};

/**
 * The plan a user is on, by name. Throws when it can't be read.
 */
export async function getTierForUser(
  userId: string,
  supabase: SupabaseClient
): Promise<string> {
  const info = await getSubscriptionInfo(userId, supabase);
  return info.tier;
}

/**
 * The plan and billing state saved on the account's row, and nothing else.
 * lib/subscriptions.ts writes that row. No row means the free plan. A row that
 * can't be read throws, so nobody who pays is told that they don't.
 *
 * @param userId  Supabase auth user UUID
 * @param supabase  Supabase client (user session or admin)
 */
export async function getSubscriptionInfo(
  userId: string,
  supabase: SupabaseClient
): Promise<SubscriptionInfo> {
  const { data, error } = await supabase
    .from('subscriptions')
    .select('tier, status, current_period_end, cancel_at_period_end, stripe_customer_id')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) {
    console.error('[Tier] Could not read the plan:', error.message);
    throw new Error(BILLING_UNAVAILABLE);
  }
  if (!data) return FREE_INFO;

  const isActive = data.status === 'active' || data.status === 'trialing';
  return {
    tier: isActive ? data.tier : 'Seed Stash Starter',
    status: data.status,
    currentPeriodEnd: data.current_period_end ?? null,
    cancelAtPeriodEnd: data.cancel_at_period_end ?? false,
    stripeCustomerId: data.stripe_customer_id ?? null,
  };
}

/**
 * Whether there is anything on the billing page. Opening a payment page saves
 * a customer too, but the status stays 'free' until someone has had a plan.
 */
export function hasBilling(
  info: SubscriptionInfo
): info is SubscriptionInfo & { stripeCustomerId: string } {
  return info.stripeCustomerId !== null && info.status !== 'free';
}

/** First day of next calendar month (for free tier AI reset display). */
export function getFirstOfNextMonth(): string {
  const now = new Date();
  const next = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  return next.toISOString();
}
