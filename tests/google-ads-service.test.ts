/**
 * Unit tests for the hub's Google Ads campaign service
 * (openspec/changes/archive/2026-12-02-google-ads-campaign-service). Google calls are faked
 * through AdsOps; module payload tests mock the google-ads-api customer.
 * Test names cite the tasks.md §1 outcome they cover.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const mockCustomer = {
  query: vi.fn(),
  mutateResources: vi.fn(),
  campaigns: { update: vi.fn() },
  customConversionGoals: { create: vi.fn(), update: vi.fn() },
  conversionGoalCampaignConfigs: { update: vi.fn() },
  campaignConversionGoals: { update: vi.fn() },
};

vi.mock("google-ads-api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("google-ads-api")>();
  return {
    ...actual,
    GoogleAdsApi: class {
      Customer() {
        return mockCustomer;
      }
    },
  };
});

import { adsRefusal, attributeCampaign, campaignName, successEventFor } from "@/lib/google-ads/registry";
import { RegistryUnavailableError } from "@/lib/registry/load";
import { registrySnapshot, registryWith } from "./fixtures/registry";

/** The registry as Notion held it, saved; tests never call Notion. */
const REGISTRY = registrySnapshot();
import { checkPlan, utmSuffix } from "@/lib/google-ads/plan";
import {
  createCampaign,
  setCampaignGoal,
  getEnabledKeywordAutoApply,
  type CampaignDetail,
} from "@/lib/google-ads/campaigns";
import {
  addDays,
  buildReadout,
  createFromPlan,
  formatReadout,
  startRun,
  todayIn,
  type AdsOps,
} from "@/lib/google-ads/service";

const VALID_PLAN = {
  landingUrl: "https://etsy-listing-kit.vercel.app/",
  totalBudgetUsd: 15,
  days: 3,
  locations: [2840, 2124],
  languageId: 1000,
  keywords: [
    { text: "etsy listing photos", matchType: "PHRASE" },
    { text: "etsy listing photo maker", matchType: "EXACT" },
  ],
  negativeKeywords: ["free"],
  headlines: ["Etsy listing photos", "Six images from one design", "Ready in a minute"],
  descriptions: ["Turn one design into six listing images.", "Pay once, download all six."],
};

function detail(over: Partial<CampaignDetail>): CampaignDetail {
  return {
    id: "1",
    name: "x",
    status: "PAUSED",
    budgetPeriod: "DAILY",
    dailyBudgetUsd: 5,
    totalBudgetUsd: null,
    startDate: null,
    endDate: null,
    ...over,
  };
}

function fakeOps(over: Partial<AdsOps> = {}): AdsOps {
  return {
    listCampaignDetails: vi.fn(async () => []),
    createCampaign: vi.fn(async () => ({
      campaignId: "555",
      campaignResourceName: "customers/1/campaigns/555",
      budgetResourceName: "customers/1/campaignBudgets/9",
      adGroupResourceName: "customers/1/adGroups/7",
      status: "PAUSED" as const,
    })),
    setCampaignGoal: vi.fn(async () => ({})),
    getCampaignGoal: vi.fn(async () => ({ campaignLevel: true, customGoalResourceName: "g", standardGoalsCounting: 0 })),
    setCampaignDates: vi.fn(async () => {}),
    enableCampaign: vi.fn(async () => ({})),
    getAccountTimeZone: vi.fn(async () => "America/Chicago"),
    getEnabledKeywordAutoApply: vi.fn(async () => []),
    getPerformance: vi.fn(async () => []),
    ...over,
  };
}

let root: string;

async function writePlan(slug: string, run: string, plan: unknown) {
  const dir = join(root, "experiments", slug, "ads");
  await mkdir(dir, { recursive: true });
  await writeFile(join(dir, `${run}.json`), JSON.stringify(plan, null, 2));
}

const ok200 = async () => ({ status: 200 });
const NOW = () => new Date("2026-12-01T18:00:00Z"); // noon in Chicago

beforeEach(async () => {
  vi.clearAllMocks();
  root = await mkdtemp(join(tmpdir(), "ads-service-"));
});

afterEach(async () => {
  await rm(root, { recursive: true, force: true });
  vi.unstubAllEnvs();
});

