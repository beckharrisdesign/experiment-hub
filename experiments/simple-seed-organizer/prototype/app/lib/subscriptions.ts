import type Stripe from "stripe";
import type { SupabaseClient } from "@supabase/supabase-js";
import { buildPriceToTierMap, PLANS } from "@/lib/plans";

/**
 * Everything that writes the `subscriptions` table, server only.
 *
 * Each account has one row and one Stripe customer. A plan is always saved
 * from what Stripe says now, never from the copy inside a message, because
 * messages can arrive late, twice or out of order. Saving again does no harm.
 */

/** Best first. Someone with one of these has a plan, even if a renewal failed. */
const LIVE_STATUSES = ["active", "trialing", "past_due", "unpaid", "paused"];

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** Postgres: the account this row points to doesn't exist. */
const NO_SUCH_ACCOUNT = "23503";

const isLive = (sub: Stripe.Subscription) => LIVE_STATUSES.includes(sub.status);

const isMissingInStripe = (err: unknown) =>
  (err as { code?: string } | null)?.code === "resource_missing";

/** Payments from other products carry other kinds of reference. */
export function isAccountId(value: unknown): value is string {
  return typeof value === "string" && UUID.test(value);
}

export function idOf(value: string | { id: string } | null | undefined) {
  return typeof value === "string" ? value : value?.id;
}

interface SavedRow {
  user_id: string;
  stripe_customer_id: string | null;
  stripe_subscription_id: string | null;
}

async function readRow(
  db: SupabaseClient,
  column: "user_id" | "stripe_customer_id",
  value: string,
): Promise<SavedRow | null> {
  const { data, error } = await db
    .from("subscriptions")
    .select("user_id, stripe_customer_id, stripe_subscription_id")
    .eq(column, value)
    .maybeSingle();
  if (error) throw new Error(`Couldn't read subscriptions: ${error.message}`);
  return data;
}

async function writeRow(db: SupabaseClient, values: Record<string, unknown>) {
  const { error } = await db
    .from("subscriptions")
    .upsert(
      { ...values, updated_at: new Date().toISOString() },
      { onConflict: "user_id" },
    );
  if (!error) return;
  if (error.code === NO_SUCH_ACCOUNT) {
    // Trying again can't fix this one, so it's logged instead of thrown.
    console.error("[Subscriptions] No such account:", values.user_id);
    return;
  }
  throw new Error(`Couldn't save subscriptions: ${error.message}`);
}

/** Every subscription this customer has or had. Empty if Stripe has no such customer. */
async function listSubscriptions(
  stripe: Stripe,
  customerId: string,
  subscriptionId?: string,
): Promise<Stripe.Subscription[]> {
  let subs: Stripe.Subscription[] = [];
  try {
    const list = await stripe.subscriptions.list({
      customer: customerId,
      status: "all",
      limit: 100,
    });
    subs = list.data;
  } catch (err) {
    if (!isMissingInStripe(err)) throw err;
  }
  // Right after a payment, the list can be a moment behind.
  if (subscriptionId && !subs.some((sub) => sub.id === subscriptionId)) {
    subs = [...subs, await stripe.subscriptions.retrieve(subscriptionId)];
  }
  return subs;
}

interface SaveOptions {
  stripe: Stripe;
  db: SupabaseClient;
  userId: string;
  customerId: string;
  /** The subscription just paid for, when the caller knows it. */
  subscriptionId?: string;
}

/**
 * Save the plan that Stripe says this customer has to this account.
 * Throws if Stripe or the database can't be reached, so callers can report it.
 */
export async function saveSubscription({
  stripe,
  db,
  userId,
  customerId,
  subscriptionId,
}: SaveOptions): Promise<void> {
  const subs = await listSubscriptions(stripe, customerId, subscriptionId);
  const priceToTier = buildPriceToTierMap();
  const tierOf = (sub: Stripe.Subscription) =>
    priceToTier[sub.items.data[0]?.price?.id ?? ""];

  const live = subs
    .filter(isLive)
    .sort(
      (a, b) =>
        LIVE_STATUSES.indexOf(a.status) - LIVE_STATUSES.indexOf(b.status) ||
        b.created - a.created,
    );
  const current = live.find(tierOf);

  if (current) {
    const item = current.items.data[0];
    await writeRow(db, {
      user_id: userId,
      stripe_customer_id: customerId,
      stripe_subscription_id: current.id,
      stripe_price_id: item.price.id,
      tier: tierOf(current),
      status: current.status,
      current_period_end: item.current_period_end
        ? new Date(item.current_period_end * 1000).toISOString()
        : null,
      cancel_at_period_end: current.cancel_at_period_end,
    });
    return;
  }

  const row = await readRow(db, "user_id", userId);

  if (live.length > 0) {
    // A plan this app doesn't sell. Unless the saved plan has ended, leave it.
    console.warn(
      "[Subscriptions] Unknown price, saved plan left as it is:",
      live.map((sub) => sub.id),
    );
    const savedId = row?.stripe_subscription_id;
    if (!savedId || live.some((sub) => sub.id === savedId)) return;
  }

  // Nothing is live. That only ends the plan saved for this same customer.
  if (row?.stripe_customer_id !== customerId || !row.stripe_subscription_id) {
    return;
  }
  await writeRow(db, {
    user_id: userId,
    stripe_customer_id: customerId,
    stripe_subscription_id: null,
    stripe_price_id: null,
    tier: "Seed Stash Starter",
    status: "canceled",
    current_period_end: null,
    cancel_at_period_end: false,
  });
}

