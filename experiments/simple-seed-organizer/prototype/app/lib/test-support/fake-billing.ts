/**
 * Stand-ins for Stripe and for the `subscriptions` table, for tests only.
 * No request leaves the machine. Each one can be told to fail, and Stripe's
 * messages can be sent late, twice or in the wrong order.
 */

export const HOME_GARDEN_PRICE = "price_home_garden";
export const DAY = 24 * 60 * 60;

type Row = Record<string, unknown>;

function stripeError(message: string, code: string, statusCode: number) {
  return Object.assign(new Error(message), { code, statusCode });
}

export interface FakeSubscription {
  id: string;
  customer: string;
  status: string;
  created: number;
  cancel_at_period_end: boolean;
  items: { data: { price: { id: string }; current_period_end: number }[] };
}

export interface FakeSession {
  id: string;
  mode: string;
  status: "open" | "complete" | "expired";
  payment_status: "paid" | "unpaid";
  url: string | null;
  customer: string | null;
  subscription: string | null;
  client_reference_id: string | null;
  metadata: Record<string, string>;
  created: number;
  params: Record<string, unknown>;
}

export class FakeStripe {
  customerStore = new Map<string, Row>();
  subscriptionStore = new Map<string, FakeSubscription>();
  sessionStore = new Map<string, FakeSession>();
  /** Every call that makes or changes something, in order. */
  writes: string[] = [];
  /** Every call, reads included. */
  calls: string[] = [];
  /** Set to make the next calls fail, as if Stripe were down. */
  down = false;

  private ids = 0;
  private clock = 1_700_000_000;
  private idempotent = new Map<string, { params: string; result: unknown }>();

  private nextId(prefix: string) {
    this.ids += 1;
    return `${prefix}_${this.ids}`;
  }

  private async read<T>(name: string, run: () => T): Promise<T> {
    this.calls.push(name);
    await Promise.resolve();
    if (this.down) throw stripeError("Stripe is unreachable", "api_error", 500);
    return run();
  }

  private async write<T>(
    name: string,
    params: unknown,
    options: { idempotencyKey?: string } | undefined,
    run: () => T,
  ): Promise<T> {
    this.calls.push(name);
    await Promise.resolve();
    if (this.down) throw stripeError("Stripe is unreachable", "api_error", 500);
    const key = options?.idempotencyKey;
    const saved = key ? this.idempotent.get(key) : undefined;
    if (saved) {
      if (saved.params !== JSON.stringify(params)) {
        throw stripeError("Key reused with other details", "idempotency", 400);
      }
      return saved.result as T;
    }
    this.writes.push(name);
    const result = run();
    if (key) {
      this.idempotent.set(key, { params: JSON.stringify(params), result });
    }
    return result;
  }

  // -- What the test does as the customer, or as Stripe ----------------------

  addSubscription(
    customer: string,
    overrides: Partial<Omit<FakeSubscription, "items">> & {
      price?: string;
    } = {},
  ): FakeSubscription {
    const { price = HOME_GARDEN_PRICE, ...rest } = overrides;
    this.clock += 60;
    const sub: FakeSubscription = {
      id: this.nextId("sub"),
      customer,
      status: "active",
      created: this.clock,
      cancel_at_period_end: false,
      items: {
        data: [
          {
            price: { id: price },
            current_period_end: this.clock + 365 * DAY,
          },
        ],
      },
      ...rest,
    };
    this.subscriptionStore.set(sub.id, sub);
    return sub;
  }

  /** The customer pays on an open payment page. */
  pay(sessionId: string): FakeSession {
    const session = this.sessionStore.get(sessionId);
    if (!session || session.status !== "open") {
      throw new Error(`No open payment page ${sessionId}`);
    }
    session.customer ??= this.nextId("cus");
    if (!this.customerStore.has(session.customer)) {
      this.customerStore.set(session.customer, { id: session.customer });
    }
    const lineItems = session.params.line_items as { price: string }[];
    const sub = this.addSubscription(session.customer, {
      price: lineItems[0].price,
    });
    session.status = "complete";
    session.payment_status = "paid";
    session.url = null;
    session.subscription = sub.id;
    return session;
  }

  // -- The parts of Stripe's client that the app calls -----------------------

  customers = {
    create: (params: Row, options?: { idempotencyKey?: string }) =>
      this.write("customers.create", params, options, () => {
        const customer = { id: this.nextId("cus"), ...params };
        this.customerStore.set(customer.id, customer);
        return customer;
      }),
    retrieve: (id: string) =>
      this.read("customers.retrieve", () => {
        const customer = this.customerStore.get(id);
        if (!customer) {
          throw stripeError(`No such customer: ${id}`, "resource_missing", 404);
        }
        return customer;
      }),
    list: () =>
      this.read("customers.list", () => ({
        data: [...this.customerStore.values()],
      })),
  };

