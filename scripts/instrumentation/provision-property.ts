/**
 * Give one experiment its own GA4 property (property-per-experiment, design D3):
 *
 *   op run --env-file=.env.local -- pnpm tsx scripts/instrumentation/provision-property.ts <slug>
 *
 * Creates the property in the Labs account, then writes its `GA4 mirror
 * property` row to BHD Labs Assets in Notion. Running it is the OK for that
 * row. It refuses, creating nothing, when the experiment already has a mirror
 * or Google already has a property with its name.
 *
 * Needs the readout sign-in with the `analytics.edit` scope
 * (scripts/google-readout-auth.ts), NOTION_TOKEN, and the experiments and
 * assets data source IDs.
 */
import { getUncachableNotionClient } from "../../lib/notion";
import { accessToken, GoogleApiError, readoutCredentials } from "../../lib/organic/google";
import {
  provisionMirror,
  ProvisionRefused,
  type AdminApi,
  type NotionWriter,
  type PropertySummary,
} from "../../lib/instrumentation/provision";
import { loadRegistry } from "../../lib/registry/load";

const USAGE = "Usage: scripts/instrumentation/provision-property.ts <experiment-slug>";
const ADMIN = "https://analyticsadmin.googleapis.com";

function adminApi(token: string): AdminApi {
  async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
    const res = await fetch(`${ADMIN}${path}`, {
      method,
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const json = (await res.json().catch(() => ({}))) as { error?: { status?: string; message?: string } } & T;
    if (!res.ok) throw new GoogleApiError(res.status, json.error?.status ?? `HTTP_${res.status}`, json.error?.message ?? res.statusText);
    return json;
  }
  return {
    getProperty: (id) => call<PropertySummary>("GET", `/v1beta/properties/${id}`),
    async listProperties(account) {
      const out: PropertySummary[] = [];
      let pageToken = "";
      do {
        const page = await call<{ properties?: PropertySummary[]; nextPageToken?: string }>(
          "GET",
          `/v1beta/properties?filter=${encodeURIComponent(`parent:${account}`)}&pageSize=200${pageToken ? `&pageToken=${pageToken}` : ""}`,
        );
        out.push(...(page.properties ?? []));
        pageToken = page.nextPageToken ?? "";
      } while (pageToken);
      return out;
    },
    createProperty: (body) => call<PropertySummary>("POST", "/v1beta/properties", body),
    async setRetention(id, retention) {
      await call("PATCH", `/v1beta/properties/${id}/dataRetentionSettings?updateMask=eventDataRetention`, {
        eventDataRetention: retention,
      });
    },
    async createWebStream(id, { displayName, defaultUri }) {
      const stream = await call<{ name: string; webStreamData?: { measurementId?: string } }>(
        "POST",
        `/v1beta/properties/${id}/dataStreams`,
        { type: "WEB_DATA_STREAM", displayName, webStreamData: { defaultUri } },
      );
      const measurementId = stream.webStreamData?.measurementId;
      if (!measurementId) throw new Error(`Stream ${stream.name} came back with no measurement ID`);
      return { streamId: stream.name.split("/").pop()!, measurementId };
    },
    async disableEnhancedMeasurement(id, streamId) {
      // Only in v1alpha.
      await call("PATCH", `/v1alpha/properties/${id}/dataStreams/${streamId}/enhancedMeasurementSettings?updateMask=streamEnabled`, {
        streamEnabled: false,
      });
    },
    async createEventDimension(id, parameterName) {
      await call("POST", `/v1beta/properties/${id}/customDimensions`, {
        parameterName,
        displayName: parameterName,
        scope: "EVENT",
      });
    },
  };
}

function notionWriter(): NotionWriter {
  const experiments = process.env.NOTION_EXPERIMENTS_DATA_SOURCE_ID;
  const assets = process.env.NOTION_ASSETS_DATA_SOURCE_ID;
  if (!experiments || !assets) throw new Error("NOTION_EXPERIMENTS_DATA_SOURCE_ID and NOTION_ASSETS_DATA_SOURCE_ID must be set.");
  return {
    async writeMirrorRow(row) {
      const notion = await getUncachableNotionClient();
      const found = await notion.dataSources.query({
        data_source_id: experiments,
        filter: { property: "repo", rich_text: { equals: row.slug } },
      });
      const page = found.results[0];
      if (!page || found.results.length > 1) throw new Error(`Expected one BHD Labs Database row with repo = "${row.slug}", found ${found.results.length}.`);
      const name = `${row.experimentName} · GA4 mirror property`;
      await notion.pages.create({
        parent: { type: "data_source_id", data_source_id: assets },
        properties: {
          Name: { title: [{ text: { content: name } }] },
          "Hub use": { select: { name: "GA4 mirror property" } },
          "Resource identifier": { rich_text: [{ text: { content: row.propertyId } }] },
          Text: { rich_text: [{ text: { content: row.measurementId } }] },
          URL: { url: row.url },
          Product: { relation: [{ id: page.id }] },
        },
      } as Parameters<typeof notion.pages.create>[0]);
      return name;
    },
  };
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  if (args.length !== 1 || args[0].startsWith("-")) throw new Error(USAGE);
  const [slug] = args;

  const registry = await loadRegistry();
  const token = await accessToken(readoutCredentials(), fetch);
  const result = await provisionMirror({
    slug,
    registry,
    admin: adminApi(token),
    notion: notionWriter(),
    log: (line) => console.log(`… ${line}`),
  });

  console.log(`\nProperty:       ${result.propertyId}`);
  console.log(`Measurement ID: ${result.measurementId}`);
  console.log(`Notion row:     ${result.notionRow}`);
  console.log(`Analytics:      ${result.url}`);
  if (result.offHubTagLine) {
    console.log(`\nThis experiment isn't on the hub. Add to its tag, then deploy it (design D4):\n  ${result.offHubTagLine}`);
  } else {
    console.log("\nHub routes start sending here once the surface map refreshes (within 5 minutes). No deploy needed.");
  }
}

main().catch((error) => {
  if (error instanceof ProvisionRefused) {
    console.error(`Refused: ${error.message}`);
  } else {
    console.error("FAILED:", error instanceof Error ? error.message : JSON.stringify(error));
  }
  process.exit(1);
});
