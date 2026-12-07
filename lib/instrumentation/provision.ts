/**
 * Give an experiment its own GA4 property (property-per-experiment, design D3).
 *
 * The property mirrors what Labs receives for that experiment; counts and
 * levels stay on Labs (D1). Every mirror is set up the same way:
 * Labs' time zone and currency, 14 months of event data, one web stream with
 * enhanced measurement off (D2: automatic scrolls and clicks can't be routed),
 * the `experiment_slug` and `traffic_type` dimensions, and a
 * `GA4 mirror property` row in Notion.
 *
 * Every check runs before anything is created. Each Google call is logged
 * before it runs, so a run that stops partway says exactly what exists.
 */
import { ga4Url } from "../property-links";
import { ASSETS_DB, type ExperimentFacts, type Registry } from "../registry/model";
import { LABS_PROPERTY_ID } from "./model";

export const HUB_SITE = "https://labs.beckharrisdesign.com";
export const MIRROR_DIMENSIONS = ["experiment_slug", "traffic_type"] as const;
export const MIRROR_RETENTION = "FOURTEEN_MONTHS";

export interface PropertySummary {
  /** `properties/123`. */
  name: string;
  displayName: string;
  parent?: string;
  timeZone?: string;
  currencyCode?: string;
}

/** The GA4 Admin API calls provisioning makes; the script wires the real ones. */
export interface AdminApi {
  getProperty(propertyId: string): Promise<PropertySummary>;
  listProperties(account: string): Promise<PropertySummary[]>;
  createProperty(body: { parent: string; displayName: string; timeZone: string; currencyCode: string }): Promise<PropertySummary>;
  setRetention(propertyId: string, retention: string): Promise<void>;
  createWebStream(propertyId: string, body: { displayName: string; defaultUri: string }): Promise<{ streamId: string; measurementId: string }>;
  disableEnhancedMeasurement(propertyId: string, streamId: string): Promise<void>;
  createEventDimension(propertyId: string, parameterName: string): Promise<void>;
}

export interface MirrorRow {
  slug: string;
  experimentName: string;
  propertyId: string;
  measurementId: string;
  url: string;
}

export interface NotionWriter {
  /** Writes the `GA4 mirror property` Assets row, linked to the experiment. Returns the row's name. */
  writeMirrorRow(row: MirrorRow): Promise<string>;
}

export interface ProvisionResult {
  propertyId: string;
  measurementId: string;
  url: string;
  notionRow: string;
  /** For an experiment off the hub: the line its tag needs (design D4). */
  offHubTagLine?: string;
}

export class ProvisionRefused extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ProvisionRefused";
  }
}

const idOf = (name: string) => name.replace(/^properties\//, "");

/** Where the experiment is served: the hub for an experiment with a hub route, else its first Key URL's origin. */
export function siteFor(exp: ExperimentFacts): { url: string; onHub: boolean } {
  if (exp.assets.some((a) => a.hubUse === "Hub route" && !a.retired)) return { url: HUB_SITE, onHub: true };
  const first = exp.keyUrls[0];
  if (!first) {
    throw new ProvisionRefused(
      `"${exp.name}" has no hub route and no Key URL in Notion, so there is no site to point the web stream at. Add its site to Key URLs first.`,
    );
  }
  return { url: new URL(first).origin, onHub: false };
}

export async function provisionMirror(input: {
  slug: string;
  registry: Registry;
  admin: AdminApi;
  notion: NotionWriter;
  log?: (line: string) => void;
}): Promise<ProvisionResult> {
  const { slug, registry, admin, notion } = input;
  const log = input.log ?? (() => {});

  // --- checks: nothing is created until all of them pass ---------------------
  const exp = registry.experiments[slug];
  if (!exp) throw new ProvisionRefused(`No experiment in Notion has repo = "${slug}".`);
  const existing = exp.assets.find((a) => a.hubUse === "GA4 mirror property" && !a.retired);
  if (existing) {
    throw new ProvisionRefused(
      `"${exp.name}" already has a mirror property: ${existing.identifier} (${existing.text}), ${ASSETS_DB} row "${existing.row}". Nothing created.`,
    );
  }
  const site = siteFor(exp);
  const labs = await admin.getProperty(LABS_PROPERTY_ID);
  if (!labs.parent || !labs.timeZone || !labs.currencyCode) {
    throw new ProvisionRefused(`Labs (${LABS_PROPERTY_ID}) didn't report its account, time zone and currency. Nothing created.`);
  }
  const named = (await admin.listProperties(labs.parent)).find((p) => p.displayName === exp.name);
  if (named) {
    throw new ProvisionRefused(
      `${labs.parent} already has a property named "${exp.name}" (${idOf(named.name)}), with no Notion row. Record it in ${ASSETS_DB} by hand, or delete it in Google, then run again. Nothing created.`,
    );
  }

  // --- create, logging each call before it runs --------------------------------
  log(`creating property "${exp.name}" in ${labs.parent} (${labs.timeZone}, ${labs.currencyCode})`);
  const property = await admin.createProperty({
    parent: labs.parent,
    displayName: exp.name,
    timeZone: labs.timeZone,
    currencyCode: labs.currencyCode,
  });
  const propertyId = idOf(property.name);
  log(`property ${propertyId}: setting event data retention to ${MIRROR_RETENTION}`);
  await admin.setRetention(propertyId, MIRROR_RETENTION);
  log(`property ${propertyId}: creating web stream for ${site.url}`);
  const stream = await admin.createWebStream(propertyId, { displayName: exp.name, defaultUri: site.url });
  log(`property ${propertyId}: turning enhanced measurement off on stream ${stream.streamId}`);
  await admin.disableEnhancedMeasurement(propertyId, stream.streamId);
  for (const dimension of MIRROR_DIMENSIONS) {
    log(`property ${propertyId}: registering ${dimension} as an event-scoped dimension`);
    await admin.createEventDimension(propertyId, dimension);
  }
  const url = ga4Url(propertyId);
  log(`writing the ${ASSETS_DB} row for ${propertyId} (${stream.measurementId})`);
  const notionRow = await notion.writeMirrorRow({
    slug,
    experimentName: exp.name,
    propertyId,
    measurementId: stream.measurementId,
    url,
  });

  return {
    propertyId,
    measurementId: stream.measurementId,
    url,
    notionRow,
    ...(site.onHub ? {} : { offHubTagLine: `const GA_MIRROR_ID = ${JSON.stringify(stream.measurementId)};` }),
  };
}
