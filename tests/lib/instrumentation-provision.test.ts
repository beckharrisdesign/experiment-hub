/**
 * property-per-experiment, task 3.6 (design D3): one command gives an
 * experiment its own GA4 property, set up the same way every time, and
 * refuses before creating anything when one already exists.
 */
import { describe, expect, it } from "vitest";
import {
  HUB_SITE,
  provisionMirror,
  ProvisionRefused,
  type AdminApi,
  type MirrorRow,
  type NotionWriter,
  type PropertySummary,
} from "@/lib/instrumentation/provision";
import type { ExperimentFacts, Registry, RegistryAsset } from "@/lib/registry/model";

function experiment(slug: string, name: string, assets: Partial<RegistryAsset>[], keyUrls: string[] = []): ExperimentFacts {
  return {
    slug,
    name,
    public: true,
    keyUrls,
    keywordFamily: [],
    checkpoints: [],
    assets: assets.map((a) => ({ row: `${name} · row`, retired: false, hubUse: "Hub route", ...a }) as RegistryAsset),
  };
}

const registry: Registry = {
  experiments: {
    "estate-sale-planner": experiment("estate-sale-planner", "Estate Sale Planner", [
      { hubUse: "Hub route", identifier: "/estate-sale-planner" },
    ]),
    "image-dithering": experiment("image-dithering", "Dither & Halftone Generator", [], [
      "https://dither.beckharrisdesign.com/",
    ]),
    "etsy-listing-kit": experiment("etsy-listing-kit", "Etsy Listing Kit", [
      { hubUse: "Hub route", identifier: "/etsy-listing-kit" },
      { hubUse: "GA4 mirror property", identifier: "512345678", text: "G-KITMIRROR1", row: "Etsy Listing Kit · GA4 mirror" },
    ]),
    lonely: experiment("lonely", "Lonely", []),
  },
};

function fakes(existing: PropertySummary[] = []) {
  const calls: string[] = [];
  const rows: MirrorRow[] = [];
  const admin: AdminApi = {
    async getProperty(id) {
      calls.push(`getProperty ${id}`);
      return { name: `properties/${id}`, displayName: "Labs", parent: "accounts/418711947", timeZone: "America/Chicago", currencyCode: "USD" };
    },
    async listProperties(account) {
      calls.push(`listProperties ${account}`);
      return existing;
    },
    async createProperty(body) {
      calls.push(`createProperty ${body.parent} ${body.displayName} ${body.timeZone} ${body.currencyCode}`);
      return { name: "properties/600000001", displayName: body.displayName };
    },
    async setRetention(id, retention) {
      calls.push(`setRetention ${id} ${retention}`);
    },
    async createWebStream(id, body) {
      calls.push(`createWebStream ${id} ${body.defaultUri}`);
      return { streamId: "9001", measurementId: "G-NEWMIRROR1" };
    },
    async disableEnhancedMeasurement(id, stream) {
      calls.push(`disableEnhancedMeasurement ${id} ${stream}`);
    },
    async createEventDimension(id, parameter) {
      calls.push(`createEventDimension ${id} ${parameter}`);
    },
  };
  const notion: NotionWriter = {
    async writeMirrorRow(row) {
      calls.push(`notion ${row.slug} ${row.propertyId} ${row.measurementId}`);
      rows.push(row);
      return `${row.experimentName} · GA4 mirror property`;
    },
  };
  return { admin, notion, calls, rows };
}

const googleWrites = (calls: string[]) => calls.filter((c) => !/^(getProperty|listProperties)/.test(c));

describe("provisionMirror", () => {
  it("refuses an unknown slug before any Google call", async () => {
    const f = fakes();
    await expect(provisionMirror({ slug: "nope", registry, ...f })).rejects.toThrow(ProvisionRefused);
    expect(f.calls).toEqual([]);
  });

  it("refuses an experiment that already has a mirror, naming it, before any Google call (1.2)", async () => {
    const f = fakes();
    await expect(provisionMirror({ slug: "etsy-listing-kit", registry, ...f })).rejects.toThrow(/512345678.*G-KITMIRROR1/);
    expect(f.calls).toEqual([]);
  });

  it("refuses when Google already has a property with the experiment's name, and creates nothing", async () => {
    const f = fakes([{ name: "properties/600000000", displayName: "Estate Sale Planner" }]);
    await expect(provisionMirror({ slug: "estate-sale-planner", registry, ...f })).rejects.toThrow(/600000000/);
    expect(googleWrites(f.calls)).toEqual([]);
  });

  it("refuses an experiment with no hub route and no Key URL", async () => {
    const f = fakes();
    await expect(provisionMirror({ slug: "lonely", registry, ...f })).rejects.toThrow(/Key URL/);
    expect(f.calls).toEqual([]);
  });

  it("creates a hub experiment's property in order and writes its Notion row (1.1)", async () => {
    const f = fakes();
    const result = await provisionMirror({ slug: "estate-sale-planner", registry, ...f });
    expect(googleWrites(f.calls)).toEqual([
      "createProperty accounts/418711947 Estate Sale Planner America/Chicago USD",
      "setRetention 600000001 FOURTEEN_MONTHS",
      `createWebStream 600000001 ${HUB_SITE}`,
      "disableEnhancedMeasurement 600000001 9001",
      "createEventDimension 600000001 experiment_slug",
      "createEventDimension 600000001 traffic_type",
      "notion estate-sale-planner 600000001 G-NEWMIRROR1",
    ]);
    expect(result).toEqual({
      propertyId: "600000001",
      measurementId: "G-NEWMIRROR1",
      url: "https://analytics.google.com/analytics/web/#/p600000001/reports/intelligenthome",
      notionRow: "Estate Sale Planner · GA4 mirror property",
    });
  });

  it("points an off-hub experiment's stream at its own site and prints the line for its tag", async () => {
    const f = fakes();
    const result = await provisionMirror({ slug: "image-dithering", registry, ...f });
    expect(f.calls).toContain("createWebStream 600000001 https://dither.beckharrisdesign.com");
    expect(result.offHubTagLine).toBe('const GA_MIRROR_ID = "G-NEWMIRROR1";');
  });
});
