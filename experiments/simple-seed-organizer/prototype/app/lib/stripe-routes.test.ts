/**
 * The payment routes from end to end, one group per requirement in
 * openspec/changes/simple-seed-ux-fixes/specs/seed-organizer-account-first.
 * Stripe and the database are stand-ins.
 */
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  FakeDb,
  FakeStripe,
  HOME_GARDEN_PRICE,
} from "./test-support/fake-billing";

const app = vi.hoisted(() => {
  process.env.NEXT_PUBLIC_STRIPE_PRICE_HOME_GARDEN_YEARLY = "price_home_garden";
  process.env.STRIPE_WEBHOOK_SECRET = "whsec_test";
  return {
    stripe: null as unknown,
    db: null as unknown,
    user: null as null | { id: string; email: string },
    signature: "good",
  };
});

vi.mock("@/lib/stripe", () => ({
  get stripe() {
    return app.stripe;
  },
}));
vi.mock("@/lib/supabase-server", () => ({
  createServerSupabaseClient: async () => ({
    auth: { getUser: async () => ({ data: { user: app.user } }) },
    from: (table: string) => (app.db as FakeDb).from(table),
  }),
}));
vi.mock("@/lib/supabase-admin", () => ({
  createAdminSupabaseClient: () => app.db,
}));
vi.mock("@/lib/rate-limit", () => ({
  rateLimit: () => ({ allowed: true, remaining: 1 }),
  getClientIp: () => "127.0.0.1",
}));
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ "stripe-signature": app.signature }),
}));

import { POST as checkoutRoute } from "@/app/api/stripe/checkout/route";
import { POST as portalRoute } from "@/app/api/stripe/portal/route";
import { GET as returnRoute } from "@/app/api/stripe/return/route";
import { POST as subscriptionRoute } from "@/app/api/stripe/subscription/route";
import { POST as webhookRoute } from "@/app/api/stripe/webhook/route";

const SITE = "https://seeds.test";
const ANA = {
  id: "11111111-1111-4111-8111-111111111111",
  email: "ana@example.test",
};
const BEN = {
  id: "22222222-2222-4222-8222-222222222222",
  email: "ben@example.test",
};

let stripe: FakeStripe;
let db: FakeDb;

