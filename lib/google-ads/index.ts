/**
 * Shared Google Ads module (openspec/specs/google-ads-client), with the
 * hub campaign service on top (openspec/changes/archive/2026-12-02-google-ads-campaign-service).
 *
 * Callers import verbs from here and never touch the underlying
 * google-ads-api library — the wrapper is the public surface, so the pinned
 * third-party dependency stays replaceable. Credentials are env-only via
 * `op run`; setup: docs/GOOGLE_ADS_SETUP.md; conventions: docs/ADS.md.
 */
export { getGoogleAdsCustomer, resolveCustomerId } from "./client";
export {
  createCampaign,
  listCampaigns,
  listCampaignDetails,
  getCampaign,
  pauseCampaign,
  enableCampaign,
  setBudget,
  setCampaignDates,
  setCampaignGoal,
  getCampaignGoal,
  getAccountTimeZone,
  getEnabledKeywordAutoApply,
  KEYWORD_AUTO_APPLY_TYPES,
  type CreateCampaignInput,
  type CreatedCampaign,
  type CampaignSummary,
  type CampaignDetail,
  type KeywordMatchType,
} from "./campaigns";
export { getPerformance, type PerformanceRow, type PerformanceQuery } from "./reporting";
export {
  LEGACY_CAMPAIGNS,
  adsRefusal,
  successEventFor,
  attributeCampaign,
  campaignName,
  experimentAds,
  type Attribution,
  type ExperimentAds,
} from "./registry";
export { checkPlan, loadPlan, planPath, planSchema, utmSuffix, MIN_DAYS, MAX_DAYS, type AdPlan } from "./plan";
export {
  createFromPlan,
  startRun,
  buildReadout,
  formatReadout,
  saveReadout,
  type AdsOps,
  type Outcome,
  type ReadoutRow,
} from "./service";
