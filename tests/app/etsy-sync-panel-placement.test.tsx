/**
 * Where the Etsy → Notion sync readout renders. It belongs on the
 * etsy-notion-sync experiment page, for admin (hub-edit cookie) only —
 * public visitors never see it (issue #291) — and no longer on the admin
 * experiments list.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import type { Experiment } from "@/types";

const requireAdminCookie = vi.fn<() => Promise<boolean>>();
const getExperiments = vi.fn<() => Promise<Experiment[]>>();
const getExperimentBySlug =
  vi.fn<(slug: string) => Promise<Experiment | null>>();

vi.mock("@/lib/admin-auth", () => ({ requireAdminCookie }));
vi.mock("@/lib/data", () => ({ getExperiments, getExperimentBySlug }));
vi.mock("@/components/EtsySyncPanel", () => ({
  default: () => <div data-testid="etsy-sync-panel" />,
}));
vi.mock("@/components/Header", () => ({ default: () => null }));
vi.mock("@/components/Footer", () => ({ default: () => null }));
vi.mock("@/components/ImpactScores", () => ({ default: () => null }));
vi.mock("@/components/change-visualizer/ChangeArtifacts", () => ({
  default: () => null,
}));
vi.mock("@/lib/change-visualizer/artifacts", () => ({
  listChangeArtifacts: async () => [],
}));
vi.mock("@/lib/openspec-shared", () => ({
  resolveOpenSpecChangeId: () => null,
}));
vi.mock("@/lib/notion-experiments", () => ({
  hasNotionExperiments: () => false,
  getExperimentFieldsFromNotion: async () => [],
  getImpactRationaleFromNotion: async () => ({}),
  PUBLIC_FIELD_ALLOWLIST: [],
}));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
  redirect: () => {
    throw new Error("NEXT_REDIRECT");
  },
}));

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

const SYNC = experiment("etsy-notion-sync", "Etsy → Notion Sync");
const OTHER = experiment("etsy-listing-kit", "Etsy Listing Kit");

async function renderExperimentPage(slug: string) {
  const { default: ExperimentDetailPage } =
    await import("@/app/experiments/[slug]/page");
  render(await ExperimentDetailPage({ params: Promise.resolve({ slug }) }));
}

beforeEach(() => {
  requireAdminCookie.mockReset();
  getExperiments.mockReset();
  getExperimentBySlug.mockReset();
});

describe("admin experiments list", () => {
  it("lists the sync experiment without the sync readout", async () => {
    getExperiments.mockResolvedValue([SYNC, OTHER]);
    const { default: AdminPage } = await import("@/app/admin/(protected)/page");
    render(await AdminPage());

    expect(screen.getByText("Etsy → Notion Sync")).toBeInTheDocument();
    expect(screen.queryByTestId("etsy-sync-panel")).not.toBeInTheDocument();
  });
});

describe("etsy-notion-sync experiment page", () => {
  it("shows the sync readout to admin", async () => {
    requireAdminCookie.mockResolvedValue(true);
    getExperimentBySlug.mockResolvedValue(SYNC);
    await renderExperimentPage("etsy-notion-sync");

    expect(screen.getByTestId("etsy-sync-panel")).toBeInTheDocument();
  });

  it("hides the sync readout from public visitors", async () => {
    requireAdminCookie.mockResolvedValue(false);
    getExperimentBySlug.mockResolvedValue(SYNC);
    await renderExperimentPage("etsy-notion-sync");

    expect(
      screen.getByRole("heading", { name: "Etsy → Notion Sync" }),
    ).toBeInTheDocument();
    expect(screen.queryByTestId("etsy-sync-panel")).not.toBeInTheDocument();
  });

  it("does not show the sync readout on other experiments, even for admin", async () => {
    requireAdminCookie.mockResolvedValue(true);
    getExperimentBySlug.mockResolvedValue(OTHER);
    await renderExperimentPage("etsy-listing-kit");

    expect(screen.queryByTestId("etsy-sync-panel")).not.toBeInTheDocument();
  });
});
