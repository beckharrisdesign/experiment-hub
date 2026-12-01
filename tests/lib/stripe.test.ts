/**
 * The hub's one Stripe client: lib/stripe.ts (review queue #33).
 *
 * The secret key pair is shared by every hub experiment; each experiment
 * keeps its own webhook signing secret, because Stripe signs per endpoint.
 * The last block keeps new client copies from creeping back.
 */
import { describe, it, expect, vi, afterEach } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

vi.mock("stripe", () => ({
  default: class {
    constructor(public key: string) {}
  },
}));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

async function load() {
  return import("@/lib/stripe");
}

function clearStripeEnv() {
  for (const k of [
    "STRIPE_MODE",
    "STRIPE_SECRET_KEY",
    "STRIPE_SECRET_KEY_TEST",
    "STRIPE_SECRET_KEY_LIVE",
    "STRIPE_WEBHOOK_SECRET",
    "STRIPE_WEBHOOK_SECRET_TEST",
    "STRIPE_WEBHOOK_SECRET_LIVE",
    "ESP_STRIPE_WEBHOOK_SECRET",
    "ESP_STRIPE_WEBHOOK_SECRET_TEST",
    "ESP_STRIPE_WEBHOOK_SECRET_LIVE",
  ]) {
    vi.stubEnv(k, "");
  }
}

describe("stripeMode", () => {
  it("is test unless STRIPE_MODE is live", async () => {
    clearStripeEnv();
    const { stripeMode } = await load();
    expect(stripeMode()).toBe("test");
    vi.stubEnv("STRIPE_MODE", "LIVE");
    expect(stripeMode()).toBe("live");
  });
});

describe("secretKey", () => {
  it("uses the key for the current mode, falling back to the unsuffixed key", async () => {
    clearStripeEnv();
    const { secretKey } = await load();
    vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_old");
    expect(secretKey()).toBe("sk_test_old");
    vi.stubEnv("STRIPE_SECRET_KEY_TEST", "sk_test_new");
    expect(secretKey()).toBe("sk_test_new");
    vi.stubEnv("STRIPE_MODE", "live");
    vi.stubEnv("STRIPE_SECRET_KEY_LIVE", "sk_live_x");
    expect(secretKey()).toBe("sk_live_x");
  });
});

describe("webhookSecret", () => {
  it("resolves the Etsy Listing Kit's endpoint secret by default", async () => {
    clearStripeEnv();
    const { webhookSecret } = await load();
    vi.stubEnv("STRIPE_WEBHOOK_SECRET_TEST", "whsec_elk_test");
    expect(webhookSecret()).toBe("whsec_elk_test");
  });

  it("resolves another endpoint's secret by its env prefix, per mode", async () => {
    clearStripeEnv();
    const { webhookSecret } = await load();
    vi.stubEnv("ESP_STRIPE_WEBHOOK_SECRET", "whsec_esp_any");
    expect(webhookSecret("ESP_STRIPE_WEBHOOK_SECRET")).toBe("whsec_esp_any");
    vi.stubEnv("STRIPE_MODE", "live");
    vi.stubEnv("ESP_STRIPE_WEBHOOK_SECRET_LIVE", "whsec_esp_live");
    expect(webhookSecret("ESP_STRIPE_WEBHOOK_SECRET")).toBe("whsec_esp_live");
  });
});

describe("the client", () => {
  it("is null without a secret key, so routes can return a clean 500", async () => {
    clearStripeEnv();
    const { stripe } = await load();
    expect(stripe).toBeNull();
  });

  it("is built from the resolved key", async () => {
    clearStripeEnv();
    vi.stubEnv("STRIPE_SECRET_KEY_TEST", "sk_test_abc");
    const { stripe } = await load();
    expect((stripe as unknown as { key: string }).key).toBe("sk_test_abc");
  });

  it("isLiveMode reads the key itself, not STRIPE_MODE", async () => {
    clearStripeEnv();
    const { isLiveMode } = await load();
    vi.stubEnv("STRIPE_SECRET_KEY_TEST", "rk_live_restricted");
    expect(isLiveMode()).toBe(true);
    vi.stubEnv("STRIPE_SECRET_KEY_TEST", "sk_test_abc");
    expect(isLiveMode()).toBe(false);
  });
});

describe("no second copy", () => {
  function sources(dir: string): string[] {
    return readdirSync(dir).flatMap((name) => {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) return sources(path);
      return /\.(ts|tsx)$/.test(name) ? [path] : [];
    });
  }

  it("only lib/stripe.ts builds a Stripe client in the hub's app and lib", () => {
    const root = process.cwd();
    const builders = [...sources(join(root, "app")), ...sources(join(root, "lib"))]
      .filter((file) => /new Stripe\(/.test(readFileSync(file, "utf8")))
      .map((file) => file.slice(root.length + 1));
    expect(builders).toEqual(["lib/stripe.ts"]);
  });
});
