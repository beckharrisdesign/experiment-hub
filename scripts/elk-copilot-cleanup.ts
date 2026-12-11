/**
 * Delete listing-copilot photos older than 30 days (elk-listing-copilot,
 * design decision 9; spec: Old photos are deleted). Intake and field rows stay:
 * they are the measurement.
 *
 * Runs daily from .github/workflows/elk-copilot-cleanup.yml. By hand:
 *   SUPABASE_URL=… SUPABASE_SERVICE_ROLE_KEY=… npx tsx --conditions=react-server scripts/elk-copilot-cleanup.ts
 */
import { requireAdminSupabaseClient } from "@/lib/supabase-admin";
import { deleteOldPhotos } from "@/lib/etsy-listing-kit/intake-store";

async function main() {
  const { intakes, photos } = await deleteOldPhotos(requireAdminSupabaseClient());
  console.log(`elk copilot cleanup: deleted ${photos} photo(s) from ${intakes} intake(s) older than 30 days`);
}

main().catch((err) => {
  console.error("elk copilot cleanup failed:", err);
  process.exit(1);
});
