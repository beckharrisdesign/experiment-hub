/**
 * Creates a website conversion action for an experiment, or finds the one
 * already there by name, and prints its ID (for the BHD Labs Assets row) and
 * the send_to the page fires. Not a primary goal for the account, so other
 * campaigns don't start counting it; the service sets it as the experiment's
 * own campaign goal.
 *
 *   op run --env-file=.env.local -- pnpm tsx scripts/ads/create-conversion-action.ts "<name>" [category]
 *
 * category is a ConversionActionCategory name (default SIGNUP), e.g. BEGIN_CHECKOUT.
 */
import { enums } from "google-ads-api";
import { getGoogleAdsCustomer } from "../../lib/google-ads/client";

async function find(customer: ReturnType<typeof getGoogleAdsCustomer>, name: string) {
  const rows = await customer.query(`
    SELECT conversion_action.id, conversion_action.name, conversion_action.status, conversion_action.tag_snippets
    FROM conversion_action
    WHERE conversion_action.name = '${name.replace(/'/g, "\\'")}'`);
  return rows[0]?.conversion_action;
}

async function main(): Promise<void> {
  const name = process.argv[2];
  const categoryName = process.argv[3] ?? "SIGNUP";
  const category = enums.ConversionActionCategory[categoryName as keyof typeof enums.ConversionActionCategory];
  if (!name || typeof category !== "number") {
    console.error('Usage: scripts/ads/create-conversion-action.ts "<name>" [category, e.g. SIGNUP or BEGIN_CHECKOUT]');
    process.exit(2);
  }
  const customer = getGoogleAdsCustomer();
  let action = await find(customer, name);
  if (action) {
    console.log(`Already exists: ${name}`);
  } else {
    await customer.conversionActions.create([
      {
        name,
        type: enums.ConversionActionType.WEBPAGE,
        category,
        status: enums.ConversionActionStatus.ENABLED,
        counting_type: enums.ConversionActionCountingType.ONE_PER_CLICK,
        primary_for_goal: false,
        value_settings: { default_value: 0, always_use_default_value: true },
      },
    ]);
    console.log(`Created: ${name}`);
    action = await find(customer, name);
  }
  if (!action) throw new Error("Created, but not found on read-back");
  console.log(`ID: ${action.id}`);
  const snippet = (action.tag_snippets ?? []).map((s) => s.event_snippet ?? "").find((s) => s.includes("send_to"));
  const sendTo = snippet?.match(/'send_to':\s*'([^']+)'/)?.[1];
  console.log(`send_to: ${sendTo ?? "(not in the snippets; open the action's tag setup in Google Ads)"}`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : JSON.stringify(error));
  process.exit(1);
});
