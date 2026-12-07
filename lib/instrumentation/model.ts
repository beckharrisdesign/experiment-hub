/**
 * The instrumentation collector's logic (instrument-from-day-one, task 3.15,
 * design D5 and D10). Pure: GA rows, Ads rows, the Notion registry and the
 * experiments' typed event lists in; the four data files' rows out.
 * `lib/instrumentation/ga.ts` and `scripts/instrumentation/collect.ts` do the
 * reading and writing.
 *
 * Nothing here names an experiment's events, actions or campaigns: those come
 * from the registry (Notion) and from each experiment's `EVENTS` export, so
 * the page can't drift from what is wired.
 */
import { attributeCampaign } from "../google-ads/registry";
import { ga4Url } from "../property-links";
import type { ExperimentFacts, Registry } from "../registry/model";

/** The Labs property (`G-120M120GDY`), which the hub's production deploy sends to. */
export const LABS_PROPERTY_ID = "506820302";
/** Labs (dev), for previews and localhost (`G-4P9SE74BPG`, task 2.3). */
export const LABS_DEV_PROPERTY_ID = "567482636";
/** The hub's production host. Slug-tagged events here are the hub's own pages. */
export const HUB_HOSTS: readonly string[] = ["labs.beckharrisdesign.com"];

/**
 * The day the traffic labels went live in production. Events before it carry
 * no `traffic_type` and are counted as unlabelled. PR #731 reached
 * production on 2026-12-05 (merge bbdc9594). This date only feeds the
 * page's note: the label on each event is what splits the counts, and no
 * event from before the deploy can carry one.
 */
export const LABELLING_DEPLOYED_ON: string | null = "2026-12-05";

export const WINDOW_DAYS = 60;

/**
 * Events Google Analytics collects by itself (automatic and enhanced
 * measurement). Google's list, not ours: used to tell an app's own events
 * from the tag's.
 */
export const AUTOMATIC_EVENTS: ReadonlySet<string> = new Set([
  "page_view",
  "session_start",
  "first_visit",
  "user_engagement",
  "scroll",
  "click",
  "form_start",
  "form_submit",
  "view_search_results",
  "file_download",
  "video_start",
  "video_progress",
  "video_complete",
]);

// --- inputs -----------------------------------------------------------------------

export type TrafficBucket = "visitor" | "internal" | "dev" | "unlabelled";
export const TRAFFIC_BUCKETS: readonly TrafficBucket[] = ["visitor", "internal", "dev", "unlabelled"];

/** One Data API row: a host, an event and its labels, counted over the window. */
export interface EventRow {
  host: string;
  event: string;
  /** `experiment_slug`, when the property can report it and the event carried one. */
  slug?: string;
  /** `traffic_type` as sent, when the property can report it. */
  traffic?: string;
  count: number;
  keyEvents: number;
}

/** What the collector read from one GA4 property. */
export interface PropertyRead {
  propertyId: string;
  name?: string;
  account?: string;
  /**
   * True when the report carried `experiment_slug` and `traffic_type`. False
   * when the property refused them (the dimensions aren't registered) and the
   * unfiltered report was used instead.
   */
  labelled: boolean;
  /** Why the unfiltered report was used. */
  fallbackReason?: string;
  rows: EventRow[];
  /** Key events from the Admin API, or why they couldn't be read. */
  keyEvents: { names: string[] } | { error: string };
  /** The property couldn't be read at all. */
  error?: string;
}

/** What an experiment's `lib/<slug>/analytics.ts` exports (design D9). */
export interface ExperimentCode {
  slug: string;
  events: readonly string[];
  /** `send_to` values the experiment passes to `sendAdsConversion`. */
  gatedConversions: readonly string[];
  /** The file the events come from, when it isn't `lib/<slug>/analytics.ts`. */
  source?: string;
}

/** The file an experiment's events come from, for the collector's notes. */
export function codeSource(c: ExperimentCode): string {
  return c.source ?? `lib/${c.slug}/analytics.ts`;
}

