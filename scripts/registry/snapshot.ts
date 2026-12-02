/**
 * Save the experiment registry, as Notion holds it now, for the tests
 * (openspec/changes/notion-only-registry, design D4). Tests read this file
 * instead of Notion, so CI needs no Notion access. Run it from Katy's terminal
 * after a Notion change that a test depends on:
 *
 *   op run --env-file=.env.local -- pnpm tsx scripts/registry/snapshot.ts
 *
 * Reads only. Nothing in Notion changes.
 */
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { loadRegistry, RegistryFormatError, RegistryUnavailableError, type Registry } from "../../lib/registry/load";

export const SNAPSHOT_PATH = "tests/fixtures/registry-snapshot.json";

/** Slugs in order, so a refreshed snapshot diffs only where Notion changed. */
function stable(reg: Registry): Registry {
  const experiments: Registry["experiments"] = {};
  for (const slug of Object.keys(reg.experiments).sort()) experiments[slug] = reg.experiments[slug];
  return { experiments };
}

async function main(): Promise<void> {
  const reg = stable(await loadRegistry());
  await writeFile(join(process.cwd(), SNAPSHOT_PATH), `${JSON.stringify(reg, null, 2)}\n`);

  const exps = Object.values(reg.experiments);
  const withAssets = exps.filter((e) => e.assets.length > 0);
  console.log(`Wrote ${SNAPSHOT_PATH}: ${exps.length} experiments, ${withAssets.length} with hub assets.`);
  for (const e of withAssets) {
    const uses = [...new Set(e.assets.map((a) => a.hubUse))].join(", ");
    const cps = e.checkpoints.length > 0 ? `; ${e.checkpoints.length} checkpoints` : "";
    console.log(`- ${e.slug}: ${e.assets.length} rows (${uses})${cps}`);
  }
}

main().catch((err: unknown) => {
  if (err instanceof RegistryUnavailableError || err instanceof RegistryFormatError) {
    console.error(err.message);
  } else {
    console.error(err);
  }
  process.exit(1);
});
