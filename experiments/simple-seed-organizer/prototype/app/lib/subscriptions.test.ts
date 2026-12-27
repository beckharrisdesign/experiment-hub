import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  FakeDb,
  FakeStripe,
  HOME_GARDEN_PRICE,
} from "./test-support/fake-billing";

// plans.ts reads the price when it loads, before any test runs.
vi.hoisted(() => {
  process.env.NEXT_PUBLIC_STRIPE_PRICE_HOME_GARDEN_YEARLY = "price_home_garden";
});

import { saveSubscription, saveSubscriptionForCustomer } from "./subscriptions";

const USER = "11111111-1111-4111-8111-111111111111";

let stripe: FakeStripe;
let db: FakeDb;
let customer: string;

const save = (subscriptionId?: string) =>
  saveSubscription({
    stripe: stripe as never,
    db: db as never,
    userId: USER,
    customerId: customer,
    subscriptionId,
  });
const row = () => db.rows.get(USER);

beforeEach(async () => {
  stripe = new FakeStripe();
  db = new FakeDb();
  customer = (await stripe.customers.create({ email: "a@example.test" }))
    .id as string;
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("saveSubscription", () => {
  it("saves an active Home Garden plan to the account", async () => {
    const sub = stripe.addSubscription(customer);
    await save();
    expect(row()).toMatchObject({
      user_id: USER,
      stripe_customer_id: customer,
      stripe_subscription_id: sub.id,
      stripe_price_id: HOME_GARDEN_PRICE,
      tier: "Home Garden",
      status: "active",
      cancel_at_period_end: false,
    });
    expect(row()?.current_period_end).toMatch(/^\d{4}-\d\d-\d\dT/);
  });

  it("gives the same result when it runs twice", async () => {
    stripe.addSubscription(customer);
    await save();
    const { updated_at: _first, ...first } = row()!;
    await save();
    const { updated_at: _second, ...second } = row()!;
    expect(second).toEqual(first);
  });

  it("keeps the active plan when a newer duplicate was canceled", async () => {
    const kept = stripe.addSubscription(customer);
    stripe.addSubscription(customer, { status: "canceled" });
    await save();
    expect(row()).toMatchObject({
      stripe_subscription_id: kept.id,
      tier: "Home Garden",
      status: "active",
    });
  });

  it("goes back to the free plan once the only plan is canceled", async () => {
    const sub = stripe.addSubscription(customer);
    await save();
    sub.status = "canceled";
    await save();
    expect(row()).toMatchObject({
      stripe_customer_id: customer,
      stripe_subscription_id: null,
      stripe_price_id: null,
      tier: "Seed Stash Starter",
      status: "canceled",
      current_period_end: null,
    });
  });

  it("goes back to the free plan when the customer is gone from Stripe", async () => {
    stripe.addSubscription(customer);
    await save();
    stripe.customerStore.delete(customer);
    stripe.subscriptionStore.clear();
    await save();
    expect(row()).toMatchObject({
      tier: "Seed Stash Starter",
      status: "canceled",
    });
  });

  it("keeps the real status when a renewal failed", async () => {
    stripe.addSubscription(customer, { status: "past_due" });
    await save();
    expect(row()).toMatchObject({ tier: "Home Garden", status: "past_due" });
  });

  it("leaves the saved plan alone when it doesn't know the price", async () => {
    const sub = stripe.addSubscription(customer);
    await save();
    sub.items.data[0].price.id = "price_from_somewhere_else";
    await save();
    expect(row()).toMatchObject({ tier: "Home Garden", status: "active" });
    expect(console.warn).toHaveBeenCalled();
  });

  it("saves nothing for someone who never finished paying", async () => {
    stripe.addSubscription(customer, { status: "incomplete" });
    await save();
    expect(row()).toBeUndefined();
  });

  it("finds a new plan that Stripe's list doesn't show yet", async () => {
    const sub = stripe.addSubscription(customer);
    vi.spyOn(stripe.subscriptions, "list").mockResolvedValue({ data: [] });
    await save(sub.id);
    expect(row()).toMatchObject({ tier: "Home Garden", status: "active" });
  });

  it("never lets an ended plan on another customer replace an active one", async () => {
    stripe.addSubscription(customer);
    await save();
    const other = (await stripe.customers.create({})).id as string;
    stripe.addSubscription(other, { status: "canceled" });
    await saveSubscription({
      stripe: stripe as never,
      db: db as never,
      userId: USER,
      customerId: other,
    });
    expect(row()).toMatchObject({
      stripe_customer_id: customer,
      status: "active",
    });
  });

  it("throws when the save fails, so the caller can report it", async () => {
    stripe.addSubscription(customer);
    db.failSaves = 1;
    await expect(save()).rejects.toThrow();
  });

  it("doesn't throw for an account that no longer exists", async () => {
    stripe.addSubscription(customer);
    db.deletedUsers.add(USER);
    await expect(save()).resolves.toBeUndefined();
    expect(console.error).toHaveBeenCalled();
  });

  it("throws when Stripe can't be reached", async () => {
    stripe.down = true;
    await expect(save()).rejects.toThrow();
  });
});

describe("saveSubscriptionForCustomer", () => {
  const saveFor = (id: string) =>
    saveSubscriptionForCustomer({
      stripe: stripe as never,
      db: db as never,
      customerId: id,
    });

  it("finds the account by the customer saved on it", async () => {
    db.rows.set(USER, { user_id: USER, stripe_customer_id: customer });
    stripe.addSubscription(customer);
    await saveFor(customer);
    expect(row()).toMatchObject({ tier: "Home Garden", status: "active" });
  });

  it("ignores a customer that belongs to no account here", async () => {
    stripe.addSubscription(customer);
    await saveFor(customer);
    expect(db.rows.size).toBe(0);
  });

  it("throws when the account can't be read", async () => {
    db.failReads = true;
    await expect(saveFor(customer)).rejects.toThrow();
  });
});
