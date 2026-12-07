/**
 * The real Google Analytics Admin API and Notion behind `provisionMirror`
 * (property-per-experiment, design D3). They live here, not in the script, so
 * their requests can be tested without either service.
 */
import { GoogleApiError } from "../organic/google";
import type { AdminApi, NotionWriter, PropertySummary } from "./provision";

export const ADMIN_API = "https://analyticsadmin.googleapis.com";

type Fetcher = (input: string, init?: RequestInit) => Promise<Response>;

export function adminApi(token: string, fetcher: Fetcher = fetch): AdminApi {
  async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
    const res = await fetcher(`${ADMIN_API}${path}`, {
      method,
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const json = (await res.json().catch(() => ({}))) as { error?: { status?: string; message?: string } } & T;
    if (!res.ok) {
      throw new GoogleApiError(res.status, json.error?.status ?? `HTTP_${res.status}`, json.error?.message ?? res.statusText);
    }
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
          `/v1beta/properties?filter=${encodeURIComponent(`parent:${account}`)}&pageSize=200${
            pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : ""
          }`,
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
      await call(
        "PATCH",
        `/v1alpha/properties/${id}/dataStreams/${streamId}/enhancedMeasurementSettings?updateMask=streamEnabled`,
        { streamEnabled: false },
      );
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

/** The two calls the writer makes, so a test can stand in for the Notion client. */
export interface NotionPages {
  dataSources: {
    query(args: { data_source_id: string; filter: unknown }): Promise<{ results: Array<{ id: string }> }>;
  };
  pages: { create(args: { parent: unknown; properties: unknown }): Promise<unknown> };
}

export interface NotionIds {
  /** The BHD Labs Database data source. */
  experiments: string;
  /** The BHD Labs Assets data source. */
  assets: string;
}

/** Writes the mirror's Assets row, related to the experiment whose `repo` is the slug. */
export function notionWriter(client: () => Promise<NotionPages>, ids: NotionIds): NotionWriter {
  return {
    async writeMirrorRow(row) {
      const notion = await client();
      const found = await notion.dataSources.query({
        data_source_id: ids.experiments,
        filter: { property: "repo", rich_text: { equals: row.slug } },
      });
      if (found.results.length !== 1) {
        throw new Error(`Expected one BHD Labs Database row with repo = "${row.slug}", found ${found.results.length}.`);
      }
      const name = `${row.experimentName} · GA4 mirror property`;
      await notion.pages.create({
        parent: { type: "data_source_id", data_source_id: ids.assets },
        properties: {
          Name: { title: [{ text: { content: name } }] },
          "Hub use": { select: { name: "GA4 mirror property" } },
          "Resource identifier": { rich_text: [{ text: { content: row.propertyId } }] },
          Text: { rich_text: [{ text: { content: row.measurementId } }] },
          URL: { url: row.url },
          Product: { relation: [{ id: found.results[0].id }] },
        },
      });
      return name;
    },
  };
}
