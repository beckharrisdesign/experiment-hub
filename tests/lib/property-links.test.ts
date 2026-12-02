/**
 * experiment-property-links: the edit-mode Links panel's data. Builders turn a
 * property's identifier into the URL that opens it; the resolver gathers an
 * experiment's links from the registries (spec scenarios 1.1–1.6, 1.8).
 */
import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { OrganicExperiment } from "@/lib/organic/registry";
import { registrySnapshot } from "../fixtures/registry";
import {
  adsAccountUrl,
  adsCampaignUrl,
  ga4Url,
  readAdsRuns,
  repoUrl,
  linkSources,
  resolvePropertyLinks,
  searchConsoleUrl,
  vercelProjectUrl,
  wpAdminUrl,
  type PropertyLinkExtras,
  type PropertyLinkGroup,
} from "@/lib/property-links";

const labels = (groups: PropertyLinkGroup[]) =>
  groups.map((g) => [g.group, g.links.map((l) => l.label)]);
const link = (groups: PropertyLinkGroup[], label: string) =>
  groups.flatMap((g) => g.links).find((l) => l.label === label);

describe("URL builders", () => {
  it("opens a Search Console property by its exact string, for both kinds", () => {
    expect(searchConsoleUrl("https://peaceloveandcompost.com/")).toBe(
      "https://search.google.com/search-console?resource_id=https%3A%2F%2Fpeaceloveandcompost.com%2F",
    );
    expect(searchConsoleUrl("sc-domain:simpleseedorganizer.app")).toBe(
      "https://search.google.com/search-console?resource_id=sc-domain%3Asimpleseedorganizer.app",
    );
  });

  it("opens a GA4 property's home report", () => {
    expect(ga4Url("383008267")).toBe(
      "https://analytics.google.com/analytics/web/#/p383008267/reports/intelligenthome",
    );
  });

  it("opens the Ads account without the picker, and a campaign by ID", () => {
    expect(adsAccountUrl()).toBe("https://ads.google.com/aw/campaigns?ocid=917273027");
    expect(adsCampaignUrl("23959912764")).toBe(
      "https://ads.google.com/aw/overview?ocid=917273027&campaignId=23959912764",
    );
  });

  it("builds Vercel, WordPress admin and repo URLs", () => {
    expect(vercelProjectUrl("simple-seed-organizer")).toBe(
      "https://vercel.com/katy-beckharrisdes-projects/simple-seed-organizer",
    );
    expect(wpAdminUrl("https://peaceloveandcompost.com")).toBe("https://peaceloveandcompost.com/wp-admin/");
    expect(repoUrl("mvds")).toBe("https://github.com/beckharrisdesign/mvds");
  });
});