/** For messages that name only the customer: find the account, then save. */
export async function saveSubscriptionForCustomer({
  stripe,
  db,
  customerId,
}: Pick<SaveOptions, "stripe" | "db" | "customerId">): Promise<void> {
  const row = await readRow(db, "stripe_customer_id", customerId);
  if (!row) return;
  await saveSubscription({ stripe, db, userId: row.user_id, customerId });
}

/**
 * One key for presses close together, so Stripe answers them with one result.
 * It changes every few minutes because Stripe also repeats a saved error.
 */
function requestKey(kind: string, after: string) {
  const window = Math.floor(Date.now() / (5 * 60_000));
  return `${kind}-${after}-${window}`;
}

/** The account's one Stripe customer, made and saved if there isn't one. */
async function ensureCustomer(
  stripe: Stripe,
  db: SupabaseClient,
  user: { id: string; email: string },
): Promise<string> {
  const row = await readRow(db, "user_id", user.id);
  const savedId = row?.stripe_customer_id;
  if (savedId) {
    try {
      const saved = await stripe.customers.retrieve(savedId);
      if (!saved.deleted) return savedId;
    } catch (err) {
      if (!isMissingInStripe(err)) throw err;
    }
    // The customer is gone, and any plan went with it.
    await saveSubscription({
      stripe,
      db,
      userId: user.id,
      customerId: savedId,
    });
  }
  const customer = await stripe.customers.create(
    { email: user.email, metadata: { user_id: user.id } },
    {
      idempotencyKey: requestKey("customer", `${user.id}-${savedId ?? "new"}`),
    },
  );
  await writeRow(db, { user_id: user.id, stripe_customer_id: customer.id });
  return customer.id;
}

/**
 * Where Upgrade leads: the payment page, or the billing page for someone who
 * already has a plan. One account never has two pages it could pay on.
 */
export async function getUpgradeUrl({
  stripe,
  db,
  user,
  origin,
}: {
  stripe: Stripe;
  db: SupabaseClient;
  user: { id: string; email: string };
  origin: string;
}): Promise<string> {
  const priceId = PLANS.find((plan) => plan.id === "Home Garden")?.priceId;
  if (!priceId) throw new Error("The Home Garden price is not configured");

  const customerId = await ensureCustomer(stripe, db, user);

  const subs = await listSubscriptions(stripe, customerId);
  if (subs.some(isLive)) {
    // It may have been paid a moment ago and not be saved yet.
    await saveSubscription({ stripe, db, userId: user.id, customerId });
    return getBillingUrl({ stripe, customerId, origin });
  }

  const pages = await stripe.checkout.sessions.list({
    customer: customerId,
    limit: 100,
  });
  const open = pages.data.filter((page) => page.status === "open");
  const reusable = open.find(
    (page) =>
      page.url &&
      page.metadata?.price_id === priceId &&
      page.metadata?.origin === origin,
  );
  for (const page of open) {
    if (page !== reusable) await stripe.checkout.sessions.expire(page.id);
  }
  if (reusable?.url) return reusable.url;

  const page = await stripe.checkout.sessions.create(
    {
      mode: "subscription",
      customer: customerId,
      client_reference_id: user.id,
      line_items: [{ price: priceId, quantity: 1 }],
      success_url: `${origin}/api/stripe/return?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/pricing`,
      metadata: { price_id: priceId, origin },
    },
    {
      idempotencyKey: requestKey("checkout", pages.data[0]?.id ?? customerId),
    },
  );
  if (!page.url) throw new Error("Stripe opened no payment page");
  return page.url;
}

/** Stripe's page to manage the plan, card and receipts. */
export async function getBillingUrl({
  stripe,
  customerId,
  origin,
}: {
  stripe: Stripe;
  customerId: string;
  origin: string;
}): Promise<string> {
  const session = await stripe.billingPortal.sessions.create({
    customer: customerId,
    return_url: `${origin}/`,
  });
  return session.url;
}