  subscriptions = {
    retrieve: (id: string) =>
      this.read("subscriptions.retrieve", () => {
        const sub = this.subscriptionStore.get(id);
        if (!sub) {
          throw stripeError(`No such subscription`, "resource_missing", 404);
        }
        return sub;
      }),
    list: (params: { customer: string }) =>
      this.read("subscriptions.list", () => {
        if (!this.customerStore.has(params.customer)) {
          throw stripeError(`No such customer`, "resource_missing", 404);
        }
        return {
          data: [...this.subscriptionStore.values()]
            .filter((sub) => sub.customer === params.customer)
            .sort((a, b) => b.created - a.created),
        };
      }),
  };

  checkout = {
    sessions: {
      create: (params: Row, options?: { idempotencyKey?: string }) =>
        this.write("checkout.sessions.create", params, options, () => {
          this.clock += 60;
          const id = this.nextId("cs");
          const session: FakeSession = {
            id,
            mode: params.mode as string,
            status: "open",
            payment_status: "unpaid",
            url: `https://checkout.test/${id}`,
            customer: (params.customer as string) ?? null,
            subscription: null,
            client_reference_id: (params.client_reference_id as string) ?? null,
            metadata: (params.metadata as Record<string, string>) ?? {},
            created: this.clock,
            params,
          };
          this.sessionStore.set(id, session);
          return session;
        }),
      retrieve: (id: string) =>
        this.read("checkout.sessions.retrieve", () => {
          const session = this.sessionStore.get(id);
          if (!session) {
            throw stripeError(`No such session`, "resource_missing", 404);
          }
          return session;
        }),
      list: (params: { customer: string }) =>
        this.read("checkout.sessions.list", () => ({
          data: [...this.sessionStore.values()]
            .filter((session) => session.customer === params.customer)
            .sort((a, b) => b.created - a.created),
        })),
      expire: (id: string) =>
        this.write("checkout.sessions.expire", id, undefined, () => {
          const session = this.sessionStore.get(id);
          if (session?.status !== "open") {
            throw stripeError(`Not open`, "invalid_request", 400);
          }
          session.status = "expired";
          session.url = null;
          return session;
        }),
    },
  };

  billingPortal = {
    sessions: {
      create: (params: { customer: string; return_url: string }) =>
        this.write("billingPortal.sessions.create", params, undefined, () => ({
          url: `https://billing.test/${params.customer}`,
        })),
    },
  };

  invoices = {
    list: (params: { customer: string }) =>
      this.read("invoices.list", () => ({
        data: [
          {
            id: `in_${params.customer}`,
            amount_paid: 1500,
            currency: "usd",
            status_transitions: { paid_at: 1_700_000_000 },
            hosted_invoice_url: `https://receipt.test/${params.customer}`,
          },
        ],
      })),
  };

  webhooks = {
    constructEvent: (body: string, signature: string) => {
      if (signature !== "good") throw new Error("Bad signature");
      return JSON.parse(body);
    },
  };
}

/** The `subscriptions` table, with the few calls the app makes on it. */
export class FakeDb {
  rows = new Map<string, Row>();
  failReads = false;
  /** How many of the next saves fail. */
  failSaves = 0;
  /** Accounts that no longer exist, so a save for them is refused. */
  deletedUsers = new Set<string>();

  from(table: string) {
    if (table !== "subscriptions") throw new Error(`Unexpected table ${table}`);
    const filters: [string, unknown][] = [];
    const query = {
      select: () => query,
      eq: (column: string, value: unknown) => {
        filters.push([column, value]);
        return query;
      },
      maybeSingle: async () => {
        if (this.failReads) {
          return { data: null, error: { message: "connection refused" } };
        }
        const match = [...this.rows.values()].find((row) =>
          filters.every(([column, value]) => row[column] === value),
        );
        return { data: match ? { ...match } : null, error: null };
      },
      upsert: async (values: Row) => {
        if (this.failSaves > 0) {
          this.failSaves -= 1;
          return { data: null, error: { message: "save failed" } };
        }
        const userId = values.user_id as string;
        if (this.deletedUsers.has(userId)) {
          return { data: null, error: { code: "23503", message: "no user" } };
        }
        const defaults = {
          stripe_subscription_id: null,
          stripe_price_id: null,
          tier: "Seed Stash Starter",
          status: "free",
          current_period_end: null,
          cancel_at_period_end: false,
        };
        this.rows.set(userId, {
          ...(this.rows.get(userId) ?? defaults),
          ...values,
        });
        return { data: null, error: null };
      },
    };
    return query;
  }
}