describe("resolvePropertyLinks", () => {
  const organic: Record<string, OrganicExperiment> = {
    sso: {
      searchConsole: { site: "sc-domain:simpleseedorganizer.app" },
      ga4: { propertyId: "383008267" },
      keyUrls: ["https://simpleseedorganizer.app"],
    },
    plc: {
      searchConsole: { site: "https://peaceloveandcompost.com/" },
      ga4: { propertyId: "388472804" },
      keyUrls: ["https://peaceloveandcompost.com/"],
    },
    dither: {
      searchConsole: {
        site: "https://dither.beckharrisdesign.com/",
        previous: { site: "https://dither-halftone-generator.vercel.app/", through: "2026-11-30" },
      },
      keyUrls: ["https://dither.beckharrisdesign.com/"],
      vercel: {
        teamId: "team_x",
        projectId: "prj_x",
        projectName: "dither-halftone-generator",
        dashboard: "https://vercel.com/katy-beckharrisdes-projects/dither-halftone-generator/analytics",
      },
    },
    mvds: {
      searchConsole: { site: "https://mvds-roan.vercel.app/" },
      keyUrls: ["https://mvds-roan.vercel.app/", "https://mvds-roan.vercel.app/storybook/"],
    },
  };
  const extras: Record<string, PropertyLinkExtras> = {
    sso: { vercelProject: "simple-seed-organizer", campaigns: [{ id: "23959912764", name: "SSO-validation-phase1" }] },
    plc: { wordpress: "https://peaceloveandcompost.com/", ionos: true },
    mvds: { repo: "mvds" },
  };
  const ads = { sso: {} };
  const deps = { organic, extras, ads };

  it("1.1 gives Seed Organizer its five links, in group order", () => {
    const groups = resolvePropertyLinks("sso", { ...deps, notionUrl: "https://simpleseedorganizer.app/" });
    expect(labels(groups)).toEqual([
      ["Site", ["Live site"]],
      ["Search", ["Search Console"]],
      ["Analytics", ["Google Analytics"]],
      ["Ads", ["Google Ads"]],
      ["Hosting & admin", ["Vercel"]],
    ]);
    expect(link(groups, "Live site")).toMatchObject({
      detail: "simpleseedorganizer.app",
      href: "https://simpleseedorganizer.app/",
    });
    expect(link(groups, "Google Analytics")?.detail).toBe("GA4 · 383008267");
    expect(link(groups, "Google Ads")).toMatchObject({
      detail: "SSO-validation-phase1",
      href: adsCampaignUrl("23959912764"),
    });
  });

  it("1.2 gives Peace Love & Compost WordPress admin and IONOS, and no Ads group", () => {
    const groups = resolvePropertyLinks("plc", { ...deps, notionUrl: "https://peaceloveandcompost.com" });
    expect(labels(groups).find(([g]) => g === "Hosting & admin")).toEqual([
      "Hosting & admin",
      ["WordPress admin", "IONOS"],
    ]);
    expect(groups.map((g) => g.group)).not.toContain("Ads");
    expect(link(groups, "WordPress admin")?.href).toBe("https://peaceloveandcompost.com/wp-admin/");
  });

  it("1.3 links Search Console to the property itself", () => {
    const groups = resolvePropertyLinks("plc", deps);
    expect(link(groups, "Search Console")).toMatchObject({
      detail: "peaceloveandcompost.com",
      href: searchConsoleUrl("https://peaceloveandcompost.com/"),
    });
  });

  it("1.4 lists Dither's previous Search Console property with a badge", () => {
    const groups = resolvePropertyLinks("dither", deps);
    const search = groups.find((g) => g.group === "Search")?.links ?? [];
    expect(search.map((l) => [l.detail, l.badge])).toEqual([
      ["dither.beckharrisdesign.com", undefined],
      ["dither-halftone-generator.vercel.app", "previous"],
    ]);
    expect(link(groups, "Vercel Web Analytics")?.href).toBe(
      "https://vercel.com/katy-beckharrisdes-projects/dither-halftone-generator/analytics",
    );
  });

  it("1.5 picks up a newly registered property with no component change", () => {
    const groups = resolvePropertyLinks("new-site", {
      organic: { "new-site": { searchConsole: { site: "https://example.org/" }, ga4: { propertyId: "1" } } },
      extras: {},
      ads: {},
    });
    expect(labels(groups)).toEqual([
      ["Search", ["Search Console"]],
      ["Analytics", ["Google Analytics"]],
    ]);
  });

  it("1.6 falls back to the first key URL when the Notion URL is empty", () => {
    const groups = resolvePropertyLinks("mvds", { ...deps, notionUrl: "" });
    expect(link(groups, "Live site")?.href).toBe("https://mvds-roan.vercel.app/");
    expect(link(groups, "GitHub")?.href).toBe(repoUrl("mvds"));
  });

  it("1.8 resolves nothing for an experiment with no properties", () => {
    expect(resolvePropertyLinks("nothing", deps)).toEqual([]);
  });

  it("lists each Ads run that has a campaign, and the account when there is none", () => {
    const withRun = resolvePropertyLinks("kit", {
      organic: {},
      extras: {},
      ads: { kit: {} },
      adsRuns: [{ id: "24579769133", name: "etsy-listing-kit-burst2" }],
    });
    expect(link(withRun, "Google Ads")).toMatchObject({
      detail: "etsy-listing-kit-burst2",
      href: adsCampaignUrl("24579769133"),
    });
    const bare = resolvePropertyLinks("kit", { organic: {}, extras: {}, ads: { kit: {} } });
    expect(link(bare, "Google Ads")).toMatchObject({ detail: "Account 671-160-6591", href: adsAccountUrl() });
  });
});

describe("linkSources (the registry in Notion)", () => {
  const sources = linkSources(registrySnapshot());

  it("gives Seed Organizer its five links from the saved registry", () => {
    const groups = resolvePropertyLinks("simple-seed-organizer", {
      ...sources,
      notionUrl: "https://simpleseedorganizer.app/",
    });
    expect(labels(groups)).toEqual([
      ["Site", ["Live site"]],
      ["Search", ["Search Console"]],
      ["Analytics", ["Google Analytics"]],
      ["Ads", ["Google Ads"]],
      ["Hosting & admin", ["Vercel"]],
    ]);
  });

  it("links a campaign once when Notion and a plan file both name it", () => {
    const [notionCampaign] = sources.extras["simple-seed-organizer"].campaigns ?? [];
    const groups = resolvePropertyLinks("simple-seed-organizer", { ...sources, adsRuns: [notionCampaign] });
    expect(groups.find((g) => g.group === "Ads")?.links).toHaveLength(1);
  });

  it("gives an experiment with no Assets rows no card", () => {
    expect(resolvePropertyLinks("pomodoro-maker", sources)).toEqual([]);
  });
});

describe("readAdsRuns", () => {
  it("reads runs that have a campaign ID and skips drafts and missing folders", async () => {
    const root = await mkdtemp(join(tmpdir(), "property-links-"));
    const dir = join(root, "experiments", "kit", "ads");
    await mkdir(dir, { recursive: true });
    await writeFile(join(dir, "burst2.json"), JSON.stringify({ campaignId: "24579769133" }));
    await writeFile(join(dir, "phase3.json"), JSON.stringify({ draft: true }));
    expect(await readAdsRuns("kit", root)).toEqual([{ id: "24579769133", name: "kit-burst2" }]);
    expect(await readAdsRuns("no-ads", root)).toEqual([]);
  });
});
