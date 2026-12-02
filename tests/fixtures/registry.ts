/**
 * The saved registry the tests read instead of Notion
 * (openspec/changes/notion-only-registry, design D4). Refresh it with
 * `scripts/registry/snapshot.ts` when a test depends on a Notion change.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Registry } from "@/lib/registry/model";

export function registrySnapshot(): Registry {
  return JSON.parse(readFileSync(join(__dirname, "registry-snapshot.json"), "utf8")) as Registry;
}
