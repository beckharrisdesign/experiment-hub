/**
 * Campaign verbs for the shared Google Ads module
 * (openspec/changes/google-ads-automation): create the full Search chain in
 * one atomic mutate, plus list / pause / enable / setBudget.
 *
 * Money-safety contract: createCampaign always creates the campaign PAUSED;
 * enabling spend is a separate, deliberate enableCampaign call. Budgets are
 * dollars at this surface and micros only inside.
 */
import {
  enums,
  toMicros,
  fromMicros,
  ResourceNames,
  type MutateOperation,
} from "google-ads-api";
import { getGoogleAdsCustomer, resolveCustomerId } from "./client";

export type KeywordMatchType = "EXACT" | "PHRASE" | "BROAD";

export interface CreateCampaignInput {
  name: string;
  /** Exactly one of dailyBudgetUsd / totalBudgetUsd. */
  dailyBudgetUsd?: number;
  /**
   * A total campaign budget (CUSTOM_PERIOD): Google's hard cap for the run,
   * at most 90 days. Requires startDate and endDate.
   */
  totalBudgetUsd?: number;
  /** YYYY-MM-DD in the account's time zone; the run starts at 00:00:00. */
  startDate?: string;
  /** YYYY-MM-DD in the account's time zone; the run ends at 23:59:59. */
  endDate?: string;
  finalUrl: string;
  /** Appended to every ad's landing URL, e.g. the UTM convention. */
  finalUrlSuffix?: string;
  /** Google geo target constant IDs; targeting is Presence-only when set. */
  locationIds?: number[];
  /** Google language constant ID, e.g. 1000 for English. */
  languageId?: number;
  /** Set false to record AI Max as off explicitly. */
  aiMax?: boolean;
  /** RSA slots — Google requires 3–15 headlines (≤30 chars) and 2–4 descriptions (≤90 chars). */
  headlines: string[];
  descriptions: string[];
  keywords: Array<{ text: string; matchType?: KeywordMatchType }>;
  negativeKeywords?: string[];
  /**
   * Optional Maximize-clicks CPC ceiling. Leave unset by default: the ELK
   * campaign's first week (docs/AD_CAMPAIGN_GOOGLE.md) showed a ceiling below
   * the auction price silently stops delivery — a rail, never a throttle.
   */
  maxCpcUsd?: number;
}

export interface CreatedCampaign {
  campaignId: string;
  campaignResourceName: string;
  budgetResourceName: string;
  adGroupResourceName: string;
  status: "PAUSED";
}

export interface CampaignSummary {
  id: string;
  name: string;
  status: string;
  dailyBudgetUsd: number;
  budgetResourceName: string;
}

/** Temp ids let one atomic mutate wire budget → campaign → ad group → ads → keywords. */
const TEMP = { budget: -1, campaign: -2, adGroup: -3 };

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

