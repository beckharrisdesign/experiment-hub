# Stripe Setup Guide

This app uses Stripe for subscription billing. Follow these steps to wire it up.

## 1. Create Products & Prices in Stripe

1. Go to [https://dashboard.stripe.com](https://dashboard.stripe.com)
2. **Products** → **Add product**
3. Create one paid product (or reuse an existing one):

| Product Name     | Price  | Billing | Price ID (you'll copy this) |
|------------------|--------|---------|----------------------------|
| Home Garden      | $15/yr | Yearly  | `price_xxx`                 |

Pricing is a single paid plan billed yearly. For the product:
- Click **Add product**
- Name it "Home Garden"
- Under **Pricing**, add a **Recurring** price of **$15** with a **Yearly** interval
- Click **Save**
- Copy the **Price ID** (starts with `price_`) — you'll need it for the env var below

**Tip:** Use **Test mode** (toggle in top-right) while developing. Switch to Live when ready.

## 2. Get Your API Keys

1. In Stripe Dashboard, go to **Developers** → **API keys**
2. Copy:
   - **Publishable key** (starts with `pk_test_` or `pk_live_`)
   - **Secret key** (starts with `sk_test_` or `sk_live_`) — click **Reveal** if hidden

**Never** commit the secret key or expose it to the client. It stays in `.env.local` and is only used in API routes.

## 3. Add Environment Variables

Add these to `.env.local` in `prototype/app/`:

```bash
# Stripe
STRIPE_SECRET_KEY=sk_test_xxxxxxxxxxxx
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_xxxxxxxxxxxx

# Price ID (from step 1) — the single $15/year paid plan
NEXT_PUBLIC_STRIPE_PRICE_HOME_GARDEN_YEARLY=price_xxxxxxxxxxxx
```

Replace the `price_xxx` value with the actual Price ID from your Stripe product.

## 4. Install Stripe

From `prototype/app/`:

```bash
npm install stripe
```

## 5. Verify Setup

Paying starts from an account. The landing page never opens a payment page: both plan buttons lead to the sign-up form.

**Test against a test database, never the live one.** A test payment saves a test customer on the account's row, and live Stripe doesn't know that customer. `SUPABASE_SERVICE_ROLE_KEY` has to be set, because Upgrade saves the customer before the payment page opens.

1. Restart your Next.js dev server
2. Create an account, then open **Pricing** and click **Upgrade** on Home Garden
3. Stripe Checkout opens with the account's email filled in
4. Pay with one of [Stripe's test cards](https://docs.stripe.com/testing)
5. You come back through `/api/stripe/return`, and Profile shows Home Garden, even with no webhook running
6. Click **Upgrade** again, for example in an older tab. The billing page opens instead of a second payment

**Fallback:** If the price ID isn't set, the paid plan's button shows "Get started" for everyone.

## 6. Webhooks (Recommended for production)

The app includes a webhook handler at `/api/stripe/webhook` that handles:
- `checkout.session.completed` – new subscription created
- `customer.subscription.updated` – plan changed, renewed, etc.
- `customer.subscription.deleted` – subscription canceled

To enable:

1. **Developers** → **Webhooks** → **Add endpoint**
2. Endpoint URL: `https://your-domain.com/api/stripe/webhook`
3. Select events: `checkout.session.completed`, `customer.subscription.updated`, `customer.subscription.deleted`
4. Copy the **Signing secret** (starts with `whsec_`)
5. Add to `.env.local`: `STRIPE_WEBHOOK_SECRET=whsec_xxx`

For local testing, use the [Stripe CLI](https://stripe.com/docs/stripe-cli) to forward webhooks:

```bash
stripe listen --forward-to localhost:3009/api/stripe/webhook
```

The handler saves the plan to the `subscriptions` table (`supabase/migrations/005_subscriptions.sql`). It asks Stripe for the current state each time, so late or repeated messages do no harm. If a save fails it answers 500, and Stripe sends the message again for up to three days.

## 7. Stripe Customer Portal (for Profile "Manage subscription")

The Profile page shows subscription tier and recent charges, with a "Manage subscription" button that opens Stripe's Customer Portal. To enable it:

1. **Settings** → **Billing** → **Customer portal**
2. Configure branding, and enable features (subscription management, invoice history, payment method updates)
3. Save. The app creates portal sessions via `/api/stripe/portal`, for the customer saved on the signed-in account

---

## Troubleshooting

- **"No such price"**: Double-check the Price ID in env vars. It must match the product’s price in Stripe.
- **CORS or redirect errors**: Ensure `success_url` and `cancel_url` use your actual domain (or `http://localhost:3009` for dev).
- **Webhook signature errors**: Verify `STRIPE_WEBHOOK_SECRET` matches the endpoint’s signing secret.