export interface AdsAction {
  id: string;
  name: string;
  /** Title case: Enabled, Removed, Hidden. */
  status: string;
  type: string;
  primary: boolean;
  /** `AW-…/label` from the action's event snippet, when it has one. */
  sendTo: string | null;
  allTime: number;
}

export interface AdsCampaign {
  id: string;
  name: string;
  status: string;
  start?: string;
  cap?: number | null;
  impressions: number;
  clicks: number;
  cost: number;
  conversions: number;
  allConversions: number;
}

/** What the Ads part read, or why it couldn't. */
export type AdsRead = { campaigns: AdsCampaign[]; actions: AdsAction[] } | { error: string };

// --- traffic ------------------------------------------------------------------------

/** A sent `traffic_type`, as a bucket. A missing or unknown label is never a visitor. */
export function trafficBucket(value: string | undefined): TrafficBucket {
  return value === "visitor" || value === "internal" || value === "dev" ? value : "unlabelled";
}

/** GA reports a missing custom dimension as "(not set)". */
export function dimensionValue(value: string | undefined): string | undefined {
  return value && value !== "(not set)" ? value : undefined;
}

export function emptyTraffic(): Record<TrafficBucket, number> {
  return { visitor: 0, internal: 0, dev: 0, unlabelled: 0 };
}

/** local, preview deploy (Vercel's hashed or git-branch URLs) or production. */
export function hostKind(host: string): "local" | "preview deploy" | "production" | "none" {
  if (!host || host === "(not set)") return "none";
  if (host === "localhost" || host.startsWith("127.") || host === "[::1]") return "local";
  if (/\.vercel\.app$/.test(host) && /-(git-[a-z0-9-]+|[a-z0-9]{9})-[a-z0-9-]+\.vercel\.app$/.test(host)) {
    return "preview deploy";
  }
  return "production";
}

// --- attribution --------------------------------------------------------------------

const live = (exp: ExperimentFacts, use: string) => exp.assets.filter((a) => a.hubUse === use && !a.retired);

/** Property IDs each experiment owns through a `GA4 property` row. */
export function ownedProperties(registry: Registry): Map<string, string[]> {
  const out = new Map<string, string[]>();
  for (const exp of Object.values(registry.experiments)) {
    const ids = live(exp, "GA4 property")
      .map((a) => a.identifier)
      .filter((id): id is string => !!id);
    if (ids.length) out.set(exp.slug, ids);
  }
  return out;
}

/**
 * Each experiment's live `GA4 mirror property` IDs (property-per-experiment
 * D1). A mirror gets a copy of what Labs gets for its experiment, so the
 * collector reads it to show where data lands, never to count: counts,
 * levels and key-event checks stay on Labs.
 */
export function mirrorProperties(registry: Registry): Map<string, string[]> {
  // A mirror ID that is also Labs or an owned property is counted as that property, not
  // skipped: dropping it would lose real events through one wrong Notion row.
  const counted = new Set([LABS_PROPERTY_ID, LABS_DEV_PROPERTY_ID, ...[...ownedProperties(registry).values()].flat()]);
  const out = new Map<string, string[]>();
  for (const exp of Object.values(registry.experiments)) {
    const ids = live(exp, "GA4 mirror property")
      .map((a) => a.identifier)
      .filter((id): id is string => !!id && !counted.has(id));
    if (ids.length) out.set(exp.slug, ids);
  }
  return out;
}

export interface SlugTally {
  traffic: Record<TrafficBucket, number>;
  /** Members of the experiment's `EVENTS` seen outside dev in the window. */
  eventsSeen: Set<string>;
  /** Events outside dev that carried the slug on a host that isn't the hub's. */
  slugEventsOffHub: number;
}

export interface Attribution {
  bySlug: Map<string, SlugTally>;
  /** Events in more than one experiment's `EVENTS`, with no slug to settle it. */
  ambiguous: Map<string, { count: number; candidates: string[] }>;
  unattributed: number;
}