export async function createCampaign(
  input: CreateCampaignInput,
  options: { validateOnly?: boolean } = {},
): Promise<CreatedCampaign> {
  if (input.headlines.length < 3 || input.descriptions.length < 2) {
    throw new Error(
      "Responsive Search Ads need at least 3 headlines and 2 descriptions.",
    );
  }
  if (input.keywords.length === 0) {
    throw new Error("A Search campaign needs at least one keyword.");
  }
  const hasDaily = input.dailyBudgetUsd !== undefined;
  const hasTotal = input.totalBudgetUsd !== undefined;
  if (hasDaily === hasTotal) {
    throw new Error("Set exactly one of dailyBudgetUsd or totalBudgetUsd.");
  }
  if (hasTotal && (!input.startDate || !input.endDate)) {
    throw new Error("A total budget needs startDate and endDate.");
  }
  for (const date of [input.startDate, input.endDate]) {
    if (date !== undefined && !DATE_ONLY.test(date)) {
      throw new Error("startDate and endDate must be YYYY-MM-DD.");
    }
  }
  const customer = getGoogleAdsCustomer();
  const cid = resolveCustomerId();
  const budgetName = ResourceNames.campaignBudget(cid, TEMP.budget);
  const campaignName = ResourceNames.campaign(cid, TEMP.campaign);
  const adGroupName = ResourceNames.adGroup(cid, TEMP.adGroup);

  const operations: MutateOperation<Record<string, unknown>>[] = [
    {
      entity: "campaign_budget",
      operation: "create",
      resource: {
        resource_name: budgetName,
        name: `${input.name} budget`,
        ...(hasTotal
          ? {
              period: enums.BudgetPeriod.CUSTOM_PERIOD,
              total_amount_micros: toMicros(input.totalBudgetUsd!),
            }
          : { amount_micros: toMicros(input.dailyBudgetUsd!) }),
        explicitly_shared: false,
      },
    },
    {
      entity: "campaign",
      operation: "create",
      resource: {
        resource_name: campaignName,
        name: input.name,
        // Born PAUSED, always — spend starts only via enableCampaign().
        status: enums.CampaignStatus.PAUSED,
        advertising_channel_type: enums.AdvertisingChannelType.SEARCH,
        campaign_budget: budgetName,
        // Maximize clicks; optional ceiling per input (see docstring caveat).
        target_spend: input.maxCpcUsd
          ? { cpc_bid_ceiling_micros: toMicros(input.maxCpcUsd) }
          : {},
        // Search only — no search partners, no display (docs/AD_CAMPAIGN_GOOGLE.md).
        network_settings: {
          target_google_search: true,
          target_search_network: false,
          target_content_network: false,
          target_partner_search_network: false,
        },
        contains_eu_political_advertising:
          enums.EuPoliticalAdvertisingStatus
            .DOES_NOT_CONTAIN_EU_POLITICAL_ADVERTISING,
        ...(input.startDate ? { start_date_time: `${input.startDate} 00:00:00` } : {}),
        ...(input.endDate ? { end_date_time: `${input.endDate} 23:59:59` } : {}),
        ...(input.finalUrlSuffix ? { final_url_suffix: input.finalUrlSuffix } : {}),
        // Presence: people in, or regularly in, the targeted locations — not
        // anyone "interested" in them (docs/AD_CAMPAIGN_GOOGLE.md, 2026-11-30).
        ...(input.locationIds?.length
          ? {
              geo_target_type_setting: {
                positive_geo_target_type: enums.PositiveGeoTargetType.PRESENCE,
              },
            }
          : {}),
        ...(input.aiMax === false ? { ai_max_setting: { enable_ai_max: false } } : {}),
      },
    },
    ...(input.locationIds ?? []).map(
      (id): MutateOperation<Record<string, unknown>> => ({
        entity: "campaign_criterion",
        operation: "create",
        resource: {
          campaign: campaignName,
          location: { geo_target_constant: ResourceNames.geoTargetConstant(id) },
        },
      }),
    ),
    ...(input.languageId !== undefined
      ? [
          {
            entity: "campaign_criterion",
            operation: "create",
            resource: {
              campaign: campaignName,
              language: { language_constant: ResourceNames.languageConstant(input.languageId) },
            },
          } as MutateOperation<Record<string, unknown>>,
        ]
      : []),
    {
      entity: "ad_group",
      operation: "create",
      resource: {
        resource_name: adGroupName,
        name: `${input.name} ad group`,
        campaign: campaignName,
        type: enums.AdGroupType.SEARCH_STANDARD,
        status: enums.AdGroupStatus.ENABLED,
      },
    },
    {
      entity: "ad_group_ad",
      operation: "create",
      resource: {
        ad_group: adGroupName,
        status: enums.AdGroupAdStatus.ENABLED,
        ad: {
          final_urls: [input.finalUrl],
          responsive_search_ad: {
            headlines: input.headlines.map((text) => ({ text })),
            descriptions: input.descriptions.map((text) => ({ text })),
          },
        },
      },
    },
    ...input.keywords.map(
      (kw): MutateOperation<Record<string, unknown>> => ({
        entity: "ad_group_criterion",
        operation: "create",
        resource: {
          ad_group: adGroupName,
          status: enums.AdGroupCriterionStatus.ENABLED,
          keyword: {
            text: kw.text,
            match_type: enums.KeywordMatchType[kw.matchType ?? "PHRASE"],
          },
        },
      }),
    ),
    ...(input.negativeKeywords ?? []).map(
      (text): MutateOperation<Record<string, unknown>> => ({
        entity: "campaign_criterion",
        operation: "create",
        resource: {
          campaign: campaignName,
          negative: true,
          keyword: { text, match_type: enums.KeywordMatchType.BROAD },
        },
      }),
    ),
  ];

  // validateOnly: Google checks the whole request and creates nothing.
  const response = (await customer.mutateResources(
    operations,
    ...(options.validateOnly ? [{ validate_only: true }] : []),
  )) as unknown as {
    mutate_operation_responses?: Array<Record<string, { resource_name?: string }>>;
  };
  const created = (response.mutate_operation_responses ?? []).flatMap((op) =>
    Object.values(op)
      .map((result) => result?.resource_name)
      .filter((name): name is string => !!name),
  );
  const campaignResourceName =
    created.find((name) => name.includes("/campaigns/")) ?? campaignName;
  return {
    campaignId: campaignResourceName.split("/").pop() ?? "",
    campaignResourceName,
    budgetResourceName:
      created.find((name) => name.includes("/campaignBudgets/")) ?? budgetName,
    adGroupResourceName:
      created.find((name) => name.includes("/adGroups/")) ?? adGroupName,
    status: "PAUSED",
  };
}

