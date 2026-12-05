/**
 * The instrumentation collector (instrument-from-day-one, task 3.15, design D10).
 * Read-only: the Notion registry, Google Ads (campaigns, conversion actions,
 * per-action counts) and GA4 (events by host, slug and traffic type; key
 * events). Writes the instrumentation page's four data files:
 *
 *   op run --env-file=.env.local -- pnpm tsx scripts/instrumentation/collect.ts [outdir] [--labelled-since YYYY-MM-DD]
 *
 * outdir defaults to .cache/instrumentation (gitignored). Each file is
 * `{ rows, meta }`: experiments.json, campaigns.json, conversion_actions.json,
 * ga_hosts.json.
 */
import { execSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { enums } from "google-ads-api";
import { getGoogleAdsCustomer, resolveCustomerId } from "../../lib/google-ads/client";
import { EXPERIMENT_CODE } from "../../lib/instrumentation/code";
import { LABELLED_DIMENSIONS, readProperty, UNLABELLED_DIMENSIONS } from "../../lib/instrumentation/ga";
import {
  actionRows,
  ambiguityNote,
  attributeEvents,
  campaignRows,
  experimentRows,
  hostRows,
  LABELLING_DEPLOYED_ON,
  LABS_DEV_PROPERTY_ID,
  LABS_PROPERTY_ID,
  labellingNote,
  ownedProperties,
  WINDOW_DAYS,
  windowFor,
  type AdsAction,
  type AdsCampaign,
  type AdsRead,
  type DataFile,
  type MetaItem,
  type PropertyRead,
} from "../../lib/instrumentation/model";
import { accessToken, readoutCredentials } from "../../lib/organic/google";
import { loadRegistry } from "../../lib/registry/load";

const USAGE = "Usage: scripts/instrumentation/collect.ts [outdir] [--labelled-since YYYY-MM-DD]";
const ADS_SINCE = "2025-01-01";

function parse(args: string[]): { outDir: string; labelledSince: string | null } {
  let labelledSince = LABELLING_DEPLOYED_ON;
  const rest: string[] = [];
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === "--labelled-since" || a.startsWith("--labelled-since=")) {
      const v = a.includes("=") ? a.split("=")[1] : args[++i];
      if (!v || !/^\d{4}-\d{2}-\d{2}$/.test(v)) throw new Error(USAGE);
      labelledSince = v;
    } else if (a.startsWith("--")) throw new Error(USAGE);
    else rest.push(a);
  }
  if (rest.length > 1) throw new Error(USAGE);
  return { outDir: resolve(rest[0] ?? ".cache/instrumentation"), labelledSince };
}

const label = (e: Record<string | number, unknown>, v: unknown): string =>
  typeof v === "number" ? String(e[v] ?? v) : String(v ?? "");