/**
 * Which experiment one row belongs to (design D10):
 * 1. its `experiment_slug`, when it carried one;
 * 2. otherwise membership in exactly one experiment's `EVENTS`;
 * 3. on a property an experiment owns, a non-automatic event no `EVENTS`
 *    claims belongs to that owner.
 * An experiment with its own property counts only from it, and an owned
 * property's events count only for its owners. That keeps Seed Organizer's
 * events, which it once also sent to Labs, from being counted twice.
 */
export function attributeRow(
  propertyId: string,
  row: EventRow,
  owners: Map<string, string[]>,
  code: readonly ExperimentCode[],
): { slug: string } | { ambiguous: string[] } | null {
  const ownersHere = [...owners].filter(([, ids]) => ids.includes(propertyId)).map(([slug]) => slug);
  const allowedHere = (slug: string) => {
    const own = owners.get(slug);
    if (own) return own.includes(propertyId);
    return ownersHere.length === 0;
  };

  const tagged = dimensionValue(row.slug);
  if (tagged) return allowedHere(tagged) ? { slug: tagged } : null;

  const claims = code.filter((c) => c.events.includes(row.event)).map((c) => c.slug).filter(allowedHere);
  if (claims.length === 1) return { slug: claims[0] };
  if (claims.length > 1) return { ambiguous: claims };
  if (ownersHere.length === 1 && !AUTOMATIC_EVENTS.has(row.event)) return { slug: ownersHere[0] };
  return null;
}

export function attributeEvents(
  reads: readonly PropertyRead[],
  registry: Registry,
  code: readonly ExperimentCode[],
): Attribution {
  const owners = ownedProperties(registry);
  const mirrors = new Set([...mirrorProperties(registry).values()].flat());
  const bySlug = new Map<string, SlugTally>();
  const ambiguous = new Map<string, { count: number; candidates: string[] }>();
  let unattributed = 0;
  const tally = (slug: string) => {
    let t = bySlug.get(slug);
    if (!t) bySlug.set(slug, (t = { traffic: emptyTraffic(), eventsSeen: new Set(), slugEventsOffHub: 0 }));
    return t;
  };

  for (const read of reads) {
    // A mirror's events are a copy of Labs': counting them would count each twice.
    if (mirrors.has(read.propertyId)) continue;
    for (const row of read.rows) {
      const bucket = read.labelled ? trafficBucket(dimensionValue(row.traffic)) : "unlabelled";
      const who = attributeRow(read.propertyId, row, owners, code);
      if (!who) {
        unattributed += row.count;
        continue;
      }
      if ("ambiguous" in who) {
        const cur = ambiguous.get(row.event) ?? { count: 0, candidates: who.ambiguous };
        cur.count += row.count;
        ambiguous.set(row.event, cur);
        continue;
      }
      const t = tally(who.slug);
      t.traffic[bucket] += row.count;
      if (bucket === "dev") continue;
      if (code.find((c) => c.slug === who.slug)?.events.includes(row.event)) t.eventsSeen.add(row.event);
      if (dimensionValue(row.slug) && !HUB_HOSTS.includes(row.host)) t.slugEventsOffHub += row.count;
    }
  }
  return { bySlug, ambiguous, unattributed };
}

// --- levels (design D10) ----------------------------------------------------------------

export const LEVEL_NAMES = ["Slug", "Funnel", "Success", "Paid"] as const;

export interface LevelInput {
  slug: string;
  /** Live `Hub route` identifiers. */
  hubRoutes: string[];
  tally?: SlugTally;
  /** Undefined when the experiment exports no `EVENTS`. */
  code?: ExperimentCode;
  /** The live `Success event` row's identifier. */
  successEvent?: string;
  /** The properties the experiment's key events live on, as read. */
  properties: PropertyRead[];
  /** Live `Ads conversion action` rows. */
  adsActionIds: string[];
  ads: AdsRead;
}

