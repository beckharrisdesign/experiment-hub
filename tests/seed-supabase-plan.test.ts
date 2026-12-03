/**
 * The seed's plan (openspec/changes/notion-only-registry, task 3.9, design D6;
 * spec experiment-registry, "One seed row per Notion row").
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { Experiment } from "@/types";
import {
  planSeed,
  SLUG_REFERENCES,
  type Reference,
  type SeedDocumentation,
  type SeedPrototype,
} from "../scripts/seed-supabase-plan";
import { registrySnapshot } from "./fixtures/registry";

function experiment(id: string, extra: Partial<Experiment> = {}): Experiment {
  return {
    id,
    name: id,
    statement: "",
    directory: `experiments/${id}`,
    documentationId: "",
    prototypeId: "",
    status: "Active",
    createdDate: "2026-01-01T10:00:00.000Z",
    lastModified: "2026-02-03T10:00:00.000Z",
    tags: [],
    ...extra,
  };
}

const NOTION = Object.keys(registrySnapshot().experiments).map((id) => experiment(id));
const readData = <T>(file: string): T[] =>
  JSON.parse(readFileSync(join(__dirname, "..", "data", file), "utf8")) as T[];

describe("planSeed", () => {
  it("writes one experiments row per Notion row, with only the columns Notion owns", () => {
    const plan = planSeed({
      notion: [experiment("mvds", { type: "tool", scores: undefined })],
      prototypes: [],
      documentation: [],
      supabaseExperimentIds: [],
      references: [],
    });
    expect(plan.experiments).toEqual([
      {
        id: "mvds",
        name: "mvds",
        statement: "",
        type: "tool",
        directory: "experiments/mvds",
        status: "Active",
        created_date: "2026-01-01",
        last_modified: "2026-02-03",
        scores: null,
      },
    ]);
    for (const column of ["linked_repo_id", "validation", "score_rationale", "openspec_change_id", "tags"]) {
      expect(plan.experiments[0]).not.toHaveProperty(column);
    }
  });

  it("today's data: deletes the two old slugs and keeps every seed row", () => {
    // Supabase as read 2026-12-02: 15 experiments, and the old figma-grabber
    // slug's prototype and documentation rows.
    const supabaseExperimentIds = [
      "ai-event-landing-zone", "best-day-ever", "etsy-listing-manager", "experience-principles-repository",
      "garden-guide-generator", "pbn-research", "photo-filters-banner", "photo-memories", "pomodoro-maker",
      "seed-finder", "simple-seed-organizer", "snap-issue", "svg-to-stitch", "the-illuminator",
      "web-to-figma-grabber",
    ];
    const references: Reference[] = [
      { table: "prototypes", id: "proto-web-to-figma-grabber", experimentId: "web-to-figma-grabber" },
      { table: "documentation", id: "doc-web-to-figma-grabber", experimentId: "web-to-figma-grabber" },
    ];
    const plan = planSeed({
      notion: NOTION,
      prototypes: readData<SeedPrototype>("prototypes.json"),
      documentation: readData<SeedDocumentation>("documentation.json"),
      supabaseExperimentIds,
      references,
    });
    expect(plan.experiments).toHaveLength(NOTION.length);
    expect(plan.skipped).toEqual([]);
    expect(plan.deletions).toEqual(["ai-event-landing-zone", "web-to-figma-grabber"]);
    expect(plan.kept).toEqual([]);
    expect(plan.prototypes.find((p) => p.id === "proto-web-to-figma-grabber")?.experiment_id).toBe("figma-grabber");
  });

  it("skips a seed row whose experiment isn't in Notion, and says so", () => {
    const plan = planSeed({
      notion: [experiment("mvds")],
      prototypes: [{ id: "proto-gone", title: "Gone", status: "Active", experimentId: "gone" }],
      documentation: [{ id: "doc-mvds", title: "MVDS", experimentId: "mvds" }],
      supabaseExperimentIds: [],
      references: [],
    });
    expect(plan.prototypes).toEqual([]);
    expect(plan.documentation).toHaveLength(1);
    expect(plan.skipped).toEqual([{ table: "prototypes", id: "proto-gone", experimentId: "gone" }]);
  });

  it("keeps an old experiment that something still points at, naming what", () => {
    const plan = planSeed({
      notion: [experiment("mvds")],
      prototypes: [],
      documentation: [],
      supabaseExperimentIds: ["mvds", "old", "older"],
      references: [
        { table: "experiment_pull_requests", id: "pr-1", experimentId: "old" },
        { table: "prototypes", id: "proto-older", experimentId: "older" },
      ],
    });
    expect(plan.deletions).toEqual([]);
    expect(plan.kept).toEqual([
      { id: "old", reason: "still pointed at by experiment_pull_requests pr-1" },
      { id: "older", reason: "still pointed at by prototypes proto-older" },
    ]);
  });

  it("keeps an old experiment named only by a table with no foreign key", () => {
    // ai-event-landing-zone's experiment_content row, 2026-12-02: nothing in the
    // database would have stopped the delete, so the plan has to.
    const plan = planSeed({
      notion: [experiment("mvds")],
      prototypes: [],
      documentation: [],
      supabaseExperimentIds: ["mvds", "old"],
      references: [{ table: "experiment_content", id: "content-1", experimentId: "old" }],
    });
    expect(plan.deletions).toEqual([]);
    expect(plan.kept).toEqual([{ id: "old", reason: "still pointed at by experiment_content content-1" }]);
  });

  it("lists every table that stores an experiment slug, so the seed checks them all", () => {
    expect(SLUG_REFERENCES.map((r) => `${r.table}.${r.column}`)).toEqual([
      "prototypes.experiment_id",
      "documentation.experiment_id",
      "experiment_pull_requests.experiment_id",
      "notes.experiment_id",
      "experiment_content.experiment_id",
      "experiment_submissions.experiment",
      "elk_orders.experiment_id",
      "esp_costs.experiment_id",
      "esp_events.experiment_id",
      "esp_sheets.experiment_id",
    ]);
  });
});
