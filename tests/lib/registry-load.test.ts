/**
 * notion-only-registry, task 3.1: reading the registry from Notion once per
 * minute, and saying so when Notion doesn't answer (spec: "When Notion
 * doesn't answer, nothing guesses"). Mocks @notionhq/client; no network.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { mockQuery } = vi.hoisted(() => ({ mockQuery: vi.fn() }));

vi.mock("@notionhq/client", () => ({
  Client: vi.fn(function () {
    return { dataSources: { query: mockQuery } };
  }),
}));

import { clearRegistryCache, loadRegistry, RegistryUnavailableError } from "@/lib/registry/load";
import { RegistryFormatError } from "@/lib/registry/model";

const EXP = "exp-1";
const experimentRow = { id: EXP, properties: { Name: { title: [{ plain_text: "MVDS" }] }, repo: { rich_text: [{ plain_text: "mvds" }] } } };
const assetRow = (identifier: string) => ({
  id: "a-1",
  properties: {
    Name: { title: [{ plain_text: "MVDS — Repository" }] },
    "Hub use": { select: { name: "Repository" } },
    Product: { relation: [{ id: EXP }] },
    "Resource identifier": { rich_text: [{ plain_text: identifier }] },
  },
});

/** Answers each data source's query from a list of pages, two rows per page. */
function answer(rows: Record<string, unknown[]>) {
  mockQuery.mockImplementation(async ({ data_source_id, start_cursor }: { data_source_id: string; start_cursor?: string }) => {
    const all = rows[data_source_id] ?? [];
    const start = start_cursor ? Number(start_cursor) : 0;
    const next = start + 2;
    return { results: all.slice(start, next), has_more: next < all.length, next_cursor: next < all.length ? String(next) : null };
  });
}

beforeEach(() => {
  clearRegistryCache();
  mockQuery.mockReset();
  vi.stubEnv("NOTION_TOKEN", "secret-token");
  vi.stubEnv("NOTION_EXPERIMENTS_DATA_SOURCE_ID", "ds-exp");
  vi.stubEnv("NOTION_ASSETS_DATA_SOURCE_ID", "ds-assets");
  vi.stubEnv("NOTION_CHECKPOINTS_DATA_SOURCE_ID", "ds-cp");
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("loadRegistry", () => {
  it("reads all three data sources, every page, and only Assets rows with Hub use", async () => {
    const extra = (n: number) => ({ id: `e-${n}`, properties: { repo: { rich_text: [{ plain_text: `slug-${n}` }] } } });
    answer({ "ds-exp": [experimentRow, extra(2), extra(3)], "ds-assets": [assetRow("beckharrisdesign/mvds")], "ds-cp": [] });

    const reg = await loadRegistry();

    expect(Object.keys(reg.experiments).sort()).toEqual(["mvds", "slug-2", "slug-3"]);
    expect(reg.experiments.mvds.assets).toHaveLength(1);
    expect(mockQuery.mock.calls.filter(([a]) => a.data_source_id === "ds-exp")).toHaveLength(2);
    const assetsCall = mockQuery.mock.calls.find(([a]) => a.data_source_id === "ds-assets")![0];
    expect(assetsCall.filter).toEqual({ property: "Hub use", select: { is_not_empty: true } });
  });

  it("reads Notion once a minute, not on every call", async () => {
    answer({ "ds-exp": [experimentRow], "ds-assets": [], "ds-cp": [] });
    const now = vi.spyOn(Date, "now").mockReturnValue(1_000_000);

    await loadRegistry();
    await loadRegistry();
    expect(mockQuery).toHaveBeenCalledTimes(3);

    now.mockReturnValue(1_000_000 + 59_000);
    await loadRegistry();
    expect(mockQuery).toHaveBeenCalledTimes(3);

    now.mockReturnValue(1_000_000 + 61_000);
    await loadRegistry();
    expect(mockQuery).toHaveBeenCalledTimes(6);
  });

  it("says Notion didn't answer when a query fails", async () => {
    mockQuery.mockRejectedValue(new Error("502 Bad Gateway"));
    const err = await loadRegistry().catch((e) => e);
    expect(err).toBeInstanceOf(RegistryUnavailableError);
    expect(err.message).toMatch(/Notion didn't answer/);
    expect(err.message).toContain("502 Bad Gateway");
  });

  it("says Notion isn't set up when a data source ID or the token is missing, without querying", async () => {
    vi.stubEnv("NOTION_CHECKPOINTS_DATA_SOURCE_ID", "");
    const err = await loadRegistry().catch((e) => e);
    expect(err).toBeInstanceOf(RegistryUnavailableError);
    expect(err.message).toContain("NOTION_CHECKPOINTS_DATA_SOURCE_ID");
    expect(mockQuery).not.toHaveBeenCalled();
  });

  it("refuses a mistyped row, and reads again on the next call rather than caching the refusal", async () => {
    answer({ "ds-exp": [experimentRow], "ds-assets": [assetRow("mvds")], "ds-cp": [] });
    await expect(loadRegistry()).rejects.toBeInstanceOf(RegistryFormatError);

    answer({ "ds-exp": [experimentRow], "ds-assets": [assetRow("beckharrisdesign/mvds")], "ds-cp": [] });
    await expect(loadRegistry()).resolves.toHaveProperty("experiments.mvds");
  });
});