export interface LevelResult {
  level: 0 | 1 | 2 | 3;
  /** What the next level needs; at level 0 with nothing wired, "no route". */
  gap: string;
  /** Notion and the code or Analytics disagree (task 1.15). */
  mismatches: string[];
  /** How the success event's key-event status was checked. */
  keyEventCheck: string;
}

/** Whether Analytics treats `event` as a key event on any of the experiment's properties, and how that was decided. */
export function keyEventStatus(
  event: string,
  properties: readonly PropertyRead[],
): { isKey: boolean; check: string; missing: string[] } {
  if (properties.length === 0) return { isKey: false, check: "no GA4 property read", missing: [] };
  let isKey = false;
  const checks: string[] = [];
  const missing: string[] = [];
  for (const p of properties) {
    if ("names" in p.keyEvents) {
      const yes = p.keyEvents.names.includes(event);
      checks.push(`Admin API key events on ${p.propertyId}`);
      if (yes) isKey = true;
      else missing.push(`Analytics doesn't list "${event}" as a key event on property ${p.propertyId}`);
    } else {
      const recorded = p.rows.some((r) => r.event === event && r.keyEvents > 0);
      checks.push(
        `fallback on ${p.propertyId}: "${event}" recorded key events in ${WINDOW_DAYS} days, because the Admin API answered: ${p.keyEvents.error}`,
      );
      if (recorded) isKey = true;
      else missing.push(`"${event}" recorded no key events on property ${p.propertyId} in ${WINDOW_DAYS} days (Admin API unavailable, so this is the fallback check)`);
    }
  }
  return { isKey, check: checks.join("; "), missing: isKey ? [] : missing };
}

export function computeLevel(input: LevelInput): LevelResult {
  const { slug, code, successEvent } = input;
  const mismatches: string[] = [];
  let keyEventCheck = "";

  const rung0 = input.hubRoutes.length > 0 || (input.tally?.slugEventsOffHub ?? 0) > 0;
  const seen = input.tally?.eventsSeen.size ?? 0;
  const rung1 = !!code && code.events.length > 0 && seen > 0;

  let inEvents = false;
  let isKey = false;
  if (successEvent) {
    inEvents = !!code?.events.includes(successEvent);
    if (!code) mismatches.push(`Success event "${successEvent}" is in Notion, but the code exports no EVENTS for ${slug}`);
    else if (!inEvents) mismatches.push(`Success event "${successEvent}" isn't in ${slug}'s EVENTS`);
    const status = keyEventStatus(successEvent, input.properties);
    isKey = status.isKey;
    keyEventCheck = status.check;
    mismatches.push(...status.missing);
  }
  const rung2 = !!successEvent && inEvents && isKey;

  let rung3 = false;
  let adsGap = "";
  if ("error" in input.ads) {
    adsGap = `Ads couldn't be read (${input.ads.error}), so level 3 can't be checked`;
  } else if (input.adsActionIds.length === 0) {
    adsGap = "level 3 needs an Ads conversion action row in Notion";
  } else {
    const ads = input.ads;
    const problems: string[] = [];
    for (const id of input.adsActionIds) {
      const action = ads.actions.find((a) => a.id === id);
      if (!action) problems.push(`action ${id} isn't in the Ads account`);
      else if (titleCase(action.status) !== "Enabled") problems.push(`"${action.name}" is ${action.status.toLowerCase()} in Ads`);
      else if (!action.sendTo) problems.push(`"${action.name}" has no event snippet to send through the gate`);
      else if (!code?.gatedConversions.includes(action.sendTo)) {
        problems.push(`"${action.name}" (${action.sendTo}) isn't sent through sendAdsConversion`);
      } else rung3 = true;
    }
    if (!rung3) adsGap = `level 3 needs an enabled Ads conversion action sent through the gate: ${problems.join("; ")}`;
  }

  if (!rung0) {
    return { level: 0, gap: "no route: add a Hub route row, or send experiment_slug from its own app", mismatches, keyEventCheck };
  }
  if (!rung1) {
    const gap = !code
      ? "level 1 needs lib/<slug>/analytics.ts exporting EVENTS"
      : code.events.length === 0
        ? "level 1 needs at least one event in EVENTS"
        : `level 1 needs one of its ${code.events.length} EVENTS seen in ${WINDOW_DAYS} days (none seen)`;
    return { level: 0, gap, mismatches, keyEventCheck };
  }
  if (!rung2) {
    const gap = !successEvent
      ? "level 2 needs a Success event row in Notion naming an event in EVENTS"
      : mismatches.length
        ? `level 2 needs: ${mismatches.join("; ")}`
        : `level 2 needs "${successEvent}" confirmed as a key event, which couldn't be checked: ${keyEventCheck || "no GA4 property read"}`;
    return { level: 1, gap, mismatches, keyEventCheck };
  }
  if (!rung3) return { level: 2, gap: adsGap, mismatches, keyEventCheck };
  return { level: 3, gap: "top level", mismatches, keyEventCheck };
}