describe("registry", () => {
  it("names a run by the convention", () => {
    expect(campaignName("etsy-listing-kit", "burst2")).toBe("etsy-listing-kit-burst2");
  });

  it("maps a conventional name to its experiment by the longest slug", () => {
    expect(attributeCampaign("etsy-listing-kit-burst2", REGISTRY)).toEqual({
      kind: "experiment",
      slug: "etsy-listing-kit",
      run: "burst2",
    });
  });

  it("reads pre-convention campaigns as legacy before matching a slug (1.8)", () => {
    expect(attributeCampaign("etsy-listing-kit-test1", REGISTRY)).toEqual({ kind: "legacy" });
    expect(attributeCampaign("SSO-validation-phase1", REGISTRY)).toEqual({ kind: "legacy" });
  });

  it("reads a renamed or hand-made campaign as unattributed", () => {
    expect(attributeCampaign("my new campaign", REGISTRY)).toEqual({ kind: "unattributed" });
    expect(attributeCampaign("etsy-listing-kit-Burst 2", REGISTRY)).toEqual({ kind: "unattributed" });
  });
});

describe("plan checks (1.3, 1.4)", () => {
  it("accepts a plan that follows the convention", () => {
    expect(checkPlan(VALID_PLAN, "etsy-listing-kit", "burst2", REGISTRY)).toMatchObject({ ok: true });
  });

  it("refuses a plan with no cap, no locations, too many days and a broad keyword, naming each", () => {
    const { totalBudgetUsd: _cap, ...noCap } = VALID_PLAN;
    const result = checkPlan(
      {
        ...noCap,
        locations: [],
        days: 120,
        keywords: [{ text: "embroidery mockup", matchType: "BROAD" }],
      },
      "etsy-listing-kit",
      "burst2",
      REGISTRY,
    );
    expect(result.ok).toBe(false);
    const problems = (result as { problems: string[] }).problems.join("\n");
    expect(problems).toMatch(/no total budget/);
    expect(problems).toMatch(/no locations/);
    expect(problems).toMatch(/at most 89 days/);
    expect(problems).toMatch(/Broad match isn't allowed/);
  });

  it("refuses a run shorter than Google's 3-day minimum for a total budget", () => {
    const result = checkPlan({ ...VALID_PLAN, days: 2 }, "etsy-listing-kit", "burst2", REGISTRY);
    expect((result as { problems: string[] }).problems.join("\n")).toMatch(/at least 3 days/);
  });

  it("refuses an experiment with no conversion action, naming the Assets field to fill (spec 1.4)", () => {
    // estate-sale-planner has a Notion row, but no Ads conversion action row.
    const result = checkPlan(VALID_PLAN, "estate-sale-planner", "burst1", REGISTRY);
    expect((result as { problems: string[] }).problems.join("\n")).toContain(
      "estate-sale-planner has no BHD Labs Assets row with Hub use = Ads conversion action",
    );
  });

  it("refuses an experiment with no success event, naming the row to add (instrument-from-day-one 3.13)", () => {
    // A conversion action alone isn't enough: the ladder's level 2 comes first (design D12).
    const registry = registryWith("demo-experiment", [
      { hubUse: "Ads conversion action", identifier: "123456", text: "Demo signup" },
    ]);
    const result = checkPlan(VALID_PLAN, "demo-experiment", "burst1", registry);
    const problems = (result as { problems: string[] }).problems.join("\n");
    expect(problems).toContain("demo-experiment needs a success event before it can run ads");
    expect(problems).toContain("Hub use = Success event");
    expect(successEventFor("demo-experiment", registry)).toBeUndefined();
  });

  it("reads an experiment's success event, ignoring a retired one", () => {
    const registry = registryWith("demo-experiment", [
      { hubUse: "Success event", identifier: "old_signup", retired: true },
      { hubUse: "Success event", identifier: "sign_up" },
    ]);
    expect(successEventFor("demo-experiment", registry)).toBe("sign_up");
  });

  it("refuses a slug Notion doesn't have, naming the database (spec 1.3)", () => {
    expect(adsRefusal("not-an-experiment", REGISTRY)).toBe(
      'No experiment has repo = "not-an-experiment" in the BHD Labs Database. Check the slug, or add the experiment\'s row there.',
    );
    expect(adsRefusal("etsy-listing-kit", REGISTRY)).toBeNull();
  });

  it("refuses a landing URL that already carries UTM tags", () => {
    const result = checkPlan(
      { ...VALID_PLAN, landingUrl: "https://example.com/?utm_source=google" },
      "etsy-listing-kit",
      "burst2",
      REGISTRY,
    );
    expect((result as { problems: string[] }).problems.join("\n")).toMatch(/already carries utm_source/);
  });

  it("refuses a draft plan", () => {
    const result = checkPlan({ ...VALID_PLAN, draft: true }, "etsy-listing-kit", "burst2", REGISTRY);
    expect((result as { problems: string[] }).problems.join("\n")).toMatch(/marked draft/);
  });
});

describe("createFromPlan (1.1–1.5)", () => {
  it("stops before any Google call when the registry can't be read from Notion (spec 1.5)", async () => {
    vi.stubEnv("NOTION_TOKEN", "");
    vi.stubEnv("NOTION_EXPERIMENTS_DATA_SOURCE_ID", "");
    try {
      await writePlan("etsy-listing-kit", "burst2", VALID_PLAN);
      const ops = fakeOps();
      // No registry given, so create loads it, and Notion isn't reachable here.
      await expect(createFromPlan("etsy-listing-kit", "burst2", { ops, root, fetcher: ok200 })).rejects.toBeInstanceOf(
        RegistryUnavailableError,
      );
      await expect(startRun("etsy-listing-kit-burst2", { ops, root })).rejects.toBeInstanceOf(RegistryUnavailableError);
      await expect(buildReadout("2026-12-01", "2026-12-04", { ops })).rejects.toBeInstanceOf(RegistryUnavailableError);
      for (const fn of Object.values(ops)) expect(fn).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("refuses a slug with no Notion row before any Google call (spec 1.3)", async () => {
    const ops = fakeOps();
    const outcome = await createFromPlan("not-an-experiment", "burst2", { registry: REGISTRY, ops, root, fetcher: ok200 });
    expect(outcome.ok).toBe(false);
    expect((outcome as { problems: string[] }).problems[0]).toBe(
      'No experiment has repo = "not-an-experiment" in the BHD Labs Database. Check the slug, or add the experiment\'s row there.',
    );
    for (const fn of Object.values(ops)) expect(fn).not.toHaveBeenCalled();
  });

  it("creates a paused, capped campaign with the convention and sets its goal (1.1, 1.2)", async () => {
    await writePlan("etsy-listing-kit", "burst2", VALID_PLAN);
    const ops = fakeOps();
    const outcome = await createFromPlan("etsy-listing-kit", "burst2", { registry: REGISTRY, ops, root, fetcher: ok200, now: NOW });

    expect(outcome.ok).toBe(true);
    expect(ops.createCampaign).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "etsy-listing-kit-burst2",
        totalBudgetUsd: 15,
        startDate: "2026-12-02",
        endDate: "2026-12-05",
        finalUrlSuffix: "utm_source=google&utm_medium=cpc&utm_campaign=etsy-listing-kit-burst2",
        locationIds: [2840, 2124],
        languageId: 1000,
        aiMax: false,
      }),
    );
    expect(ops.setCampaignGoal).toHaveBeenCalledWith("555", "7917701953", "etsy-listing-kit goal");
    const saved = JSON.parse(await readFile(join(root, "experiments/etsy-listing-kit/ads/burst2.json"), "utf8"));
    expect(saved.campaignId).toBe("555");
  });

  it("refuses a landing page that doesn't load, before any write (1.4)", async () => {
    await writePlan("etsy-listing-kit", "burst2", VALID_PLAN);
    const ops = fakeOps();
    const outcome = await createFromPlan("etsy-listing-kit", "burst2", { registry: REGISTRY,
      ops,
      root,
      fetcher: async () => ({ status: 404 }),
    });
    expect(outcome).toMatchObject({ ok: false });
    expect((outcome as { problems: string[] }).problems.join("\n")).toMatch(/HTTP 404/);
    expect(ops.createCampaign).not.toHaveBeenCalled();
  });

  it("refuses when keyword auto-apply is on, naming the types (1.5)", async () => {
    await writePlan("etsy-listing-kit", "burst2", VALID_PLAN);
    const ops = fakeOps({ getEnabledKeywordAutoApply: vi.fn(async () => ["KEYWORD", "USE_BROAD_MATCH_KEYWORD"]) });
    const outcome = await createFromPlan("etsy-listing-kit", "burst2", { registry: REGISTRY, ops, root, fetcher: ok200 });
    expect((outcome as { problems: string[] }).problems.join("\n")).toMatch(/KEYWORD, USE_BROAD_MATCH_KEYWORD/);
    expect(ops.createCampaign).not.toHaveBeenCalled();
  });

  it("refuses a name that already exists", async () => {
    await writePlan("etsy-listing-kit", "burst2", VALID_PLAN);
    const ops = fakeOps({
      listCampaignDetails: vi.fn(async () => [detail({ name: "etsy-listing-kit-burst2" })]),
    });
    const outcome = await createFromPlan("etsy-listing-kit", "burst2", { registry: REGISTRY, ops, root, fetcher: ok200 });
    expect((outcome as { problems: string[] }).problems.join("\n")).toMatch(/already exists/);
    expect(ops.createCampaign).not.toHaveBeenCalled();
  });

  it("reports a failed goal step with the campaign still paused, and finishes it on re-run", async () => {
    await writePlan("etsy-listing-kit", "burst2", VALID_PLAN);
    const failing = fakeOps({ setCampaignGoal: vi.fn(async () => { throw new Error("quota"); }) });
    const first = await createFromPlan("etsy-listing-kit", "burst2", { registry: REGISTRY, ops: failing, root, fetcher: ok200, now: NOW });
    expect(first.ok).toBe(false);
    expect((first as { problems: string[] }).problems[0]).toMatch(/exists and is paused.*Run create again/);

    const retry = fakeOps({ getCampaignGoal: vi.fn(async () => ({ campaignLevel: false, customGoalResourceName: null, standardGoalsCounting: 5 })) });
    const second = await createFromPlan("etsy-listing-kit", "burst2", { registry: REGISTRY, ops: retry, root, fetcher: ok200 });
    expect(second.ok).toBe(true);
    expect(retry.createCampaign).not.toHaveBeenCalled();
    expect(retry.setCampaignGoal).toHaveBeenCalledWith("555", "7917701953", "etsy-listing-kit goal");
  });
});

describe("startRun (1.6, 1.7)", () => {
  it("dates a paused run from today and enables it (1.6)", async () => {
    await writePlan("etsy-listing-kit", "burst2", { ...VALID_PLAN, campaignId: "555" });
    const ops = fakeOps({
      listCampaignDetails: vi.fn(async () => [
        detail({ id: "555", name: "etsy-listing-kit-burst2", totalBudgetUsd: 15, budgetPeriod: "CUSTOM_PERIOD" }),
      ]),
    });
    const outcome = await startRun("etsy-listing-kit-burst2", { registry: REGISTRY, ops, root, now: NOW });
    expect(outcome.ok).toBe(true);
    expect(ops.setCampaignDates).toHaveBeenCalledWith("555", "2026-12-01", "2026-12-04");
    expect(ops.enableCampaign).toHaveBeenCalledWith("555");
    expect((outcome as { lines: string[] }).lines.join("\n")).toMatch(/at most \$15\.00/);
  });

  it("refuses a legacy campaign and changes nothing (1.7)", async () => {
    const ops = fakeOps();
    const outcome = await startRun("SSO-validation-phase1", { registry: REGISTRY, ops, root });
    expect((outcome as { problems: string[] }).problems[0]).toMatch(/has no plan/);
    expect(ops.enableCampaign).not.toHaveBeenCalled();
  });

  it("refuses a campaign whose goal step never finished", async () => {
    await writePlan("etsy-listing-kit", "burst2", { ...VALID_PLAN, campaignId: "555" });
    const ops = fakeOps({
      listCampaignDetails: vi.fn(async () => [detail({ id: "555", name: "etsy-listing-kit-burst2" })]),
      getCampaignGoal: vi.fn(async () => ({ campaignLevel: false, customGoalResourceName: null, standardGoalsCounting: 5 })),
    });
    const outcome = await startRun("etsy-listing-kit-burst2", { registry: REGISTRY, ops, root });
    expect((outcome as { problems: string[] }).problems.join("\n")).toMatch(/no goal of its own/);
    expect(ops.enableCampaign).not.toHaveBeenCalled();
  });

  it("refuses a campaign that still counts account-wide goals besides its own", async () => {
    await writePlan("etsy-listing-kit", "burst2", { ...VALID_PLAN, campaignId: "555" });
    const ops = fakeOps({
      listCampaignDetails: vi.fn(async () => [detail({ id: "555", name: "etsy-listing-kit-burst2" })]),
      getCampaignGoal: vi.fn(async () => ({ campaignLevel: true, customGoalResourceName: "g", standardGoalsCounting: 5 })),
    });
    const outcome = await startRun("etsy-listing-kit-burst2", { registry: REGISTRY, ops, root });
    expect((outcome as { problems: string[] }).problems.join("\n")).toMatch(/still counts 5 account-wide goal/);
    expect(ops.enableCampaign).not.toHaveBeenCalled();
  });

  it("refuses a campaign that isn't paused", async () => {
    await writePlan("etsy-listing-kit", "burst2", { ...VALID_PLAN, campaignId: "555" });
    const ops = fakeOps({
      listCampaignDetails: vi.fn(async () => [detail({ id: "555", name: "etsy-listing-kit-burst2", status: "ENABLED" })]),
    });
    const outcome = await startRun("etsy-listing-kit-burst2", { registry: REGISTRY, ops, root });
    expect((outcome as { problems: string[] }).problems.join("\n")).toMatch(/ENABLED, not PAUSED/);
  });
});

describe("readout (1.8, 1.9, 1.11)", () => {
  it("lists every campaign once, with experiment, legacy or unattributed, and cost against cap", async () => {
    const ops = fakeOps({
      listCampaignDetails: vi.fn(async () => [
        detail({ id: "1", name: "etsy-listing-kit-test1" }),
        detail({ id: "2", name: "etsy-listing-kit-burst2", totalBudgetUsd: 15 }),
        detail({ id: "3", name: "service-0614", status: "REMOVED" }),
        detail({ id: "4", name: "hand made" }),
      ]),
      getPerformance: vi.fn(async () => [
        { campaignId: "2", campaignName: "etsy-listing-kit-burst2", impressions: 100, clicks: 4, costUsd: 7.25, conversions: 1 },
      ]),
    });
    const rows = await buildReadout("2026-12-01", "2026-12-04", { registry: REGISTRY, ops });
    expect(rows.map((r) => [r.campaign, r.experiment, r.capUsd])).toEqual([
      ["etsy-listing-kit-test1", "legacy", null],
      ["etsy-listing-kit-burst2", "etsy-listing-kit", 15],
      ["service-0614", "legacy", null],
      ["hand made", "unattributed", null],
    ]);
    expect(rows[1]).toMatchObject({ costUsd: 7.25, clicks: 4, conversions: 1 });
    expect(rows[0]).toMatchObject({ costUsd: 0, clicks: 0 });

    const markdown = formatReadout(rows, "2026-12-01", "2026-12-04", "2026-12-05", "6711606591");
    expect(markdown).toContain("## Google Ads readout, 2026-12-01 to 2026-12-04");
    expect(markdown).toContain("Read 2026-12-05 from account 671-160-6591");
    expect(markdown).toContain("| etsy-listing-kit-burst2 | etsy-listing-kit | PAUSED | $7.25 | $15.00 | 4 | 1 |");
    expect(markdown).toContain("| etsy-listing-kit-test1 | legacy | PAUSED | $0.00 | no cap | 0 | 0 |");
  });
});

describe("dates", () => {
  it("reads today in the account's time zone, not the machine's", () => {
    expect(todayIn("America/Chicago", new Date("2026-12-02T03:00:00Z"))).toBe("2026-12-01");
  });

  it("adds days across a month end", () => {
    expect(addDays("2026-11-30", 3)).toBe("2026-12-03");
  });
});

describe("module options for the service", () => {
  const FULL_ENV = {
    GOOGLE_ADS_DEVELOPER_TOKEN: "dev-token",
    GOOGLE_ADS_CLIENT_ID: "client-id",
    GOOGLE_ADS_CLIENT_SECRET: "client-secret",
    GOOGLE_ADS_REFRESH_TOKEN: "refresh-token",
    GOOGLE_ADS_TEST_CUSTOMER_ID: "123-456-7890",
  };
  beforeEach(() => {
    for (const [k, v] of Object.entries(FULL_ENV)) vi.stubEnv(k, v);
    vi.stubEnv("GOOGLE_ADS_CUSTOMER_ID", "");
    vi.stubEnv("GOOGLE_ADS_LOGIN_CUSTOMER_ID", "");
  });

  it("creates a total budget, dates, URL suffix, Presence locations, language and AI Max off", async () => {
    mockCustomer.mutateResources.mockResolvedValue({ mutate_operation_responses: [] });
    await createCampaign({
      name: "etsy-listing-kit-burst2",
      totalBudgetUsd: 15,
      startDate: "2026-12-02",
      endDate: "2026-12-05",
      finalUrl: "https://example.com/",
      finalUrlSuffix: utmSuffix("etsy-listing-kit", "burst2"),
      locationIds: [2840],
      languageId: 1000,
      aiMax: false,
      headlines: ["One", "Two", "Three"],
      descriptions: ["First", "Second"],
      keywords: [{ text: "etsy listing photos", matchType: "PHRASE" }],
    });
    const ops = mockCustomer.mutateResources.mock.calls[0][0];
    const budget = ops[0].resource;
    expect(budget).toMatchObject({ period: 5, total_amount_micros: 15_000_000 });
    expect(budget.amount_micros).toBeUndefined();
    const campaign = ops[1].resource;
    expect(campaign).toMatchObject({
      status: 3,
      start_date_time: "2026-12-02 00:00:00",
      end_date_time: "2026-12-05 23:59:59",
      final_url_suffix: "utm_source=google&utm_medium=cpc&utm_campaign=etsy-listing-kit-burst2",
      geo_target_type_setting: { positive_geo_target_type: 7 },
      ai_max_setting: { enable_ai_max: false },
    });
    const criteria = ops.filter((op: { entity: string }) => op.entity === "campaign_criterion");
    expect(criteria.map((op: { resource: Record<string, unknown> }) => op.resource)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ location: { geo_target_constant: "geoTargetConstants/2840" } }),
        expect.objectContaining({ language: { language_constant: "languageConstants/1000" } }),
      ]),
    );
  });

  it("refuses a total budget without dates, and both budget kinds at once", async () => {
    const base = {
      name: "n",
      finalUrl: "https://example.com/",
      headlines: ["One", "Two", "Three"],
      descriptions: ["First", "Second"],
      keywords: [{ text: "k" }],
    };
    await expect(createCampaign({ ...base, totalBudgetUsd: 15 })).rejects.toThrow(/needs startDate and endDate/);
    await expect(createCampaign({ ...base, totalBudgetUsd: 15, dailyBudgetUsd: 5 })).rejects.toThrow(/exactly one/);
    expect(mockCustomer.mutateResources).not.toHaveBeenCalled();
  });

  it("sets a campaign goal by reusing or creating a custom goal, then updating the campaign's config", async () => {
    mockCustomer.query.mockResolvedValueOnce([]); // no existing custom goal
    mockCustomer.query.mockResolvedValueOnce([
      { campaign_conversion_goal: { resource_name: "customers/1234567890/campaignConversionGoals/555~PURCHASE~WEBSITE", biddable: true } },
      { campaign_conversion_goal: { resource_name: "customers/1234567890/campaignConversionGoals/555~SIGNUP~WEBSITE", biddable: true } },
      { campaign_conversion_goal: { resource_name: "customers/1234567890/campaignConversionGoals/555~PAGE_VIEW~WEBSITE", biddable: false } },
    ]);
    mockCustomer.customConversionGoals.create.mockResolvedValue({
      results: [{ resource_name: "customers/1234567890/customConversionGoals/77" }],
    });
    await setCampaignGoal("555", "7917701953", "etsy-listing-kit goal");
    expect(mockCustomer.customConversionGoals.create).toHaveBeenCalledWith([
      expect.objectContaining({
        name: "etsy-listing-kit goal",
        conversion_actions: ["customers/1234567890/conversionActions/7917701953"],
      }),
    ]);
    expect(mockCustomer.conversionGoalCampaignConfigs.update).toHaveBeenCalledWith([
      {
        resource_name: "customers/1234567890/conversionGoalCampaignConfigs/555",
        custom_conversion_goal: "customers/1234567890/customConversionGoals/77",
      },
    ]);
    // Standard goals stay attached alongside a custom goal unless marked not biddable.
    expect(mockCustomer.campaignConversionGoals.update).toHaveBeenCalledWith([
      { resource_name: "customers/1234567890/campaignConversionGoals/555~PURCHASE~WEBSITE", biddable: false },
      { resource_name: "customers/1234567890/campaignConversionGoals/555~SIGNUP~WEBSITE", biddable: false },
    ]);
  });

  it("reuses and renames a custom goal that already counts the same action", async () => {
    mockCustomer.query.mockResolvedValueOnce([
      {
        custom_conversion_goal: {
          resource_name: "customers/1234567890/customConversionGoals/88",
          name: "etsy-listing-kit-walkthrough goal",
          conversion_actions: ["customers/1234567890/conversionActions/7917701953"],
          status: 2,
        },
      },
      {
        custom_conversion_goal: {
          resource_name: "customers/1234567890/customConversionGoals/99",
          name: "something else",
          conversion_actions: ["customers/1234567890/conversionActions/7659388987"],
          status: 2,
        },
      },
    ]);
    mockCustomer.query.mockResolvedValueOnce([]); // no standard goals counting
    await setCampaignGoal("556", "7917701953", "etsy-listing-kit goal");
    expect(mockCustomer.customConversionGoals.create).not.toHaveBeenCalled();
    expect(mockCustomer.customConversionGoals.update).toHaveBeenCalledWith([
      { resource_name: "customers/1234567890/customConversionGoals/88", name: "etsy-listing-kit goal" },
    ]);
    expect(mockCustomer.conversionGoalCampaignConfigs.update).toHaveBeenCalledWith([
      {
        resource_name: "customers/1234567890/conversionGoalCampaignConfigs/556",
        custom_conversion_goal: "customers/1234567890/customConversionGoals/88",
      },
    ]);
  });

  it("reports only keyword auto-apply types that are enabled", async () => {
    mockCustomer.query.mockResolvedValue([
      { recommendation_subscription: { type: 3, status: 2 } },
      { recommendation_subscription: { type: 20, status: 3 } },
      { recommendation_subscription: { type: 14, status: 2 } },
    ]);
    expect(await getEnabledKeywordAutoApply()).toEqual(["KEYWORD", "KEYWORD_MATCH_TYPE"]);
  });
});

