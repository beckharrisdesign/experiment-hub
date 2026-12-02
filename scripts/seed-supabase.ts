/**
 * Seed Supabase, the copy the hub reads only when Notion doesn't answer, from
 * the Notion BHD Labs Database (openspec/changes/notion-only-registry, D6).
 * Experiments come from Notion. Prototypes and documentation come from
 * `data/prototypes.json` and `data/documentation.json`, keeping only rows whose
 * experiment is in Notion. A Supabase experiment Notion lacks is deleted when
 * no row in any table still names it. The rules are in `seed-supabase-plan.ts`.
 *
 * Shows the plan and writes nothing:
 *   op run --env-file=.env.local -- pnpm exec tsx scripts/seed-supabase.ts
 * Writes it:
 *   op run --env-file=.env.local -- pnpm exec tsx scripts/seed-supabase.ts --apply
 *
 * Needs SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, a Notion token and
 * NOTION_EXPERIMENTS_DATA_SOURCE_ID. Safe to re-run.
 */
import { promises as fs } from "fs";
import path from "path";
import { createClient } from "@supabase/supabase-js";
import { getExperimentsFromNotion, hasNotionExperiments } from "../lib/notion-experiments";
import { planSeed, SLUG_REFERENCES, type Reference, type SeedDocumentation, type SeedPrototype } from "./seed-supabase-plan";

const apply = process.argv.includes("--apply");
const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !key) {
  console.error("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set in your environment.");
  process.exit(1);
}
if (!hasNotionExperiments()) {
  console.error(
    "Notion isn't set up here: the seed reads experiments from the BHD Labs Database, so it needs a Notion token and NOTION_EXPERIMENTS_DATA_SOURCE_ID.",
  );
  process.exit(1);
}

const client = createClient(url, key);

async function readJson<T>(filename: string): Promise<T[]> {
  return JSON.parse(await fs.readFile(path.join(process.cwd(), "data", filename), "utf8")) as T[];
}

async function select<T>(table: string, columns: string): Promise<T[]> {
  const { data, error } = await client.from(table).select(columns);
  if (error) throw error;
  return (data ?? []) as T[];
}

async function upsert(table: string, rows: Record<string, unknown>[]): Promise<void> {
  if (rows.length === 0) return;
  const { error } = await client.from(table).upsert(rows, { onConflict: "id" });
  if (error) throw error;
}

/**
 * Every row, in every table that stores an experiment slug, naming one of
 * `ids`. Asked per table with an `in` filter, so a large table isn't read
 * whole and no row is missed past a page limit.
 */
async function referencesTo(ids: string[]): Promise<Reference[]> {
  if (ids.length === 0) return [];
  const found = await Promise.all(
    SLUG_REFERENCES.map(async ({ table, column }) => {
      const { data, error } = await client.from(table).select(`id, ${column}`).in(column, ids);
      if (error) throw new Error(`Couldn't check ${table}.${column} for rows naming an experiment: ${error.message}`);
      return ((data ?? []) as unknown as Record<string, unknown>[]).map((row) => ({
        table,
        id: String(row.id),
        experimentId: String(row[column]),
      }));
    }),
  );
  return found.flat();
}

async function main(): Promise<void> {
  const [notion, prototypes, documentation, existing] = await Promise.all([
    getExperimentsFromNotion(),
    readJson<SeedPrototype>("prototypes.json"),
    readJson<SeedDocumentation>("documentation.json"),
    select<{ id: string }>("experiments", "id"),
  ]);
  const inNotion = new Set(notion.map((e) => e.id));
  const stale = existing.map((e) => e.id).filter((id) => !inNotion.has(id));

  const plan = planSeed({
    notion,
    prototypes,
    documentation,
    supabaseExperimentIds: existing.map((e) => e.id),
    references: await referencesTo(stale),
  });

  console.log(`experiments: ${plan.experiments.length} from Notion`);
  console.log(`prototypes: ${plan.prototypes.length}, documentation: ${plan.documentation.length}`);
  for (const s of plan.skipped) {
    console.log(`  skip ${s.table} ${s.id}: experiment "${s.experimentId}" isn't in the BHD Labs Database`);
  }
  console.log(`delete from experiments: ${plan.deletions.join(", ") || "none"}`);
  for (const k of plan.kept) console.log(`  keep ${k.id}, not in Notion but ${k.reason}`);

  if (!apply) {
    console.log("\nNothing written. Run again with --apply to write this.");
    return;
  }

  // Experiments first, so re-pointed prototype and documentation rows have
  // their experiment; deletions last, once nothing points at them.
  await upsert("experiments", plan.experiments);
  await upsert("prototypes", plan.prototypes);
  await upsert("documentation", plan.documentation);
  if (plan.deletions.length > 0) {
    const { error } = await client.from("experiments").delete().in("id", plan.deletions);
    if (error) throw error;
  }
  console.log("\nWritten.");
}

main().catch((err: unknown) => {
  console.error("Seed failed:", err instanceof Error ? err.message : err);
  process.exit(1);
});
