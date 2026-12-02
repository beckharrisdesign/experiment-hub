/**
 * The saved registry the tests read instead of Notion
 * (openspec/changes/notion-only-registry, design D4). Refresh it with
 * `scripts/registry/snapshot.ts` when a test depends on a Notion change.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { ExperimentFacts, Registry, RegistryAsset } from "@/lib/registry/model";

export function registrySnapshot(): Registry {
  return JSON.parse(readFileSync(join(__dirname, "registry-snapshot.json"), "utf8")) as Registry;
}

/** A made-up experiment, written the way Notion holds one: a row and its Assets rows. */
export function registryWith(
  slug: string,
  assets: Omit<RegistryAsset, "row" | "retired">[] & Partial<Pick<RegistryAsset, "retired">>[],
  facts: Partial<Omit<ExperimentFacts, "slug" | "assets">> = {},
): Registry {
  return {
    experiments: {
      [slug]: {
        slug,
        name: slug,
        public: false,
        keyUrls: [],
        keywordFamily: [],
        checkpoints: [],
        ...facts,
        assets: assets.map((a, i) => ({ row: `${slug} · row ${i + 1}`, retired: false, ...a })),
      },
    },
  };
}