export async function listCampaigns(): Promise<CampaignSummary[]> {
  const customer = getGoogleAdsCustomer();
  const rows = (await customer.query(`
    SELECT campaign.id, campaign.name, campaign.status,
           campaign_budget.amount_micros, campaign_budget.resource_name
    FROM campaign
    WHERE campaign.status != 'REMOVED'
    ORDER BY campaign.id
  `)) as Array<{
    campaign?: { id?: number | string; name?: string; status?: number | string };
    campaign_budget?: { amount_micros?: number | string; resource_name?: string };
  }>;
  return rows.map((row) => ({
    id: String(row.campaign?.id ?? ""),
    name: row.campaign?.name ?? "",
    status: statusLabel(row.campaign?.status),
    dailyBudgetUsd: fromMicros(Number(row.campaign_budget?.amount_micros ?? 0)),
    budgetResourceName: row.campaign_budget?.resource_name ?? "",
  }));
}

function statusLabel(status: number | string | undefined): string {
  if (typeof status === "number") return enums.CampaignStatus[status] ?? String(status);
  return status ?? "";
}

async function setCampaignStatus(
  campaignId: string,
  status: (typeof enums.CampaignStatus)["PAUSED" | "ENABLED"],
): Promise<CampaignSummary> {
  const customer = getGoogleAdsCustomer();
  const resourceName = ResourceNames.campaign(resolveCustomerId(), campaignId);
  await customer.campaigns.update([{ resource_name: resourceName, status }]);
  return getCampaign(campaignId);
}

export function pauseCampaign(campaignId: string): Promise<CampaignSummary> {
  return setCampaignStatus(campaignId, enums.CampaignStatus.PAUSED);
}

/** The deliberate money-on switch — the only way a campaign starts spending. */
export function enableCampaign(campaignId: string): Promise<CampaignSummary> {
  return setCampaignStatus(campaignId, enums.CampaignStatus.ENABLED);
}

export async function setBudget(
  campaignId: string,
  dailyBudgetUsd: number,
): Promise<CampaignSummary> {
  const before = await getCampaign(campaignId);
  if (!before.budgetResourceName) {
    throw new Error(`Campaign ${campaignId} has no budget resource to update.`);
  }
  const customer = getGoogleAdsCustomer();
  await customer.campaignBudgets.update([
    {
      resource_name: before.budgetResourceName,
      amount_micros: toMicros(dailyBudgetUsd),
    },
  ]);
  return getCampaign(campaignId);
}

export async function getCampaign(campaignId: string): Promise<CampaignSummary> {
  const campaigns = await listCampaigns();
  const match = campaigns.find((c) => c.id === String(campaignId));
  if (!match) {
    throw new Error(`Campaign ${campaignId} not found in the account.`);
  }
  return match;
}

/** Everything the campaign service needs about a campaign, removed ones included. */
export interface CampaignDetail {
  id: string;
  name: string;
  status: string;
  /** "DAILY" or "CUSTOM_PERIOD" (a total campaign budget). */
  budgetPeriod: string;
  dailyBudgetUsd: number | null;
  totalBudgetUsd: number | null;
  /** YYYY-MM-DD, or null when unset. */
  startDate: string | null;
  endDate: string | null;
}

/**
 * Every campaign in the account, including removed ones, with budget type
 * and dates. listCampaigns stays as it was for its existing callers.
 */
