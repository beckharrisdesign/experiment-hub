import { describe, it, expect, vi, afterEach } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe('stripe client', () => {
  it('is null without STRIPE_SECRET_KEY, so routes can answer "not configured"', async () => {
    vi.stubEnv('STRIPE_SECRET_KEY', '');
    const { stripe } = await import('./stripe');
    expect(stripe).toBeNull();
  });

  it('is a Stripe client when the key is set', async () => {
    vi.stubEnv('STRIPE_SECRET_KEY', 'sk_test_abc');
    const { stripe } = await import('./stripe');
    // Same module registry as ./stripe after the reset, so the same class.
    const { default: StripeClass } = await import('stripe');
    expect(stripe).toBeInstanceOf(StripeClass);
  });
});

describe('no second copy', () => {
  function sources(dir: string): string[] {
    return readdirSync(dir).flatMap((name) => {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) return sources(path);
      return /\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
    });
  }

  it('only lib/stripe.ts builds a Stripe client in app/ and lib/', () => {
    const root = join(__dirname, '..');
    const builders = [...sources(join(root, 'app')), ...sources(join(root, 'lib'))]
      .filter((file) => /new Stripe\(/.test(readFileSync(file, 'utf8')))
      .map((file) => file.slice(root.length + 1));
    expect(builders).toEqual(['lib/stripe.ts']);
  });
});
