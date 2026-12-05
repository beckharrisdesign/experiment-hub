/**
 * Lists the account's conversion actions (read-only): id, name, type, status,
 * category, and the GA4 event behind an imported one. Use it to find the ID a
 * BHD Labs Assets row (Hub use = Ads conversion action) needs.
 *
 *   op run --env-file=.env.local -- pnpm tsx scripts/ads/conversion-actions.ts
 */
import { getGoogleAdsCustomer } from "../../lib/google-ads/client";

async function main(): Promise<void> {
  const customer = getGoogleAdsCustomer();
  const rows = await customer.query(`
    SELECT conversion_action.id, conversion_action.name, conversion_action.type,
           conversion_action.status, conversion_action.category,
           conversion_action.primary_for_goal,
           conversion_action.firebase_settings.event_name,
           conversion_action.third_party_app_analytics_settings.event_name
    FROM conversion_action
    ORDER BY conversion_action.id`);
  for (const r of rows) {
    const a = r.conversion_action!;
    console.log(
      [a.id, a.name, `type=${a.type}`, `status=${a.status}`, `category=${a.category}`, `primary=${a.primary_for_goal}`].join(" | "),
    );
  }
  console.log(`\n${rows.length} conversion actions`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : JSON.stringify(error));
  process.exit(1);
});