export async function listCampaignDetails(): Promise<CampaignDetail[]> {
  const customer = getGoogleAdsCustomer();
  const rows = (await customer.query(`
    SELECT campaign.id, campaign.name, campaign.status,
           campaign.start_date_time, campaign.end_date_time,
           campaign_budget.period, campaign_budget.amount_micros,
           campaign_budget.total_amount_micros
    FROM campaign
    ORDER BY campaign.id
  `)) as Array<{
    campaign?: {
      id?: number | string;
      name?: string;
      status?: number | string;
      start_date_time?: string;
      end_date_time?: string;
    };
    campaign_budget?: {
      period?: number | string;
      amount_micros?: number | string;
      total_amount_micros?: number | string;
    };
  }>;
  return rows.map((row) => {
    const period = enumLabel(enums.BudgetPeriod, row.campaign_budget?.period);
    const amount = Number(row.campaign_budget?.amount_micros ?? 0);
    const total = Number(row.campaign_budget?.total_amount_micros ?? 0);
    return {
      id: String(row.campaign?.id ?? ""),
      name: row.campaign?.name ?? "",
      status: statusLabel(row.campaign?.status),
      budgetPeriod: period,
      dailyBudgetUsd: period === "CUSTOM_PERIOD" || !amount ? null : fromMicros(amount),
      totalBudgetUsd: total ? fromMicros(total) : null,
      startDate: dateOnly(row.campaign?.start_date_time),
      endDate: dateOnly(row.campaign?.end_date_time),
    };
  });
}

/** Move a campaign's run dates (YYYY-MM-DD, account time zone). */
export async function setCampaignDates(
  campaignId: string,
  startDate: string,
  endDate: string,
): Promise<void> {
  if (!DATE_ONLY.test(startDate) || !DATE_ONLY.test(endDate)) {
    throw new Error("startDate and endDate must be YYYY-MM-DD.");
  }
  const customer = getGoogleAdsCustomer();
  await customer.campaigns.update([
    {
      resource_name: ResourceNames.campaign(resolveCustomerId(), campaignId),
      start_date_time: `${startDate} 00:00:00`,
      end_date_time: `${endDate} 23:59:59`,
    },
  ]);
}

/**
 * Point a campaign's goal at one conversion action. Google only allows the
 * campaign's goal config as an update, so this runs after the campaign
 * exists.
 *
 * Google allows one custom goal per list of conversion actions (seen live
 * 2026-11-30: DUPLICATE_CONVERSION_ACTION_LIST), so a goal counting exactly
 * this action is reused whatever it's called, and renamed to `goalName` if
 * needed. That also makes re-running after a failure safe.
 */
export async function setCampaignGoal(
  campaignId: string,
  conversionActionId: string,
  goalName: string,
): Promise<{ customGoalResourceName: string }> {
  const customer = getGoogleAdsCustomer();
  const cid = resolveCustomerId();
  const action = ResourceNames.conversionAction(cid, conversionActionId);
  const existing = (await customer.query(`
    SELECT custom_conversion_goal.resource_name, custom_conversion_goal.name,
           custom_conversion_goal.conversion_actions, custom_conversion_goal.status
    FROM custom_conversion_goal
  `)) as Array<{
    custom_conversion_goal?: {
      resource_name?: string;
      name?: string;
      conversion_actions?: string[];
      status?: number | string;
    };
  }>;
  const match = existing
    .map((row) => row.custom_conversion_goal)
    .find(
      (g) =>
        g?.resource_name &&
        enumLabel(enums.CustomConversionGoalStatus, g.status) !== "REMOVED" &&
        g.conversion_actions?.length === 1 &&
        g.conversion_actions[0] === action,
    );
  let goal = match?.resource_name;
  if (goal && match?.name !== goalName) {
    await customer.customConversionGoals.update([{ resource_name: goal, name: goalName }]);
  }
  if (!goal) {
    const created = (await customer.customConversionGoals.create([
      {
        name: goalName,
        conversion_actions: [ResourceNames.conversionAction(cid, conversionActionId)],
        status: enums.CustomConversionGoalStatus.ENABLED,
      },
    ])) as unknown as { results?: Array<{ resource_name?: string }> };
    goal = created.results?.[0]?.resource_name;
    if (!goal) throw new Error(`Google Ads didn't return the new goal "${goalName}".`);
  }
  await customer.conversionGoalCampaignConfigs.update([
    {
      resource_name: ResourceNames.conversionGoalCampaignConfig(cid, campaignId),
      custom_conversion_goal: goal,
    },
  ]);
  // A custom goal is added alongside the account's standard goals, not in
  // place of them (seen live 2026-11-30: Purchases, Begin checkout, Sign-ups,
  // Contacts and Page views stayed on the campaign). Mark each standard goal
  // not biddable so only the custom goal counts.
  const standard = await biddableStandardGoals(campaignId);
  if (standard.length) {
    await customer.campaignConversionGoals.update(
      standard.map((resource_name) => ({ resource_name, biddable: false })),
    );
  }
  return { customGoalResourceName: goal };
}