async function readAds(to: string): Promise<AdsRead> {
  try {
    const c = getGoogleAdsCustomer();
    const rows = (await c.query(`
      SELECT campaign.id, campaign.name, campaign.status, campaign.start_date_time,
             campaign_budget.total_amount_micros,
             metrics.impressions, metrics.clicks, metrics.cost_micros, metrics.conversions, metrics.all_conversions
      FROM campaign
      WHERE segments.date BETWEEN '${ADS_SINCE}' AND '${to}'`)) as any[];
    const byId = new Map<string, AdsCampaign>();
    for (const r of rows) {
      const id = String(r.campaign.id);
      const cur =
        byId.get(id) ??
        ({
          id,
          name: r.campaign.name,
          status: label(enums.CampaignStatus, r.campaign.status),
          start: r.campaign.start_date_time,
          cap: Number(r.campaign_budget?.total_amount_micros ?? 0) / 1e6 || null,
          impressions: 0,
          clicks: 0,
          cost: 0,
          conversions: 0,
          allConversions: 0,
        } satisfies AdsCampaign);
      cur.impressions += Number(r.metrics.impressions ?? 0);
      cur.clicks += Number(r.metrics.clicks ?? 0);
      cur.cost += Number(r.metrics.cost_micros ?? 0) / 1e6;
      cur.conversions += Number(r.metrics.conversions ?? 0);
      cur.allConversions += Number(r.metrics.all_conversions ?? 0);
      byId.set(id, cur);
    }
    // Campaigns with no metric rows in the range.
    for (const r of (await c.query(`SELECT campaign.id, campaign.name, campaign.status, campaign.start_date_time FROM campaign`)) as any[]) {
      const id = String(r.campaign.id);
      if (!byId.has(id)) {
        byId.set(id, {
          id,
          name: r.campaign.name,
          status: label(enums.CampaignStatus, r.campaign.status),
          start: r.campaign.start_date_time,
          impressions: 0,
          clicks: 0,
          cost: 0,
          conversions: 0,
          allConversions: 0,
        });
      }
    }

    const counts = new Map<string, number>();
    for (const r of (await c.query(`
      SELECT segments.conversion_action, metrics.all_conversions
      FROM customer WHERE segments.date BETWEEN '${ADS_SINCE}' AND '${to}'`)) as any[]) {
      const id = String(r.segments.conversion_action).split("/").pop()!;
      counts.set(id, (counts.get(id) ?? 0) + Number(r.metrics.all_conversions ?? 0));
    }
    const actions: AdsAction[] = ((await c.query(`
      SELECT conversion_action.id, conversion_action.name, conversion_action.type, conversion_action.status,
             conversion_action.primary_for_goal, conversion_action.tag_snippets
      FROM conversion_action`)) as any[]).map((r) => {
      const a = r.conversion_action;
      const sendTo =
        (a.tag_snippets ?? [])
          .map((s: { event_snippet?: string }) => /send_to': '([^']+)'/.exec(s.event_snippet ?? "")?.[1])
          .find(Boolean) ?? null;
      const status = label(enums.ConversionActionStatus, a.status);
      return {
        id: String(a.id),
        name: a.name,
        status: status.charAt(0) + status.slice(1).toLowerCase(),
        type: label(enums.ConversionActionType, a.type),
        primary: !!a.primary_for_goal,
        sendTo,
        allTime: counts.get(String(a.id)) ?? 0,
      };
    });
    console.log(`ads: ${byId.size} campaigns, ${actions.length} conversion actions`);
    return { campaigns: [...byId.values()], actions };
  } catch (err) {
    const msg = err instanceof Error ? err.message : JSON.stringify((err as { errors?: unknown })?.errors ?? err).slice(0, 400);
    console.error(`ads: ${msg}`);
    return { error: msg };
  }
}

async function readGa(propertyIds: string[], window: { from: string; to: string }): Promise<{ reads: PropertyRead[]; error?: string }> {
  let token: string;
  try {
    token = await accessToken(readoutCredentials(), fetch);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error(`ga4 token: ${msg}`);
    return { reads: [], error: msg };
  }
  const reads: PropertyRead[] = [];
  for (const id of propertyIds) {
    const read = await readProperty(id, window, token, fetch);
    console.log(
      `ga4 ${id}: ${read.error ? `failed (${read.error})` : `${read.rows.length} rows${read.labelled ? "" : ", unlabelled fallback"}`}${
        "error" in read.keyEvents ? ", key events from the fallback" : ""
      }`,
    );
    reads.push(read);
  }
  return { reads };
}

function sourceVersion(): string {
  try {
    return execSync("git rev-parse --short HEAD", { encoding: "utf8" }).trim();
  } catch {
    return "unknown";
  }
}

async function main(): Promise<void> {
  const { outDir, labelledSince } = parse(process.argv.slice(2));
  const readAt = new Date();
  const window = windowFor(readAt);

  const registry = await loadRegistry();
  console.log(`registry: ${Object.keys(registry.experiments).length} experiments`);

  const propertyIds = [
    ...new Set([LABS_PROPERTY_ID, LABS_DEV_PROPERTY_ID, ...[...ownedProperties(registry).values()].flat()]),
  ];
  const [ads, ga] = await Promise.all([readAds(window.to), readGa(propertyIds, window)]);
  const attribution = attributeEvents(ga.reads, registry, EXPERIMENT_CODE);

  const common: MetaItem[] = [
    { label: "Read at", value: readAt.toISOString() },
    { label: "Source", value: `scripts/instrumentation/collect.ts at ${sourceVersion()}` },
  ];
  const gaWindow: MetaItem = {
    label: "Window",
    value: `${window.from} to ${window.to} (last ${WINDOW_DAYS} days, dates in America/Chicago; each property applies its own time zone)`,
  };
  const fallbacks = ga.reads.filter((r) => !r.labelled || r.error || "error" in r.keyEvents);
  const gaFallbacks: MetaItem = {
    label: "Fallbacks",
    value: ga.error
      ? `GA4 couldn't be read: ${ga.error}`
      : fallbacks.length
        ? fallbacks
            .map((r) =>
              [
                r.error ? `${r.propertyId} not read: ${r.error}` : "",
                !r.error && !r.labelled ? `${r.propertyId} read unfiltered, all counts unlabelled: ${r.fallbackReason}` : "",
                "error" in r.keyEvents ? `${r.propertyId} key events from "recorded keyEvents > 0 in ${WINDOW_DAYS} days": ${r.keyEvents.error}` : "",
              ]
                .filter(Boolean)
                .join("; "),
            )
            .join(" | ")
        : "None: every property reported both labels, and the Admin API listed key events.",
  };
  const gaQuery: MetaItem = {
    label: "Query",
    value: `GA4 Data API runReport per property (${propertyIds.join(", ")}): dimensions ${LABELLED_DIMENSIONS.join(
      " + ",
    )}, metrics eventCount + keyEvents; on a 400 (dimensions not registered) the same with ${UNLABELLED_DIMENSIONS.join(
      " + ",
    )} only. Key events: GA4 Admin API properties/{id}/keyEvents.`,
  };
  const trafficNote: MetaItem = {
    label: "Traffic",
    value:
      "visitor and internal are the traffic_type label. dev is previews and localhost. unlabelled is anything with no label (before the deploy, or a property read unfiltered), and is never counted as visitor.",
  };
  const adsMeta: MetaItem[] =
    "error" in ads ? [{ label: "Ads error", value: ads.error }] : [];
  const adsAccount = (() => {
    try {
      return resolveCustomerId();
    } catch {
      return "unknown";
    }
  })();

  const files: Record<string, DataFile<unknown>> = {
    experiments: {
      rows: experimentRows({ registry, code: EXPERIMENT_CODE, reads: ga.reads, attribution, ads }),
      meta: [
        ...common,
        gaWindow,
        labellingNote(labelledSince),
        trafficNote,
        {
          label: "Inputs",
          value: `Notion ${Object.keys(registry.experiments).length} experiments and their Assets rows; EVENTS from ${EXPERIMENT_CODE.map(
            (c) => `lib/${c.slug}/analytics.ts`,
          ).join(", ")}; GA4 as in ga_hosts.json; Google Ads ${adsAccount}.`,
        },
        {
          label: "Levels",
          value:
            "0 Slug: a Hub route row, or experiment_slug events from its own app. 1 Funnel: an EVENTS export with one of them seen in 60 days (outside dev). 2 Success: plus a Success event row naming an event in EVENTS that Analytics lists as a key event. 3 Paid: plus an enabled Ads conversion action row whose action is sent through sendAdsConversion.",
        },
        {
          label: "Attribution",
          value:
            "experiment_slug when the event carried one; otherwise the one experiment whose EVENTS lists it; otherwise, on a property an experiment owns through a GA4 property row, that owner. An experiment with its own property counts only from it.",
        },
        ambiguityNote(attribution),
        {
          label: "Slugs not in Notion",
          value:
            [...attribution.bySlug.keys()].filter((s) => !registry.experiments[s]).join(", ") ||
            "None: every experiment_slug sent matches a Notion experiment.",
        },
        gaFallbacks,
        ...adsMeta,
      ],
    },
    ga_hosts: {
      rows: hostRows(ga.reads),
      meta: [...common, gaWindow, labellingNote(labelledSince), trafficNote, gaQuery, gaFallbacks],
    },
    campaigns: {
      rows: "error" in ads ? [] : campaignRows(ads.campaigns, registry),
      meta: [
        ...common,
        {
          label: "Query",
          value: `Google Ads ${adsAccount}: FROM campaign, segments.date ${ADS_SINCE} to ${window.to}, summed; campaigns with no rows from a second query with no metrics. Experiment from its Ads campaign row, else the slug-run naming convention.`,
        },
        ...adsMeta,
      ],
    },
    conversion_actions: {
      rows: "error" in ads ? [] : actionRows(ads.actions, registry, EXPERIMENT_CODE),
      meta: [
        ...common,
        {
          label: "Query",
          value: `Google Ads ${adsAccount}: FROM conversion_action; counts FROM customer with segments.conversion_action, ${ADS_SINCE} to ${window.to}. Experiment from Notion Ads conversion action rows; gated = the action's send_to is passed to sendAdsConversion in the experiment's code.`,
        },
        ...adsMeta,
      ],
    },
  };

  mkdirSync(outDir, { recursive: true });
  for (const [name, file] of Object.entries(files)) {
    const path = join(outDir, `${name}.json`);
    writeFileSync(path, `${JSON.stringify(file, null, 1)}\n`);
    console.log(`wrote ${path} (${file.rows.length} rows)`);
  }
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