function post(path: string, body?: unknown) {
  return new NextRequest(`${SITE}${path}`, {
    method: "POST",
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}
const upgrade = (body?: unknown) =>
  checkoutRoute(post("/api/stripe/checkout", body));
const comeBack = (sessionId?: string) =>
  returnRoute(
    new NextRequest(
      `${SITE}/api/stripe/return${sessionId ? `?session_id=${sessionId}` : ""}`,
    ),
  );
const message = (type: string, object: unknown) =>
  webhookRoute(post("/api/stripe/webhook", { type, data: { object } }));
const openPage = () =>
  [...stripe.sessionStore.values()].filter((s) => s.status === "open");
const plan = async () =>
  (await subscriptionRoute(post("/api/stripe/subscription"))).json();

/** Ana upgrades and pays. Stripe's message hasn't been delivered yet. */
async function anaPays() {
  app.user = ANA;
  await upgrade();
  return stripe.pay(openPage()[0].id);
}

beforeEach(() => {
  stripe = new FakeStripe();
  db = new FakeDb();
  app.stripe = stripe;
  app.db = db;
  app.user = null;
  app.signature = "good";
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "log").mockImplementation(() => {});
});

// ---------------------------------------------------------------------------
// Paying starts from an account
// ---------------------------------------------------------------------------

describe("checkout refuses anyone who isn't signed in", () => {
  it("answers 401 and never calls Stripe", async () => {
    const res = await upgrade({
      priceId: HOME_GARDEN_PRICE,
      customerEmail: "guest@example.test",
    });
    expect(res.status).toBe(401);
    expect(stripe.calls).toEqual([]);
    expect(db.rows.size).toBe(0);
  });
});

describe("someone signed in can still upgrade", () => {
  it("opens Home Garden with the account's own details", async () => {
    app.user = ANA;
    const res = await upgrade();
    const { url } = await res.json();
    const [session] = openPage();
    expect(res.status).toBe(200);
    expect(url).toBe(session.url);
    expect(session.params).toMatchObject({
      mode: "subscription",
      line_items: [{ price: HOME_GARDEN_PRICE, quantity: 1 }],
      client_reference_id: ANA.id,
      cancel_url: `${SITE}/pricing`,
      success_url: `${SITE}/api/stripe/return?session_id={CHECKOUT_SESSION_ID}`,
    });
    expect(stripe.customerStore.get(session.customer!)).toMatchObject({
      email: ANA.email,
    });
  });

  it("ignores a price, email or account sent by the browser", async () => {
    app.user = ANA;
    await upgrade({
      priceId: "price_one_cent",
      customerEmail: BEN.email,
      userId: BEN.id,
    });
    const [session] = openPage();
    expect(session.params.line_items).toEqual([
      { price: HOME_GARDEN_PRICE, quantity: 1 },
    ]);
    expect(session.client_reference_id).toBe(ANA.id);
    expect(stripe.customerStore.get(session.customer!)).toMatchObject({
      email: ANA.email,
    });
  });

  it("saves the customer on the account before the payment page opens", async () => {
    app.user = ANA;
    await upgrade();
    expect(db.rows.get(ANA.id)).toMatchObject({
      stripe_customer_id: openPage()[0].customer,
      status: "free",
      tier: "Seed Stash Starter",
    });
  });

  it("opens no payment page when the customer can't be saved", async () => {
    app.user = ANA;
    db.failSaves = 1;
    const res = await upgrade();
    expect(res.status).toBe(500);
    expect(stripe.sessionStore.size).toBe(0);
  });

  it("opens no payment page when the account's plan can't be read", async () => {
    app.user = ANA;
    db.failReads = true;
    const res = await upgrade();
    expect(res.status).toBe(500);
    expect(stripe.writes).toEqual([]);
  });

  it("makes a new customer when the saved one was deleted in Stripe", async () => {
    app.user = ANA;
    await upgrade();
    const old = openPage()[0].customer!;
    stripe.customerStore.set(old, { id: old, deleted: true });
    await upgrade();
    const saved = db.rows.get(ANA.id)?.stripe_customer_id;
    expect(saved).not.toBe(old);
    expect(openPage().some((s) => s.customer === saved)).toBe(true);
  });

  it("lets someone who canceled pay again, on the same customer", async () => {
    const paid = await anaPays();
    await comeBack(paid.id);
    stripe.subscriptionStore.get(paid.subscription!)!.status = "canceled";
    await message("customer.subscription.deleted", { customer: paid.customer });
    await upgrade();
    expect(openPage()).toHaveLength(1);
    expect(openPage()[0].customer).toBe(paid.customer);
  });
});

// ---------------------------------------------------------------------------
// A payment always reaches the account that made it
// ---------------------------------------------------------------------------

describe("the plan is there when they come back", () => {
  it("shows Home Garden before Stripe's message arrives", async () => {
    const paid = await anaPays();
    const res = await comeBack(paid.id);
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe(`${SITE}/`);
    expect(await plan()).toMatchObject({ tier: "Home Garden" });
  });

  it("still opens the app when Stripe can't be reached, and catches up", async () => {
    const paid = await anaPays();
    stripe.down = true;
    const res = await comeBack(paid.id);
    expect(res.headers.get("location")).toBe(`${SITE}/`);
    expect(db.rows.get(ANA.id)).toMatchObject({ status: "free" });

    stripe.down = false;
    await message("checkout.session.completed", paid);
    expect(await plan()).toMatchObject({ tier: "Home Garden" });
  });

  it("saves nothing for someone else's payment", async () => {
    const paid = await anaPays();
    app.user = BEN;
    const res = await comeBack(paid.id);
    expect(res.headers.get("location")).toBe(`${SITE}/`);
    expect(db.rows.has(BEN.id)).toBe(false);
    expect(await plan()).toMatchObject({ tier: "Seed Stash Starter" });
  });

  it("saves nothing without a sign-in, and doesn't ask Stripe", async () => {
    const paid = await anaPays();
    app.user = null;
    const before = stripe.calls.length;
    const res = await comeBack(paid.id);
    expect(res.headers.get("location")).toBe(`${SITE}/`);
    expect(stripe.calls).toHaveLength(before);
    expect(db.rows.get(ANA.id)).toMatchObject({ status: "free" });
  });

  it("saves nothing for a payment page that wasn't paid", async () => {
    app.user = ANA;
    await upgrade();
    await comeBack(openPage()[0].id);
    expect(db.rows.get(ANA.id)).toMatchObject({ status: "free" });
  });

  it("opens the app for a missing or made-up payment ID", async () => {
    app.user = ANA;
    for (const id of [undefined, "cs_made_up"]) {
      const res = await comeBack(id);
      expect(res.headers.get("location")).toBe(`${SITE}/`);
    }
    expect(db.rows.size).toBe(0);
  });
});

describe("a failed save is tried again", () => {
  it("answers 500, then saves the plan when Stripe sends it again", async () => {
    const paid = await anaPays();
    db.failSaves = 1;
    const first = await message("checkout.session.completed", paid);
    expect(first.status).toBe(500);
    expect(db.rows.get(ANA.id)).toMatchObject({ status: "free" });

    const second = await message("checkout.session.completed", paid);
    expect(second.status).toBe(200);
    expect(await plan()).toMatchObject({ tier: "Home Garden" });
  });

  it("answers 500 when a renewal or a cancel can't be saved", async () => {
    const paid = await anaPays();
    await comeBack(paid.id);
    for (const type of [
      "customer.subscription.updated",
      "customer.subscription.deleted",
    ]) {
      db.failSaves = 1;
      const res = await message(type, { customer: paid.customer });
      expect(res.status).toBe(500);
    }
  });

  it("copes with messages that arrive twice or in the wrong order", async () => {
    const paid = await anaPays();
    const sub = stripe.subscriptionStore.get(paid.subscription!)!;
    // This copy says "incomplete", but by now Stripe has it as active.
    await message("customer.subscription.updated", {
      ...sub,
      status: "incomplete",
    });
    await message("checkout.session.completed", paid);
    await message("checkout.session.completed", paid);
    await message("customer.subscription.updated", {
      ...sub,
      status: "incomplete",
    });
    expect(await plan()).toMatchObject({
      tier: "Home Garden",
      status: "active",
    });
  });

  it("logs a payment with no account and answers 200", async () => {
    const res = await message("checkout.session.completed", {
      id: "cs_guest",
      mode: "subscription",
      client_reference_id: null,
      customer: "cus_guest",
      subscription: "sub_guest",
    });
    expect(res.status).toBe(200);
    expect(console.warn).toHaveBeenCalled();
    expect(db.rows.size).toBe(0);
  });

  it("answers 200 to another product's payment", async () => {
    const res = await message("checkout.session.completed", {
      id: "cs_other",
      mode: "payment",
      client_reference_id: "order-42",
      customer: "cus_other",
      subscription: null,
    });
    expect(res.status).toBe(200);
    expect(db.rows.size).toBe(0);
  });

  it("refuses a message that Stripe didn't sign", async () => {
    const paid = await anaPays();
    app.signature = "forged";
    const res = await message("checkout.session.completed", paid);
    expect(res.status).toBe(400);
    expect(db.rows.get(ANA.id)).toMatchObject({ status: "free" });
  });
});

describe("nobody pays twice for the same plan", () => {
  it("opens the billing page for someone already on Home Garden", async () => {
    const paid = await anaPays();
    await comeBack(paid.id);
    const res = await upgrade();
    expect((await res.json()).url).toBe(
      `https://billing.test/${paid.customer}`,
    );
    expect(openPage()).toHaveLength(0);
  });

  it("knows about a payment that hasn't been saved yet, and saves it", async () => {
    const paid = await anaPays();
    const res = await upgrade();
    expect((await res.json()).url).toBe(
      `https://billing.test/${paid.customer}`,
    );
    expect(openPage()).toHaveLength(0);
    expect(await plan()).toMatchObject({ tier: "Home Garden" });
  });

  it.each(["trialing", "past_due", "unpaid", "paused"])(
    "opens the billing page when the plan is %s",
    async (status) => {
      const paid = await anaPays();
      stripe.subscriptionStore.get(paid.subscription!)!.status = status;
      const res = await upgrade();
      expect((await res.json()).url).toContain("https://billing.test/");
      expect(openPage()).toHaveLength(0);
    },
  );

  it("reuses a payment page that's still open", async () => {
    app.user = ANA;
    const first = await (await upgrade()).json();
    const second = await (await upgrade()).json();
    expect(second.url).toBe(first.url);
    expect(stripe.sessionStore.size).toBe(1);
  });

  it("closes an open page that has an old price before opening a new one", async () => {
    app.user = ANA;
    await upgrade();
    const old = openPage()[0];
    old.metadata.price_id = "price_last_year";
    await upgrade();
    expect(old.status).toBe("expired");
    expect(openPage()).toHaveLength(1);
  });

  it("opens one page when Upgrade is pressed twice at once", async () => {
    app.user = ANA;
    const [a, b] = await Promise.all([upgrade(), upgrade()]);
    expect((await a.json()).url).toBe((await b.json()).url);
    expect(stripe.sessionStore.size).toBe(1);
    expect(stripe.customerStore.size).toBe(1);
  });
});

// ---------------------------------------------------------------------------
// Plan and billing come from the account's own record
// ---------------------------------------------------------------------------

describe("profile shows the account's own billing", () => {
  it("shows the saved plan and that customer's receipts", async () => {
    const paid = await anaPays();
    await comeBack(paid.id);
    const answer = await plan();
    expect(answer).toMatchObject({
      tier: "Home Garden",
      status: "active",
      hasBilling: true,
      invoices: [{ id: `in_${paid.customer}`, amountPaid: 15 }],
    });
    expect(JSON.stringify(Object.keys(answer))).not.toContain("customerId");
  });

  it("never searches Stripe by email", async () => {
    stripe.customerStore.set("cus_guest", {
      id: "cus_guest",
      email: ANA.email,
    });
    stripe.addSubscription("cus_guest");
    app.user = ANA;
    expect(await plan()).toMatchObject({
      tier: "Seed Stash Starter",
      hasBilling: false,
      invoices: [],
    });
    expect(stripe.calls).toEqual([]);
  });

  it("opens the billing page of the customer on the account's row", async () => {
    const paid = await anaPays();
    await comeBack(paid.id);
    const res = await portalRoute(
      post("/api/stripe/portal", { customerId: "cus_someone_else" }),
    );
    expect((await res.json()).url).toBe(
      `https://billing.test/${paid.customer}`,
    );
  });

  it("has no billing page for someone who only opened a payment page", async () => {
    app.user = ANA;
    await upgrade();
    expect(await plan()).toMatchObject({ hasBilling: false });
    const res = await portalRoute(post("/api/stripe/portal"));
    expect(res.status).toBe(404);
  });

  it("keeps billing and receipts for someone who canceled", async () => {
    const paid = await anaPays();
    await comeBack(paid.id);
    stripe.subscriptionStore.get(paid.subscription!)!.status = "canceled";
    await message("customer.subscription.deleted", { customer: paid.customer });
    expect(await plan()).toMatchObject({
      tier: "Seed Stash Starter",
      status: "canceled",
      hasBilling: true,
    });
  });

  it("refuses both to anyone who isn't signed in", async () => {
    expect(
      (await subscriptionRoute(post("/api/stripe/subscription"))).status,
    ).toBe(401);
    expect((await portalRoute(post("/api/stripe/portal"))).status).toBe(401);
  });

  it("says so when the plan can't be read, instead of showing the free plan", async () => {
    app.user = ANA;
    db.failReads = true;
    const res = await subscriptionRoute(post("/api/stripe/subscription"));
    expect(res.status).toBe(500);
    expect((await res.json()).tier).toBeUndefined();
  });
});

describe("people who already pay keep their plan", () => {
  it("reads a row saved before this change without touching it", async () => {
    const before = {
      user_id: ANA.id,
      stripe_customer_id: "cus_existing",
      stripe_subscription_id: "sub_existing",
      stripe_price_id: HOME_GARDEN_PRICE,
      tier: "Home Garden",
      status: "active",
      current_period_end: "2027-06-01T00:00:00.000Z",
      cancel_at_period_end: false,
    };
    db.rows.set(ANA.id, { ...before });
    app.user = ANA;
    expect(await plan()).toMatchObject({
      tier: "Home Garden",
      hasBilling: true,
    });
    expect(db.rows.get(ANA.id)).toEqual(before);
    const res = await portalRoute(post("/api/stripe/portal"));
    expect((await res.json()).url).toBe("https://billing.test/cus_existing");
  });

  it("keeps it through the next renewal message", async () => {
    stripe.customerStore.set("cus_existing", { id: "cus_existing" });
    const sub = stripe.addSubscription("cus_existing");
    db.rows.set(ANA.id, {
      user_id: ANA.id,
      stripe_customer_id: "cus_existing",
      stripe_subscription_id: sub.id,
      tier: "Home Garden",
      status: "active",
    });
    await message("customer.subscription.updated", sub);
    app.user = ANA;
    expect(await plan()).toMatchObject({ tier: "Home Garden" });
  });
});