/** The campaign's standard (account-category) goals that still count. */
async function biddableStandardGoals(campaignId: string): Promise<string[]> {
  const customer = getGoogleAdsCustomer();
  const rows = (await customer.query(`
    SELECT campaign_conversion_goal.resource_name, campaign_conversion_goal.biddable
    FROM campaign_conversion_goal
    WHERE campaign.id = ${Number(campaignId)}
  `)) as Array<{ campaign_conversion_goal?: { resource_name?: string; biddable?: boolean } }>;
  return rows
    .filter((row) => row.campaign_conversion_goal?.biddable)
    .map((row) => row.campaign_conversion_goal!.resource_name!)
    .filter(Boolean);
}

export interface CampaignGoalState {
  campaignLevel: boolean;
  customGoalResourceName: string | null;
  /** Standard account goals still counting on the campaign; 0 when only the custom goal counts. */
  standardGoalsCounting: number;
}

/** Whether a campaign counts only its own goal, rather than the account's. */
export async function getCampaignGoal(campaignId: string): Promise<CampaignGoalState> {
  const customer = getGoogleAdsCustomer();
  const rows = (await customer.query(`
    SELECT conversion_goal_campaign_config.goal_config_level,
           conversion_goal_campaign_config.custom_conversion_goal
    FROM conversion_goal_campaign_config
    WHERE campaign.id = ${Number(campaignId)}
  `)) as Array<{
    conversion_goal_campaign_config?: {
      goal_config_level?: number | string;
      custom_conversion_goal?: string;
    };
  }>;
  const config = rows[0]?.conversion_goal_campaign_config;
  return {
    campaignLevel: enumLabel(enums.GoalConfigLevel, config?.goal_config_level) === "CAMPAIGN",
    customGoalResourceName: config?.custom_conversion_goal || null,
    standardGoalsCounting: (await biddableStandardGoals(campaignId)).length,
  };
}

/** True when the campaign counts only its custom goal. */
export function onlyOwnGoalCounts(state: CampaignGoalState): boolean {
  return state.campaignLevel && !!state.customGoalResourceName && state.standardGoalsCounting === 0;
}

/** The account's time zone, so "today" means the same day Google Ads means. */
export async function getAccountTimeZone(): Promise<string> {
  const customer = getGoogleAdsCustomer();
  const rows = (await customer.query(
    "SELECT customer.time_zone FROM customer LIMIT 1",
  )) as Array<{ customer?: { time_zone?: string } }>;
  const tz = rows[0]?.customer?.time_zone;
  if (!tz) throw new Error("Google Ads didn't return the account's time zone.");
  return tz;
}

/** Auto-apply recommendation types that add keywords or loosen match types. */
export const KEYWORD_AUTO_APPLY_TYPES = [
  "KEYWORD",
  "USE_BROAD_MATCH_KEYWORD",
  "KEYWORD_MATCH_TYPE",
] as const;

/**
 * Which keyword-related auto-apply types the account has turned on. Read
 * only: the service never changes account-level settings.
 */
export async function getEnabledKeywordAutoApply(): Promise<string[]> {
  const customer = getGoogleAdsCustomer();
  const rows = (await customer.query(`
    SELECT recommendation_subscription.type, recommendation_subscription.status
    FROM recommendation_subscription
  `)) as Array<{
    recommendation_subscription?: { type?: number | string; status?: number | string };
  }>;
  return rows
    .map((row) => ({
      type: enumLabel(enums.RecommendationType, row.recommendation_subscription?.type),
      status: enumLabel(
        enums.RecommendationSubscriptionStatus,
        row.recommendation_subscription?.status,
      ),
    }))
    .filter(
      (sub) =>
        sub.status === "ENABLED" &&
        (KEYWORD_AUTO_APPLY_TYPES as readonly string[]).includes(sub.type),
    )
    .map((sub) => sub.type);
}

function enumLabel(
  table: Record<string | number, string | number>,
  value: number | string | undefined,
): string {
  if (typeof value === "number") return String(table[value] ?? value);
  return value ?? "";
}

function dateOnly(dateTime: string | undefined): string | null {
  return dateTime ? dateTime.slice(0, 10) : null;
}
