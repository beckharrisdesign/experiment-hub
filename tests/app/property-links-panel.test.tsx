/**
 * The edit-mode Links panel on an experiment's page
 * (openspec/changes/experiment-property-links, spec scenarios 1.1, 1.4, 1.7, 1.8;
 * notion-only-registry task 3.6). Reads the saved Notion registry, so these
 * read the actual sites' properties.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, within } from "@testing-library/react";
import type { Experiment } from "@/types";
import type { Registry } from "@/lib/registry/model";
import { RegistryUnavailableError } from "@/lib/registry/load";
import { registrySnapshot } from "../fixtures/registry";

const requireAdminCookie = vi.fn<() => Promise<boolean>>();
const getExperimentBySlug = vi.fn<(slug: string) => Promise<Experiment | null>>();
const { loadRegistry } = vi.hoisted(() => ({ loadRegistry: vi.fn<() => Promise<Registry>>() }));

vi.mock("@/lib/admin-auth", () => ({ requireAdminCookie }));
vi.mock("@/lib/data", () => ({ getExperimentBySlug, getExperiments: async () => [] }));
vi.mock("@/lib/registry/load", async (actual) => ({
  ...(await actual<typeof import("@/lib/registry/load")>()),
  loadRegistry,
}));
vi.mock("@/components/EtsySyncPanel", () => ({ default: () => null }));
vi.mock("@/components/Header", () => ({ default: () => null }));
vi.mock("@/components/Footer", () => ({ default: () => null }));
vi.mock("@/components/ImpactScores", () => ({ default: () => null }));
vi.mock("@/components/change-visualizer/ChangeArtifacts", () => ({ default: () => null }));
vi.mock("@/lib/change-visualizer/artifacts", () => ({ listChangeArtifacts: async () => [] }));
vi.mock("@/lib/openspec-shared", () => ({ resolveOpenSpecChangeId: () => null }));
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
}));

function experiment(id: string, name: string, extra: Partial<Experiment> = {}): Experiment {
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
    public: true,
    ...extra,
  };
}

const SSO = experiment("simple-seed-organizer", "Simple Seed Organizer", {
  url: "https://simpleseedorganizer.app/",
});

async function renderPage(slug: string) {
  const { default: ExperimentDetailPage } = await import("@/app/experiments/[slug]/page");
  return render(await ExperimentDetailPage({ params: Promise.resolve({ slug }) }));
}

beforeEach(() => {
  requireAdminCookie.mockReset();
  getExperimentBySlug.mockReset();
  loadRegistry.mockReset();
  loadRegistry.mockResolvedValue(registrySnapshot());
});

describe("Links panel", () => {
  it("1.1 shows Seed Organizer's five links in edit mode, each opening a new tab", async () => {
    requireAdminCookie.mockResolvedValue(true);
    getExperimentBySlug.mockResolvedValue(SSO);
    await renderPage("simple-seed-organizer");

    const panel = screen.getByTestId("property-links-panel");
    const links = within(panel).getAllByRole("link");
    expect(links.map((a) => a.textContent?.replace(" ↗ (opens in a new tab)", ""))).toEqual([
      "Live site",
      "Search Console",
      "Google Analytics",
      "Google Ads",
      "Vercel",
    ]);
    for (const a of links) {
      expect(a).toHaveAttribute("target", "_blank");
      expect(a).toHaveAttribute("rel", "noopener noreferrer");
    }
    expect(within(panel).getByText("sc-domain:simpleseedorganizer.app")).toBeInTheDocument();
    // A white card on the dark hero (Figma 02.2): MVDS's light tokens, scoped in app/globals.css.
    expect(panel).toHaveClass("mvds-light");
  });

  it("1.4 badges Dither's previous Search Console property", async () => {
    requireAdminCookie.mockResolvedValue(true);
    getExperimentBySlug.mockResolvedValue(experiment("image-dithering", "Dither & Halftone Generator"));
    await renderPage("image-dithering");

    const panel = screen.getByTestId("property-links-panel");
    expect(within(panel).getByText("previous")).toBeInTheDocument();
    expect(within(panel).getByText("dither-halftone-generator.vercel.app")).toBeInTheDocument();
  });

  it("1.7 shows a visitor no panel and no admin URL", async () => {
    requireAdminCookie.mockResolvedValue(false);
    getExperimentBySlug.mockResolvedValue(SSO);
    const { container } = await renderPage("simple-seed-organizer");

    expect(screen.queryByTestId("property-links-panel")).not.toBeInTheDocument();
    const html = container.innerHTML;
    for (const fragment of ["search-console", "analytics.google", "ads.google", "vercel.com", "wp-admin"]) {
      expect(html).not.toContain(fragment);
    }
  });

  it("1.8 shows no panel for an experiment with nothing registered", async () => {
    requireAdminCookie.mockResolvedValue(true);
    getExperimentBySlug.mockResolvedValue(experiment("pomodoro-maker", "Pomodoro Maker"));
    await renderPage("pomodoro-maker");

    expect(screen.queryByTestId("property-links-panel")).not.toBeInTheDocument();
    expect(screen.queryByText("Links")).not.toBeInTheDocument();
  });

  it("draws no card and logs why when Notion can't be read, and the page still loads", async () => {
    requireAdminCookie.mockResolvedValue(true);
    getExperimentBySlug.mockResolvedValue(SSO);
    loadRegistry.mockRejectedValue(new RegistryUnavailableError("Notion didn't answer (timeout)."));
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    await renderPage("simple-seed-organizer");

    expect(screen.queryByTestId("property-links-panel")).not.toBeInTheDocument();
    expect(screen.getAllByText("Simple Seed Organizer").length).toBeGreaterThan(0);
    expect(log).toHaveBeenCalledWith(
      "[property-links] No Links card for simple-seed-organizer: Notion didn't answer (timeout).",
    );
    log.mockRestore();
  });

  it("never reads Notion for a visitor", async () => {
    requireAdminCookie.mockResolvedValue(false);
    getExperimentBySlug.mockResolvedValue(SSO);
    await renderPage("simple-seed-organizer");
    expect(loadRegistry).not.toHaveBeenCalled();
  });
});