describe("describeAdsError", () => {
  it("names each error's message, code and field path", async () => {
    const { describeAdsError } = await import("@/lib/google-ads/errors");
    const lines = describeAdsError({
      errors: [
        {
          message: "The error code is not in this version.",
          error_code: { campaign_error: 170 },
          location: {
            field_path_elements: [
              { field_name: "mutate_operations", index: 1 },
              { field_name: "campaign_operation" },
              { field_name: "create" },
              { field_name: "ai_max_setting" },
            ],
          },
        },
      ],
      request_id: "abc",
    });
    expect(lines[0]).toBe(
      'The error code is not in this version. code {"campaign_error":170} at mutate_operations[1].campaign_operation.create.ai_max_setting',
    );
    expect(lines[1]).toBe("Google request ID: abc");
  });

  it("falls back to the plain message for other errors", async () => {
    const { describeAdsError } = await import("@/lib/google-ads/errors");
    expect(describeAdsError(new Error("boom"))).toEqual(["boom"]);
  });
});

describe("createFromPlan reports a refused campaign without throwing", () => {
  it("returns Google's reasons and records no campaign ID", async () => {
    await writePlan("etsy-listing-kit", "burst2", VALID_PLAN);
    const ops = fakeOps({
      createCampaign: vi.fn(async () => {
        throw { errors: [{ message: "Resource was not found." }] };
      }),
    });
    const outcome = await createFromPlan("etsy-listing-kit", "burst2", { registry: REGISTRY, ops, root, fetcher: ok200, now: NOW });
    expect(outcome.ok).toBe(false);
    expect((outcome as { problems: string[] }).problems.join("\n")).toMatch(/nothing was created[\s\S]*Resource was not found/);
    const saved = JSON.parse(await readFile(join(root, "experiments/etsy-listing-kit/ads/burst2.json"), "utf8"));
    expect(saved.campaignId).toBeUndefined();
    expect(ops.setCampaignGoal).not.toHaveBeenCalled();
  });
});
