/**
 * The collector's Google Ads read (instrument-from-day-one 3.15), driven by
 * fixture responses: lifetime totals, campaigns that never served, the
 * send_to in an event snippet, and a rejected or misshapen query.
 */
import { enums } from "google-ads-api";
import { describe, expect, it } from "vitest";
import {
  ACTION_COUNTS_QUERY,
  ACTIONS_QUERY,
  CAMPAIGN_LIST_QUERY,
  CAMPAIGN_METRICS_QUERY,
  type AdsQueryClient,
  readAds,
  sendToFrom,
} from "@/lib/instrumentation/ads";

const SNIPPET = `<script>gtag('event', 'conversion', {'send_to': 'AW-10904266222/abcDEF'});</script>`;

const FIXTURE: Record<string, unknown> = {
  [CAMPAIGN_METRICS_QUERY]: [
    {
      campaign: { id: 11, name: "etsy-listing-kit-test1", status: enums.CampaignStatus.PAUSED, start_date_time: "2026-07-31 00:00:00" },
      campaign_budget: { total_amount_micros: 15_000_000 },
      metrics: { impressions: 972, clicks: 30, cost_micros: 56_030_000, conversions: 0, all_conversions: 0 },
    },
    {
      campaign: { id: 12, name: "SSO-validation-phase1", status: enums.CampaignStatus.PAUSED },
      metrics: { impressions: "1830", clicks: "40", cost_micros: "38670000", conversions: 2, all_conversions: 2 },
    },
  ],
  [CAMPAIGN_LIST_QUERY]: [
    { campaign: { id: 11, name: "etsy-listing-kit-test1", status: enums.CampaignStatus.PAUSED } },
    { campaign: { id: 13, name: "landing-zone-burst1", status: enums.CampaignStatus.ENABLED, serving_status: enums.CampaignServingStatus.SERVING, start_date_time: "2026-12-05 00:00:00" } },
    { campaign: { id: 14, name: "etsy-listing-kit-burst3-wall-art", status: enums.CampaignStatus.ENABLED, serving_status: enums.CampaignServingStatus.ENDED, start_date_time: "2026-12-04 00:00:00" } },
    { campaign: { id: 15, name: "etsy-listing-kit-burst2", status: enums.CampaignStatus.PAUSED, serving_status: enums.CampaignServingStatus.ENDED } },
  ],
  [ACTIONS_QUERY]: [
    {
      conversion_action: {
        id: 21,
        name: "Etsy Listing Kit purchase",
        type: enums.ConversionActionType.WEBPAGE,
        status: enums.ConversionActionStatus.ENABLED,
        primary_for_goal: true,
        tag_snippets: [{ event_snippet: "" }, { event_snippet: SNIPPET }],
      },
    },
    {
      conversion_action: {
        id: 22,
        name: "Calls from Smart Campaign Ads",
        type: enums.ConversionActionType.SMART_CAMPAIGN_AD_CLICKS_TO_CALL,
        status: enums.ConversionActionStatus.HIDDEN,
      },
    },
  ],
  [ACTION_COUNTS_QUERY]: [
    { segments: { conversion_action: "customers/6711606591/conversionActions/21" }, metrics: { all_conversions: 1 } },
    { segments: { conversion_action: "customers/6711606591/conversionActions/21" }, metrics: { all_conversions: 2 } },
  ],
};

function client(overrides: Record<string, unknown> = {}): AdsQueryClient & { queries: string[] } {
  const responses = { ...FIXTURE, ...overrides };
  const queries: string[] = [];
  return {
    queries,
    async query(gaql: string) {
      queries.push(gaql);
      const r = responses[gaql];
      if (r instanceof Error) throw r;
      return r;
    },
  };
}

describe("readAds", () => {
  it("reads lifetime totals: no query carries a date filter", async () => {
    const c = client();
    await readAds(c);
    expect(c.queries).toHaveLength(4);
    for (const q of c.queries) expect(q).not.toMatch(/segments\.date|BETWEEN/);
  });

  it("sums each campaign, including string metrics, and keeps campaigns that never served", async () => {
    const r = await readAds(client());
    if ("error" in r) throw new Error(r.error);
    expect(r.campaigns).toEqual([
      expect.objectContaining({ id: "11", status: "PAUSED", cap: 15, impressions: 972, clicks: 30, cost: 56.03 }),
      expect.objectContaining({ id: "12", impressions: 1830, clicks: 40, cost: 38.67, allConversions: 2, cap: null }),
      expect.objectContaining({ id: "13", name: "landing-zone-burst1", status: "ENABLED", impressions: 0, cost: 0 }),
      expect.objectContaining({ id: "14", status: "ENDED" }),
      expect.objectContaining({ id: "15", status: "PAUSED" }),
    ]);
  });

  it("reads serving_status, so an enabled campaign past its end date isn't counted as running", async () => {
    const c = client();
    await readAds(c);
    for (const q of c.queries.filter((x) => /FROM campaign/.test(x))) expect(q).toMatch(/campaign\.serving_status/);
  });

  it("reads each action's send_to, status and lifetime count", async () => {
    const r = await readAds(client());
    if ("error" in r) throw new Error(r.error);
    expect(r.actions).toEqual([
      { id: "21", name: "Etsy Listing Kit purchase", status: "Enabled", type: "WEBPAGE", primary: true, sendTo: "AW-10904266222/abcDEF", allTime: 3 },
      expect.objectContaining({ id: "22", status: "Hidden", primary: false, sendTo: null, allTime: 0 }),
    ]);
  });

  it("returns an error naming the query when Ads rejects one", async () => {
    const r = await readAds(client({ [ACTION_COUNTS_QUERY]: new Error("PERMISSION_DENIED") }));
    expect(r).toEqual({ error: "conversion counts: PERMISSION_DENIED" });
  });

  it("reports a rejection that isn't an Error by its errors list", async () => {
    const c: AdsQueryClient = {
      async query() {
        throw { errors: [{ message: "bad query" }] };
      },
    };
    const r = await readAds(c);
    expect("error" in r && r.error).toMatch(/^campaign metrics: .*bad query/);
  });

  it("fails rather than counting a misshapen row as zero", async () => {
    const r = await readAds(client({ [CAMPAIGN_METRICS_QUERY]: [{ metrics: { clicks: 1 } }] }));
    expect(r).toEqual({ error: "campaign row 0 campaign isn't an object" });
    const bad = await readAds(client({ [CAMPAIGN_METRICS_QUERY]: [{ campaign: { id: 1, name: "x", status: 2 }, metrics: { clicks: "lots" } }] }));
    expect(bad).toEqual({ error: "campaign row 0 clicks isn't a number" });
  });

  it("fails when a query returns something other than a list", async () => {
    const r = await readAds(client({ [CAMPAIGN_LIST_QUERY]: { rows: [] } }));
    expect(r).toEqual({ error: "campaign list: the response isn't a list" });
  });
});

describe("sendToFrom", () => {
  it("takes the first snippet with a send_to, and is null without one", () => {
    expect(sendToFrom([{ event_snippet: SNIPPET }])).toBe("AW-10904266222/abcDEF");
    expect(sendToFrom([{ event_snippet: "<script></script>" }])).toBeNull();
    expect(sendToFrom(undefined)).toBeNull();
  });
});