// --- the four files ---------------------------------------------------------------------

export interface MetaItem {
  label: string;
  value: string;
}

export interface DataFile<R> {
  rows: R[];
  meta: MetaItem[];
}

export interface CampaignRow {
  campaign: string;
  experiment: string;
  status: string;
  started: string;
  cost_usd: number;
  cap_usd: number | null;
  impressions: number;
  clicks: number;
  conversions: number;
  all_conversions: number;
}

/** A campaign's experiment: its `Ads campaign` row, else the naming convention. */
export function campaignExperiment(c: AdsCampaign, registry: Registry): string {
  for (const exp of Object.values(registry.experiments)) {
    if (exp.assets.some((a) => a.hubUse === "Ads campaign" && a.identifier === c.id)) return exp.slug;
  }
  const by = attributeCampaign(c.name, registry);
  return by.kind === "experiment" ? by.slug : by.kind;
}

export function campaignRows(campaigns: readonly AdsCampaign[], registry: Registry): CampaignRow[] {
  return campaigns
    .map((c) => ({
      campaign: c.name,
      experiment: campaignExperiment(c, registry),
      status: titleCase(c.status),
      started: (c.start ?? "").slice(0, 10),
      cost_usd: round(c.cost, 2),
      cap_usd: c.cap ?? null,
      impressions: c.impressions,
      clicks: c.clicks,
      conversions: c.conversions,
      all_conversions: c.allConversions,
    }))
    .sort((a, b) => b.started.localeCompare(a.started) || a.campaign.localeCompare(b.campaign));
}

export interface ActionRow {
  action: string;
  id: string;
  experiment: string;
  status: string;
  source: string;
  primary: string;
  send_to: string;
  gated: string;
  all_time: number;
}

/** Which experiment's `Ads conversion action` row names this action. */
export function actionExperiment(id: string, registry: Registry): string {
  for (const exp of Object.values(registry.experiments)) {
    const row = exp.assets.find((a) => a.hubUse === "Ads conversion action" && a.identifier === id);
    if (row) return row.retired ? `${exp.slug} (row retired)` : exp.slug;
  }
  return "none";
}

export function actionRows(
  actions: readonly AdsAction[],
  registry: Registry,
  code: readonly ExperimentCode[],
): ActionRow[] {
  return actions
    .map((a) => ({
      action: a.name,
      id: a.id,
      experiment: actionExperiment(a.id, registry),
      status: titleCase(a.status),
      source: a.type.replace(/_/g, " ").toLowerCase(),
      primary: a.primary ? "yes" : "no",
      send_to: a.sendTo ?? "",
      gated: !a.sendTo ? "n/a" : code.some((c) => c.gatedConversions.includes(a.sendTo!)) ? "yes" : "no",
      all_time: a.allTime,
    }))
    .sort(
      (a, b) =>
        Number(a.status !== "Enabled") - Number(b.status !== "Enabled") ||
        Number(a.experiment === "none") - Number(b.experiment === "none") ||
        a.action.localeCompare(b.action),
    );
}

