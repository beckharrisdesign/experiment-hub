/**
 * The collector's Google Ads read (instrument-from-day-one 3.15): campaigns,
 * conversion actions and their counts, all over the account's lifetime.
 *
 * The client is passed in, so tests drive it with fixtures. Every response row
 * is checked against the shape this file expects, and a row that doesn't fit
 * fails the read with the query named, rather than reaching the page as zeros.
 */
import { enums } from "google-ads-api";
import type { AdsAction, AdsCampaign, AdsRead } from "./model";

/** What the read needs from a Google Ads customer. */
export interface AdsQueryClient {
  query(gaql: string): Promise<unknown>;
}

export const CAMPAIGN_METRICS_QUERY = `
  SELECT campaign.id, campaign.name, campaign.status, campaign.serving_status, campaign.start_date_time,
         campaign_budget.total_amount_micros,
         metrics.impressions, metrics.clicks, metrics.cost_micros, metrics.conversions, metrics.all_conversions
  FROM campaign`;
export const CAMPAIGN_LIST_QUERY = `SELECT campaign.id, campaign.name, campaign.status, campaign.serving_status, campaign.start_date_time FROM campaign`;
export const ACTION_COUNTS_QUERY = `SELECT segments.conversion_action, metrics.all_conversions FROM customer`;
export const ACTIONS_QUERY = `
  SELECT conversion_action.id, conversion_action.name, conversion_action.type, conversion_action.status,
         conversion_action.primary_for_goal, conversion_action.tag_snippets
  FROM conversion_action`;

type Obj = Record<string, unknown>;

class ShapeError extends Error {}

function obj(v: unknown, where: string): Obj {
  if (typeof v !== "object" || v === null || Array.isArray(v)) throw new ShapeError(`${where} isn't an object`);
  return v as Obj;
}

function optObj(v: unknown, where: string): Obj | undefined {
  return v === undefined || v === null ? undefined : obj(v, where);
}

function id(v: unknown, where: string): string {
  if (typeof v === "string" || typeof v === "number" || typeof v === "bigint") return String(v);
  throw new ShapeError(`${where} has no id`);
}

function str(v: unknown, where: string): string {
  if (typeof v === "string") return v;
  throw new ShapeError(`${where} isn't text`);
}

function optStr(v: unknown): string | undefined {
  return typeof v === "string" ? v : undefined;
}

/** A metric: absent means zero; anything that isn't a number fails. */
function num(v: unknown, where: string): number {
  if (v === undefined || v === null) return 0;
  const n = typeof v === "string" ? Number(v) : typeof v === "number" || typeof v === "bigint" ? Number(v) : NaN;
  if (Number.isNaN(n)) throw new ShapeError(`${where} isn't a number`);
  return n;
}

/** An enum value comes back as a number or its name. */
function enumName(e: Record<string | number, unknown>, v: unknown, where: string): string {
  if (typeof v === "number") return String(e[v] ?? v);
  if (typeof v === "string") return v;
  throw new ShapeError(`${where} has no status or type`);
}

function rowsOf(result: unknown): unknown[] {
  if (!Array.isArray(result)) throw new ShapeError("the response isn't a list");
  return result;
}

/**
 * Ads leaves a campaign ENABLED after its end date; only serving_status says
 * the run is over. An enabled campaign that has ended reads as ENDED, so
 * "Enabled" downstream means it can still spend.
 */
function campaignStatus(c: Obj, where: string): string {
  const status = enumName(enums.CampaignStatus, c.status, where);
  if (status !== "ENABLED" || c.serving_status === undefined || c.serving_status === null) return status;
  return enumName(enums.CampaignServingStatus, c.serving_status, `${where} serving`) === "ENDED" ? "ENDED" : status;
}

function emptyCampaign(c: Obj, where: string): AdsCampaign {
  return {
    id: id(c.id, where),
    name: str(c.name, `${where} name`),
    status: campaignStatus(c, where),
    start: optStr(c.start_date_time),
    impressions: 0,
    clicks: 0,
    cost: 0,
    conversions: 0,
    allConversions: 0,
  };
}

