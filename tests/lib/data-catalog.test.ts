/**
 * The experiment lookups in lib/data.ts (openspec/changes/notion-only-registry,
 * spec experiments-catalog, design D5): Supabase stands in only when the
 * Notion read throws, never to fill in an experiment Notion doesn't have.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Experiment } from "@/types";

const notion = vi.hoisted(() => ({
  hasNotionExperiments: vi.fn(() => true),
  getExperimentsFromNotion: vi.fn<() => Promise<Experiment[]>>(),
  getExperimentBySlugFromNotion: vi.fn<(slug: string) => Promise<Experiment | null>>(),
}));
const supabase = vi.hoisted(() => ({
  getExperimentsFromSupabase: vi.fn<() => Promise<Experiment[]>>(),
  getExperimentByIdFromSupabase: vi.fn<(id: string) => Promise<Experiment | null>>(),
  getPrototypesFromSupabase: vi.fn(),
  getPrototypeByExperimentIdFromSupabase: vi.fn(),
  getDocumentationFromSupabase: vi.fn(),
  getDocumentationByExperimentIdFromSupabase: vi.fn(),
}));
vi.mock("@/lib/notion-experiments", () => notion);
vi.mock("@/lib/supabase", () => supabase);

import { getExperimentById, getExperimentBySlug } from "@/lib/data";

function experiment(id: string, name: string): Experiment {
  return {
    id,
    name,
    statement: "",
    directory: id,
    documentationId: id,
    prototypeId: id,
    status: "Active",
    createdDate: "2026-01-01",
    lastModified: "2026-01-01",
    tags: [],
  };
}

const ONLY_IN_SUPABASE = experiment("old-file-slug", "Old File Slug");
const IN_NOTION = experiment("mvds", "Minimum Viable Design System");

beforeEach(() => {
  vi.stubEnv("SUPABASE_URL", "https://example.supabase.co");
  vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "test");
  notion.getExperimentBySlugFromNotion.mockImplementation(async (s) => (s === IN_NOTION.id ? IN_NOTION : null));
  notion.getExperimentsFromNotion.mockResolvedValue([IN_NOTION]);
  supabase.getExperimentByIdFromSupabase.mockImplementation(async (s) =>
    s === ONLY_IN_SUPABASE.id ? ONLY_IN_SUPABASE : null,
  );
  supabase.getExperimentsFromSupabase.mockResolvedValue([ONLY_IN_SUPABASE]);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

describe("a Notion miss is a miss", () => {
  it("getExperimentBySlug returns null for a slug only Supabase has, without asking Supabase", async () => {
    expect(await getExperimentBySlug("old-file-slug")).toBeNull();
    expect(supabase.getExperimentByIdFromSupabase).not.toHaveBeenCalled();
    expect(supabase.getExperimentsFromSupabase).not.toHaveBeenCalled();
  });

  it("getExperimentById returns null for an id only Supabase has, without asking Supabase", async () => {
    expect(await getExperimentById("old-file-slug")).toBeNull();
    expect(supabase.getExperimentByIdFromSupabase).not.toHaveBeenCalled();
  });

  it("still finds a Notion row by its repo slug or by its slugified name", async () => {
    expect(await getExperimentBySlug("mvds")).toBe(IN_NOTION);
    expect(await getExperimentBySlug("minimum-viable-design-system")).toBe(IN_NOTION);
    expect(await getExperimentById("mvds")).toBe(IN_NOTION);
  });
});

describe("Supabase stands in when Notion is down", () => {
  beforeEach(() => {
    notion.getExperimentBySlugFromNotion.mockRejectedValue(new Error("Notion 502"));
    notion.getExperimentsFromNotion.mockRejectedValue(new Error("Notion 502"));
  });

  it("looks the slug up in Supabase and logs the fallback", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await getExperimentBySlug("old-file-slug")).toBe(ONLY_IN_SUPABASE);
    expect(await getExperimentById("old-file-slug")).toBe(ONLY_IN_SUPABASE);
    expect(log).toHaveBeenCalledWith(
      expect.stringContaining("Notion read failed in getExperimentBySlug; falling back to Supabase"),
      expect.any(Error),
    );
    log.mockRestore();
  });
});