export interface HostRow {
  property: string;
  property_id: string;
  account: string;
  host: string;
  kind: string;
  labelled: string;
  /** The experiment whose mirror this property is, else empty. Its events are also in Labs. */
  mirror_of: string;
  events: number;
  custom_events: number;
  key_events: number;
  visitor: number;
  internal: number;
  dev: number;
  unlabelled: number;
}

export function hostRows(reads: readonly PropertyRead[], mirrors: ReadonlyMap<string, string[]> = new Map()): HostRow[] {
  const out: HostRow[] = [];
  for (const read of reads) {
    const base = {
      property: read.name ?? read.propertyId,
      property_id: read.propertyId,
      account: read.account ?? "",
      labelled: read.error ? `no: ${read.error}` : read.labelled ? "yes" : `no: ${read.fallbackReason ?? "dimensions not registered"}`,
      mirror_of: [...mirrors].find(([, ids]) => ids.includes(read.propertyId))?.[0] ?? "",
    };
    const hosts = new Map<string, HostRow>();
    for (const row of read.rows) {
      const h =
        hosts.get(row.host) ??
        ({ ...base, host: row.host, kind: hostKind(row.host), events: 0, custom_events: 0, key_events: 0, ...emptyTraffic() } as HostRow);
      h.events += row.count;
      if (!AUTOMATIC_EVENTS.has(row.event)) h.custom_events += row.count;
      h.key_events += row.keyEvents;
      h[read.labelled ? trafficBucket(dimensionValue(row.traffic)) : "unlabelled"] += row.count;
      hosts.set(row.host, h);
    }
    if (hosts.size === 0) {
      out.push({ ...base, host: "(no data)", kind: "none", events: 0, custom_events: 0, key_events: 0, ...emptyTraffic() });
    }
    out.push(...[...hosts.values()].sort((a, b) => b.events - a.events));
  }
  return out;
}

export interface ExperimentRow {
  experiment: string;
  slug: string;
  public: string;
  level: number;
  level_name: string;
  level_gap: string;
  mismatches: string;
  key_event_check: string;
  hub_routes: string;
  events_defined: number | string;
  events_seen_60d: string;
  success_event: string;
  ga_properties: string;
  /**
   * The experiment's own property in Analytics: its mirror, else its own
   * `GA4 property`, else empty (property-per-experiment D5). The dashboard's
   * Analytics link. Counts still come from `ga_properties`.
   */
  analytics_url: string;
  events_60d_visitor: number;
  events_60d_internal: number;
  events_60d_dev: number;
  events_60d_unlabelled: number;
  ga4_in_registry: string;
  ads_action: string;
  ads_action_in_registry: string;
  campaigns: number;
  live_campaigns: number;
  ad_spend_usd: number;
  ad_clicks: number;
  ad_conversions: number;
}

/** The properties an experiment's key events are checked on: its own, else Labs. */
export function keyEventProperties(exp: ExperimentFacts, reads: readonly PropertyRead[]): PropertyRead[] {
  const own = live(exp, "GA4 property").map((a) => a.identifier);
  const ids = own.length ? own : [LABS_PROPERTY_ID];
  return reads.filter((r) => ids.includes(r.propertyId) && !r.error);
}

