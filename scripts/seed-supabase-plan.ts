/**
 * What `scripts/seed-supabase.ts` will write, worked out before anything is
 * written (openspec/changes/notion-only-registry, design D6). Pure, so the
 * rules are tested without Notion or Supabase.
 *
 * - One experiments row per Notion row with a `repo` slug. Only the columns
 *   Notion owns are sent, so an upsert leaves `linked_repo_id`, `validation`,
 *   `score_rationale` and the OpenSpec columns as they are.
 * - A prototype or documentation row from `data/*.json` whose experiment isn't
 *   in Notion is skipped, and the skip is listed.
 * - A Supabase experiment that Notion lacks is deleted, unless something still
 *   points at it: a prototype or documentation row left behind, or an
 *   `experiment_pull_requests` row (that table deletes its rows along with the
 *   experiment). Those are kept and listed with the reason.
 */
import type { Experiment } from "../types";

export interface SeedPrototype {
  id: string;
  title: string;
  description?: string;
  linkPath?: string;
  experimentId?: string;
  status: string;
  createdDate?: string;
  lastModified?: string;
  tags?: string[];
  port?: number;
}

export interface SeedDocumentation {
  id: string;
  title: string;
  content?: string;
  experimentId?: string;
  createdDate?: string;
  lastModified?: string;
  tags?: string[];
}

/** A row in a Supabase table that points at an experiment. */
export interface Reference {
  table: "prototypes" | "documentation" | "experiment_pull_requests";
  id: string;
  experimentId: string;
}

export interface SeedInput {
  notion: Experiment[];
  prototypes: SeedPrototype[];
  documentation: SeedDocumentation[];
  /** Every id in Supabase's experiments table today. */
  supabaseExperimentIds: string[];
  /** Every Supabase row that points at an experiment today. */
  references: Reference[];
}

export interface SeedPlan {
  experiments: Record<string, unknown>[];
  prototypes: Record<string, unknown>[];
  documentation: Record<string, unknown>[];
  skipped: { table: "prototypes" | "documentation"; id: string; experimentId: string }[];
  deletions: string[];
  kept: { id: string; reason: string }[];
}

const day = (iso: string | undefined) => (iso ? iso.slice(0, 10) : null);

export function experimentRow(exp: Experiment): Record<string, unknown> {
  return {
    id: exp.id,
    name: exp.name,
    statement: exp.statement,
    type: exp.type ?? null,
    directory: exp.directory,
    status: exp.status,
    created_date: day(exp.createdDate),
    last_modified: day(exp.lastModified),
    scores: exp.scores ?? null,
  };
}

function prototypeRow(p: SeedPrototype): Record<string, unknown> {
  return {
    id: p.id,
    title: p.title,
    description: p.description ?? null,
    link_path: p.linkPath ?? null,
    experiment_id: p.experimentId ?? null,
    status: p.status,
    created_date: p.createdDate ?? null,
    last_modified: p.lastModified ?? null,
    tags: p.tags ?? [],
    port: p.port ?? null,
  };
}

function documentationRow(d: SeedDocumentation): Record<string, unknown> {
  return {
    id: d.id,
    title: d.title,
    content: d.content ?? null,
    experiment_id: d.experimentId ?? null,
    created_date: d.createdDate ?? null,
    last_modified: d.lastModified ?? null,
    tags: d.tags ?? [],
  };
}

export function planSeed(input: SeedInput): SeedPlan {
  const inNotion = new Set(input.notion.map((e) => e.id));
  const skipped: SeedPlan["skipped"] = [];

  const keep = <T extends { id: string; experimentId?: string }>(
    table: "prototypes" | "documentation",
    rows: T[],
  ): T[] =>
    rows.filter((r) => {
      if (!r.experimentId || inNotion.has(r.experimentId)) return true;
      skipped.push({ table, id: r.id, experimentId: r.experimentId });
      return false;
    });
  const prototypes = keep("prototypes", input.prototypes);
  const documentation = keep("documentation", input.documentation);

  // What will point at each experiment once the seed rows are written: the
  // seed's own rows replace their ids, everything else stays as it is.
  const seeded = new Set([
    ...prototypes.map((p) => `prototypes:${p.id}`),
    ...documentation.map((d) => `documentation:${d.id}`),
  ]);
  const after: Reference[] = [
    ...input.references.filter((r) => !seeded.has(`${r.table}:${r.id}`)),
    ...prototypes.flatMap((p) => (p.experimentId ? [{ table: "prototypes" as const, id: p.id, experimentId: p.experimentId }] : [])),
    ...documentation.flatMap((d) =>
      d.experimentId ? [{ table: "documentation" as const, id: d.id, experimentId: d.experimentId }] : [],
    ),
  ];

  const deletions: string[] = [];
  const kept: SeedPlan["kept"] = [];
  for (const id of [...input.supabaseExperimentIds].sort()) {
    if (inNotion.has(id)) continue;
    const refs = after.filter((r) => r.experimentId === id);
    if (refs.length === 0) deletions.push(id);
    else kept.push({ id, reason: `still pointed at by ${refs.map((r) => `${r.table} ${r.id}`).join(", ")}` });
  }

  return {
    experiments: [...input.notion].sort((a, b) => a.id.localeCompare(b.id)).map(experimentRow),
    prototypes: prototypes.map(prototypeRow),
    documentation: documentation.map(documentationRow),
    skipped,
    deletions,
    kept,
  };
}
