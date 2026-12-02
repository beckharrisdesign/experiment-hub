/**
 * Seed Supabase, the copy the hub reads only when Notion doesn't answer, from
 * the Notion BHD Labs Database (openspec/changes/notion-only-registry, D6).
 * Experiments come from Notion. Prototypes and documentation come from
 * `data/prototypes.json` and `data/documentation.json`, keeping only rows whose
 * experiment is in Notion. A Supabase experiment Notion lacks is deleted when
 * nothing still points at it. The rules are in `seed-supabase-plan.ts`.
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
import { planSeed, type Reference, type SeedDocumentation, type SeedPrototype } from "./seed-supabase-plan";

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

async function main(): Promise<void> {
  const [notion, prototypes, documentation, existing, protoRefs, docRefs, prRefs] = await Promise.all([
    getExperimentsFromNotion(),
    readJson<SeedPrototype>("prototypes.json"),
    readJson<SeedDocumentation>("documentation.json"),
    select<{ id: string }>("experiments", "id"),
    select<{ id: string; experiment_id: string | null }>("prototypes", "id, experiment_id"),
    select<{ id: string; experiment_id: string | null }>("documentation", "id, experiment_id"),
    select<{ id: string; experiment_id: string | null }>("experiment_pull_requests", "id, experiment_id"),
  ]);
  const refs = (table: Reference["table"], rows: { id: string; experiment_id: string | null }[]): Reference[] =>
    rows.flatMap((r) => (r.experiment_id ? [{ table, id: String(r.id), experimentId: r.experiment_id }] : []));

  const plan = planSeed({
    notion,
    prototypes,
    documentation,
    supabaseExperimentIds: existing.map((e) => e.id),
    references: [
      ...refs("prototypes", protoRefs),
      ...refs("documentation", docRefs),
      ...refs("experiment_pull_requests", prRefs),
    ],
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
