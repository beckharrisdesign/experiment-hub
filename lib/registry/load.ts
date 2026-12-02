/**
 * Reads the experiment registry from Notion (openspec/changes/notion-only-registry,
 * design D3): the BHD Labs Database, the Assets rows with Hub use set, and the
 * Checkpoints rows. Cached for 60 seconds on the server, the window
 * `lib/notion-experiments.ts` uses, so an edit in Notion shows within a minute.
 *
 * Callers decide what a failed read means (spec: "When Notion doesn't answer,
 * nothing guesses"): commands stop, the Links card isn't drawn.
 */
import { hasNotionAuth } from "@experiment-hub/notion-auth";
import type { QueryDataSourceParameters } from "@notionhq/client";
import { getUncachableNotionClient } from "../notion";
import { isNotionRow, parseRegistry, type NotionRow, type RawRegistry, type Registry } from "./model";

export * from "./model";

const CACHE_TTL_MS = 60_000;
let cache: { registry: Registry; fetchedAt: number } | null = null;

/** Notion couldn't be read, or isn't set up here. */
export class RegistryUnavailableError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = "RegistryUnavailableError";
  }
}

const SOURCES = {
  experiments: "NOTION_EXPERIMENTS_DATA_SOURCE_ID",
  assets: "NOTION_ASSETS_DATA_SOURCE_ID",
  checkpoints: "NOTION_CHECKPOINTS_DATA_SOURCE_ID",
} as const;

export function clearRegistryCache(): void {
  cache = null;
}

/**
 * Every experiment's facts, keyed by `repo` slug.
 * Throws `RegistryUnavailableError` when Notion doesn't answer and
 * `RegistryFormatError` when a row can't be used; neither is cached.
 */
export async function loadRegistry(): Promise<Registry> {
  if (cache && Date.now() - cache.fetchedAt < CACHE_TTL_MS) return cache.registry;

  const missing = Object.values(SOURCES).filter((key) => !process.env[key]);
  if (!hasNotionAuth()) missing.unshift("NOTION_TOKEN" as never);
  if (missing.length > 0) {
    throw new RegistryUnavailableError(
      `Notion isn't set up here, so the experiment registry can't be read: ${missing.join(", ")} not set.`,
    );
  }

  let raw: RawRegistry;
  try {
    const notion = await getUncachableNotionClient();
    const all = async (dataSourceId: string, filter?: QueryDataSourceParameters["filter"]): Promise<NotionRow[]> => {
      const rows: NotionRow[] = [];
      let cursor: string | undefined;
      do {
        const response = await notion.dataSources.query({
          data_source_id: dataSourceId,
          ...(filter ? { filter } : {}),
          ...(cursor ? { start_cursor: cursor } : {}),
        });
        // Narrowed here, so a result without an id or properties never reaches the parser.
        const results: unknown[] = response.results ?? [];
        rows.push(...results.filter(isNotionRow));
        cursor = response.has_more ? (response.next_cursor ?? undefined) : undefined;
      } while (cursor);
      return rows;
    };
    const [experiments, assets, checkpoints] = await Promise.all([
      all(process.env[SOURCES.experiments]!),
      all(process.env[SOURCES.assets]!, { property: "Hub use", select: { is_not_empty: true } }),
      all(process.env[SOURCES.checkpoints]!),
    ]);
    raw = { experiments, assets, checkpoints };
  } catch (err) {
    const why = err instanceof Error ? err.message : String(err);
    throw new RegistryUnavailableError(`Notion didn't answer, so the experiment registry can't be read (${why}).`, {
      cause: err,
    });
  }

  const registry = parseRegistry(raw);
  cache = { registry, fetchedAt: Date.now() };
  return registry;
}
