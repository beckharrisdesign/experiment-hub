/**
 * The instrumentation collector (instrument-from-day-one, task 3.15, design D10).
 * Read-only: the Notion registry, Google Ads (campaigns, conversion actions,
 * per-action counts) and GA4 (events by host, slug and traffic type; key
 * events). Writes the instrumentation page's four data files:
 *
 *   op run --env-file=.env.local -- pnpm tsx scripts/instrumentation/collect.ts [outdir]
 *
 * outdir defaults to .cache/instrumentation (gitignored). Each file is
 * `{ rows, meta }`: experiments.json, campaigns.json, conversion_actions.json,
 * ga_hosts.json.
 */
import { execSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { getGoogleAdsCustomer, resolveCustomerId } from "../../lib/google-ads/client";
import { readAds } from "../../lib/instrumentation/ads";
import { EXPERIMENT_CODE } from "../../lib/instrumentation/code";
import { LABELLED_DIMENSIONS, readProperty, UNLABELLED_DIMENSIONS } from "../../lib/instrumentation/ga";
import {
  actionRows,
  ambiguityNote,
  codeSource,
  attributeEvents,
  campaignRows,
  experimentRows,
  hostRows,
  LABELLING_DEPLOYED_ON,
  LABS_DEV_PROPERTY_ID,
  LABS_PROPERTY_ID,
  labellingNote,
  mirrorProperties,
  ownedProperties,
  WINDOW_DAYS,
  windowFor,
  type AdsRead,
  type DataFile,
  type MetaItem,
  type PropertyRead,
} from "../../lib/instrumentation/model";
import { accessToken, readoutCredentials } from "../../lib/organic/google";
import { loadRegistry } from "../../lib/registry/load";

const USAGE = "Usage: scripts/instrumentation/collect.ts [outdir]";

function parse(args: string[]): { outDir: string } {
  if (args.length > 1 || args.some((a) => a.startsWith("--"))) throw new Error(USAGE);
  return { outDir: resolve(args[0] ?? ".cache/instrumentation") };
}

async function readAccount(): Promise<AdsRead> {
  let ads: AdsRead;
  try {
    ads = await readAds(getGoogleAdsCustomer());
  } catch (err) {
    ads = { error: err instanceof Error ? err.message : String(err) };
  }
  if ("error" in ads) console.error(`ads: ${ads.error}`);
  else console.log(`ads: ${ads.campaigns.length} campaigns, ${ads.actions.length} conversion actions`);
  return ads;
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
  const { outDir } = parse(process.argv.slice(2));
  const readAt = new Date();
  const window = windowFor(readAt);

  const registry = await loadRegistry();
  console.log(`registry: ${Object.keys(registry.experiments).length} experiments`);

  const mirrors = mirrorProperties(registry);
  const propertyIds = [
    ...new Set([
      LABS_PROPERTY_ID,
      LABS_DEV_PROPERTY_ID,
      ...[...ownedProperties(registry).values()].flat(),
      ...[...mirrors.values()].flat(),
    ]),
  ];
  const [ads, ga] = await Promise.all([readAccount(), readGa(propertyIds, window)]);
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
        labellingNote(LABELLING_DEPLOYED_ON),
        trafficNote,
        {
          label: "Inputs",
          value: `Notion ${Object.keys(registry.experiments).length} experiments and their Assets rows; EVENTS from ${EXPERIMENT_CODE.map(codeSource).join(", ")}; GA4 as in ga_hosts.json; Google Ads ${adsAccount}.`,
        },
        {
          label: "Levels",
          value:
            "0 Slug: a Hub route row, or experiment_slug events from its own app. 1 Funnel: an EVENTS export with one of them seen in 60 days (outside dev). 2 Success: plus a Success event row naming an event in EVENTS that Analytics lists as a key event. 3 Paid: plus an enabled Ads conversion action row whose action is sent through sendAdsConversion.",
        },
        {
          label: "Attribution",
          value:
            "experiment_slug when the event carried one; otherwise the one experiment whose EVENTS lists it; otherwise, on a property an experiment owns through a GA4 property row, that owner. An experiment with its own property counts only from it. GA4 mirror properties are read but never counted: their events are a copy of Labs'.",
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
      rows: hostRows(ga.reads, mirrors),
      meta: [
        ...common,
        gaWindow,
        labellingNote(LABELLING_DEPLOYED_ON),
        trafficNote,
        {
          label: "Mirrors",
          value:
            "A row with mirror_of set is an experiment's GA4 mirror property. It gets a copy of what Labs gets for that experiment, so adding its counts to Labs' would count those events twice.",
        },
        gaQuery,
        gaFallbacks,
      ],
    },
    campaigns: {
      rows: "error" in ads ? [] : campaignRows(ads.campaigns, registry),
      meta: [
        ...common,
        {
          label: "Query",
          value: `Google Ads ${adsAccount}: FROM campaign, lifetime totals (no date filter); campaigns with no rows from a second query with no metrics. Experiment from its Ads campaign row, else the slug-run naming convention.`,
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
          value: `Google Ads ${adsAccount}: FROM conversion_action; lifetime counts FROM customer with segments.conversion_action (no date filter). Experiment from Notion Ads conversion action rows; gated = the action's send_to is passed to sendAdsConversion in the experiment's code.`,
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
