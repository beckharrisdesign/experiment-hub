/**
 * Give one experiment its own GA4 property (property-per-experiment, design D3):
 *
 *   op run --env-file=.env.local -- pnpm tsx scripts/instrumentation/provision-property.ts <slug>
 *
 * Creates the property in the Labs account, then writes its `GA4 mirror
 * property` row to BHD Labs Assets in Notion. Running it is the OK for that
 * row. It refuses, creating nothing, when the experiment already has a mirror
 * or Google already has a property with its name.
 *
 * Needs the readout sign-in with the `analytics.edit` scope
 * (scripts/google-readout-auth.ts), NOTION_TOKEN, and the experiments and
 * assets data source IDs.
 */
import { getUncachableNotionClient } from "../../lib/notion";
import { accessToken, readoutCredentials } from "../../lib/organic/google";
import { provisionMirror, ProvisionRefused } from "../../lib/instrumentation/provision";
import { adminApi, notionWriter, type NotionPages } from "../../lib/instrumentation/provision-adapters";
import { loadRegistry } from "../../lib/registry/load";

const USAGE = "Usage: scripts/instrumentation/provision-property.ts <experiment-slug>";

function notionIds() {
  const experiments = process.env.NOTION_EXPERIMENTS_DATA_SOURCE_ID;
  const assets = process.env.NOTION_ASSETS_DATA_SOURCE_ID;
  if (!experiments || !assets) throw new Error("NOTION_EXPERIMENTS_DATA_SOURCE_ID and NOTION_ASSETS_DATA_SOURCE_ID must be set.");
  return { experiments, assets };
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  if (args.length !== 1 || args[0].startsWith("-")) throw new Error(USAGE);
  const [slug] = args;

  const registry = await loadRegistry();
  const token = await accessToken(readoutCredentials(), fetch);
  const result = await provisionMirror({
    slug,
    registry,
    admin: adminApi(token),
    notion: notionWriter(async () => (await getUncachableNotionClient()) as unknown as NotionPages, notionIds()),
    log: (line) => console.log(`… ${line}`),
  });

  console.log(`\nProperty:       ${result.propertyId}`);
  console.log(`Measurement ID: ${result.measurementId}`);
  console.log(`Notion row:     ${result.notionRow}`);
  console.log(`Analytics:      ${result.url}`);
  if (result.offHubTagLine) {
    console.log(`\nThis experiment isn't on the hub. Add to its tag, then deploy it (design D4):\n  ${result.offHubTagLine}`);
  } else {
    console.log("\nHub routes start sending here once the surface map refreshes (within 5 minutes). No deploy needed.");
  }
}

main().catch((error) => {
  if (error instanceof ProvisionRefused) {
    console.error(`Refused: ${error.message}`);
  } else {
    console.error("FAILED:", error instanceof Error ? error.message : JSON.stringify(error));
  }
  process.exit(1);
});
