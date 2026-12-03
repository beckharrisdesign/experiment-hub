import { describe, expect, it } from "vitest";
import {
  buildHubSiteMapRoutes,
  getExperimentHubSiteMapRoutes,
  getScreenshotPath,
  publicExperiments,
} from "../../scripts/site-map/routes.js";
import { registrySnapshot } from "../fixtures/registry";

// Every row in the saved Notion snapshot, shaped the way the hub's Notion
// reader returns it (the fields the site map reads).
const notionRows = Object.values(registrySnapshot().experiments).map((e) => ({
  id: e.slug,
  name: e.name,
  public: e.public,
  status: "Active",
  directory: `experiments/${e.slug}`,
}));

const experiments = [
  {
    id: "best-day-ever",
    name: "Best Day Ever",
    statement: "Plan online. Work on paper.",
    directory: "experiments/best-day-ever",
    documentationId: "doc-best-day-ever",
    prototypeId: "",
    status: "Active",
    createdDate: "2024-11-01",
    lastModified: "2024-12-16",
    tags: ["planner"],
    validation: {
      status: "live",
      landingDir: "landing",
      devPort: 3002,
    },
  },
  {
    id: "experience-principles-repository",
    name: "Experience Principles Repository",
    statement: "Hidden on home page, still routable.",
    directory: "experiments/experience-principles-repository",
    documentationId: "doc-epr",
    prototypeId: "",
    status: "Abandoned",
    createdDate: "2024-11-01",
    lastModified: "2024-12-16",
    tags: ["design"],
  },
];

describe("buildHubSiteMapRoutes", () => {
  it("includes static hub routes first", () => {
    const routes = buildHubSiteMapRoutes({
      experiments,
      rootDir: "/tmp/does-not-exist",
    });
    expect(routes[0].path).toBe("/");
    // Doc pages removed by scoring-impact-rubric: the rubric renders on
    // experiment detail pages now, not on standalone routes.
    const paths = routes.map((route) => route.path);
    expect(paths).not.toContain("/scoring");
    expect(paths).not.toContain("/heuristics");
    expect(paths).not.toContain("/harness");
  });

  it("creates experiment detail routes for every experiment", () => {
    const routes = buildHubSiteMapRoutes({
      experiments,
      rootDir: "/tmp/does-not-exist",
    });
    expect(routes.map((route) => route.path)).toContain(
      "/experiments/best-day-ever",
    );
    expect(routes.map((route) => route.path)).toContain(
      "/experiments/experience-principles-repository",
    );
  });

  it("omits optional routes when requested", () => {
    const routes = buildHubSiteMapRoutes({
      experiments,
      rootDir: "/tmp/does-not-exist",
      includeOptionalRoutes: false,
    });

    expect(routes.map((route) => route.path)).not.toContain("/prototypes");
  });

  it("returns stable screenshot paths per route", () => {
    expect(getScreenshotPath("/")).toBe("screenshots/home.png");
    expect(getScreenshotPath("/workflow")).toBe("screenshots/workflow.png");
    expect(getScreenshotPath("/experiments/best-day-ever")).toBe(
      "screenshots/experiments--best-day-ever.png",
    );
    expect(getScreenshotPath("/landing/best-day-ever/")).toBe(
      "screenshots/landing--best-day-ever.png",
    );
  });
});

describe("experiment routes from Notion (notion-only-registry)", () => {
  async function experimentPaths() {
    const routes = await getExperimentHubSiteMapRoutes({
      experiments: publicExperiments(notionRows),
      rootDir: "/tmp/does-not-exist",
    });
    return routes.filter((r: { pageType: string }) => r.pageType === "experiment").map((r: { path: string }) => r.path);
  }

  it("gives every public Notion experiment its /experiments/<slug> route, and nothing else", async () => {
    const expected = notionRows.filter((e) => e.public).map((e) => `/experiments/${e.id}`);
    expect((await experimentPaths()).sort()).toEqual(expected.sort());
    expect(await experimentPaths()).toEqual(
      expect.arrayContaining(["/experiments/etsy-listing-kit", "/experiments/openspec-change-visualizer"]),
    );
  });

  it("leaves out private rows and keyword-explorer, which has no Notion row", async () => {
    const paths = await experimentPaths();
    for (const e of notionRows.filter((row) => !row.public)) expect(paths).not.toContain(`/experiments/${e.id}`);
    expect(paths).not.toContain("/experiments/keyword-explorer");
  });

  it("routes by the repo slug, not the display name", async () => {
    const routes = await getExperimentHubSiteMapRoutes({
      experiments: [{ id: "mvds", name: "Minimum Viable Design System", public: true, status: "Active", directory: "experiments/mvds" }],
      rootDir: "/tmp/does-not-exist",
    });
    expect(routes.map((r: { path: string }) => r.path)).toContain("/experiments/mvds");
  });
});