export function experimentRows(input: {
  registry: Registry;
  code: readonly ExperimentCode[];
  reads: readonly PropertyRead[];
  attribution: Attribution;
  ads: AdsRead;
}): ExperimentRow[] {
  const { registry, code, reads, attribution, ads } = input;
  const campaigns = "error" in ads ? [] : campaignRows(ads.campaigns, registry);
  const actions = "error" in ads ? [] : ads.actions;
  const rows = Object.values(registry.experiments).map((exp): ExperimentRow => {
    const c = code.find((x) => x.slug === exp.slug);
    const tally = attribution.bySlug.get(exp.slug);
    const hubRoutes = live(exp, "Hub route").map((a) => a.identifier!).filter(Boolean);
    const successEvent = live(exp, "Success event")[0]?.identifier;
    const adsActionIds = live(exp, "Ads conversion action").map((a) => a.identifier!).filter(Boolean);
    const properties = keyEventProperties(exp, reads);
    const result = computeLevel({ slug: exp.slug, hubRoutes, tally, code: c, successEvent, properties, adsActionIds, ads });
    const cs = campaigns.filter((x) => x.experiment === exp.slug);
    const enabled = actions.filter((a) => adsActionIds.includes(a.id) && titleCase(a.status) === "Enabled");
    const own = live(exp, "GA4 property").map((a) => a.identifier!);
    const linked = live(exp, "GA4 mirror property")[0]?.identifier ?? own[0];
    const traffic = tally?.traffic ?? emptyTraffic();
    return {
      experiment: exp.name,
      slug: exp.slug,
      public: exp.public ? "yes" : "no",
      level: result.level,
      level_name: `${result.level} ${LEVEL_NAMES[result.level]}`,
      level_gap: result.gap,
      mismatches: result.mismatches.join("; "),
      key_event_check: result.keyEventCheck,
      hub_routes: hubRoutes.join(", "),
      events_defined: c ? c.events.length : "none",
      events_seen_60d: c ? `${tally?.eventsSeen.size ?? 0} of ${c.events.length}` : "",
      success_event: successEvent ?? "",
      ga_properties: (own.length ? own : [LABS_PROPERTY_ID, LABS_DEV_PROPERTY_ID]).join(", "),
      analytics_url: linked ? ga4Url(linked) : "",
      events_60d_visitor: traffic.visitor,
      events_60d_internal: traffic.internal,
      events_60d_dev: traffic.dev,
      events_60d_unlabelled: traffic.unlabelled,
      ga4_in_registry: own.length ? "yes" : "no",
      ads_action: enabled.map((a) => a.name).join(", ") || "none",
      ads_action_in_registry: adsActionIds.length ? "yes" : "no",
      campaigns: cs.length,
      live_campaigns: cs.filter((x) => x.status === "Enabled").length,
      ad_spend_usd: round(cs.reduce((s, x) => s + x.cost_usd, 0), 2),
      ad_clicks: cs.reduce((s, x) => s + x.clicks, 0),
      ad_conversions: round(cs.reduce((s, x) => s + x.all_conversions, 0), 1),
    };
  });
  return rows.sort((a, b) => b.level - a.level || a.experiment.toLowerCase().localeCompare(b.experiment.toLowerCase()));
}

// --- window and meta -------------------------------------------------------------------

/** The window's first and last day in `timeZone`: `days` calendar days ending on the read date, both ends inclusive. */
export function windowFor(readAt: Date, days = WINDOW_DAYS, timeZone = "America/Chicago"): { from: string; to: string } {
  const day = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
  const to = day(readAt);
  const start = new Date(`${to}T12:00:00Z`);
  start.setUTCDate(start.getUTCDate() - (days - 1));
  return { from: start.toISOString().slice(0, 10), to };
}

export function labellingNote(labelledSince: string | null): MetaItem {
  return {
    label: "Labelling deployed",
    value: labelledSince
      ? `${labelledSince}. Events before it carry no traffic_type and are counted as unlabelled, never as visitors; clean visitor-only comparisons start on this date.`
      : "Not yet deployed. Every event so far carries no traffic_type and is counted as unlabelled, never as a visitor.",
  };
}

export function ambiguityNote(attribution: Attribution): MetaItem {
  const parts = [...attribution.ambiguous].map(([event, a]) => `${event} ×${a.count} (${a.candidates.join(" or ")})`);
  return {
    label: "Not attributed",
    value: `${attribution.unattributed} events matched no experiment. ${
      parts.length ? `In more than one experiment's EVENTS and sent without experiment_slug, so counted for neither: ${parts.join(", ")}.` : "No event was ambiguous."
    }`,
  };
}

function titleCase(s: string): string {
  return s ? s.charAt(0).toUpperCase() + s.slice(1).toLowerCase() : s;
}

function round(n: number, places: number): number {
  const f = 10 ** places;
  return Math.round(n * f) / f;
}