/** Lifetime totals per campaign, including campaigns that never served. */
export function parseCampaigns(metricRows: unknown[], listRows: unknown[]): AdsCampaign[] {
  const byId = new Map<string, AdsCampaign>();
  metricRows.forEach((raw, i) => {
    const where = `campaign row ${i}`;
    const r = obj(raw, where);
    const c = obj(r.campaign, `${where} campaign`);
    const m = optObj(r.metrics, `${where} metrics`) ?? {};
    const budget = optObj(r.campaign_budget, `${where} budget`);
    const cur = byId.get(id(c.id, where)) ?? {
      ...emptyCampaign(c, where),
      cap: num(budget?.total_amount_micros, `${where} budget`) / 1e6 || null,
    };
    cur.impressions += num(m.impressions, `${where} impressions`);
    cur.clicks += num(m.clicks, `${where} clicks`);
    cur.cost += num(m.cost_micros, `${where} cost`) / 1e6;
    cur.conversions += num(m.conversions, `${where} conversions`);
    cur.allConversions += num(m.all_conversions, `${where} all conversions`);
    byId.set(cur.id, cur);
  });
  listRows.forEach((raw, i) => {
    const where = `campaign list row ${i}`;
    const c = obj(obj(raw, where).campaign, `${where} campaign`);
    const cid = id(c.id, where);
    if (!byId.has(cid)) byId.set(cid, emptyCampaign(c, where));
  });
  return [...byId.values()];
}

/** The `send_to` in an action's event snippet, e.g. `AW-123/abc`. */
export function sendToFrom(snippets: unknown): string | null {
  if (!Array.isArray(snippets)) return null;
  for (const s of snippets) {
    const snippet = typeof s === "object" && s !== null ? (s as Obj).event_snippet : undefined;
    const m = typeof snippet === "string" ? /send_to': '([^']+)'/.exec(snippet) : null;
    if (m) return m[1];
  }
  return null;
}

/** Each conversion action with its lifetime count. */
export function parseActions(actionRows: unknown[], countRows: unknown[]): AdsAction[] {
  const counts = new Map<string, number>();
  countRows.forEach((raw, i) => {
    const where = `conversion count row ${i}`;
    const r = obj(raw, where);
    const resource = str(obj(r.segments, `${where} segments`).conversion_action, `${where} conversion action`);
    const aid = resource.split("/").pop() ?? resource;
    const m = optObj(r.metrics, `${where} metrics`) ?? {};
    counts.set(aid, (counts.get(aid) ?? 0) + num(m.all_conversions, `${where} all conversions`));
  });
  return actionRows.map((raw, i) => {
    const where = `conversion action row ${i}`;
    const a = obj(obj(raw, where).conversion_action, `${where} conversion action`);
    const aid = id(a.id, where);
    const status = enumName(enums.ConversionActionStatus, a.status, `${where} status`);
    return {
      id: aid,
      name: str(a.name, `${where} name`),
      status: status.charAt(0) + status.slice(1).toLowerCase(),
      type: enumName(enums.ConversionActionType, a.type, `${where} type`),
      primary: a.primary_for_goal === true,
      sendTo: sendToFrom(a.tag_snippets),
      allTime: counts.get(aid) ?? 0,
    };
  });
}

function messageOf(err: unknown): string {
  if (err instanceof Error) return err.message;
  return JSON.stringify((err as { errors?: unknown })?.errors ?? err).slice(0, 400);
}

/** Read the account. Any failed query or unexpected row becomes `{ error }`, naming which. */
export async function readAds(client: AdsQueryClient): Promise<AdsRead> {
  const run = async (name: string, gaql: string): Promise<unknown[]> => {
    try {
      return rowsOf(await client.query(gaql));
    } catch (err) {
      throw new Error(`${name}: ${messageOf(err)}`);
    }
  };
  try {
    const campaigns = parseCampaigns(
      await run("campaign metrics", CAMPAIGN_METRICS_QUERY),
      await run("campaign list", CAMPAIGN_LIST_QUERY),
    );
    const actions = parseActions(
      await run("conversion actions", ACTIONS_QUERY),
      await run("conversion counts", ACTION_COUNTS_QUERY),
    );
    return { campaigns, actions };
  } catch (err) {
    return { error: messageOf(err) };
  }
}
