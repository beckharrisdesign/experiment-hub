/**
 * The experiment registry: every per-experiment fact the hub's services read,
 * taken from Notion (openspec/changes/notion-only-registry, design D1–D3).
 *
 * This module is pure: Notion rows in, registry out. `lib/registry/load.ts`
 * does the reading and caching, and tests feed this module the saved
 * snapshot. The format checks refuse a mistyped row by its name, before any
 * Google or Vercel call (design Risks), and the adapters give each reader the
 * shape it already uses, so readers change their source, not their logic.
 */
import type { AdsCampaign, PropertyLinkExtras } from "../property-links";
import type { ExperimentAds } from "../google-ads/registry";
import type { Checkpoint, ColumnKey, OrganicExperiment, StoredSearchReading, VercelSource } from "../organic/registry";

/** Facts about the one Vercel team and GitHub owner, not about experiments (design D1). */
export const VERCEL_TEAM_ID = "team_UhPjDkhxW0b4JX399pdc4iYs";
export const GITHUB_OWNER = "beckharrisdesign";

export const EXPERIMENTS_DB = "BHD Labs Database";
export const ASSETS_DB = "BHD Labs Assets";
export const CHECKPOINTS_DB = "BHD Labs Checkpoints";

export const HUB_USES = [
  "Search Console property",
  "GA4 property",
  "Vercel project",
  "Tracked download",
  "Tracked event",
  "Ads conversion action",
  "Ads campaign",
  "Site admin",
  "Hosting",
  "Repository",
  // instrument-from-day-one (design D8): the routes that tag page views with the
  // experiment's slug, and the one GA4 event that counts as its conversion.
  "Hub route",
  "Success event",
  // property-per-experiment (design D1): the experiment's own GA4 property,
  // which gets a copy of what Labs gets. It feeds the Analytics link only;
  // counts and levels stay on Labs, so it is not a `GA4 property` row.
  "GA4 mirror property",
] as const;
export type HubUse = (typeof HUB_USES)[number];

/** The Assets fields the hub reads for each Hub use; the rest never leave Notion. */
const READS: Record<HubUse, readonly (keyof RegistryAsset)[]> = {
  "Search Console property": ["identifier", "retiredOn", "text"],
  "GA4 property": ["identifier"],
  "Vercel project": ["identifier", "url", "retiredOn"],
  "Tracked download": ["identifier"],
  "Tracked event": ["identifier"],
  "Ads conversion action": ["identifier", "text"],
  "Ads campaign": ["identifier", "text"],
  "Site admin": ["url"],
  Hosting: ["provider", "url"],
  Repository: ["identifier"],
  "Hub route": ["identifier"],
  "Success event": ["identifier"],
  "GA4 mirror property": ["identifier", "text"],
};

/** Hosting providers the Links card can link to. */
const HOSTING_PROVIDERS = ["Vercel", "IONOS"] as const;

/** One Assets row with Hub use set. */
export interface RegistryAsset {
  /** The row's Name, used in refusals. */
  row: string;
  hubUse: HubUse;
  identifier?: string;
  url?: string;
  provider?: string;
  text?: string;
  /** Readiness = Retired. */
  retired: boolean;
  retiredOn?: string;
}

export interface ExperimentFacts {
  slug: string;
  name: string;
  public: boolean;
  day0?: string;
  keyUrls: string[];
  keywordFamily: string[];
  checkpoints: Checkpoint[];
  assets: RegistryAsset[];
}

/** What `loadRegistry()` returns and the snapshot holds. */
export interface Registry {
  experiments: Record<string, ExperimentFacts>;
}

// --- Notion rows ----------------------------------------------------------------

/** One property value on a Notion page. Unchecked: the readers below narrow it. */
type NotionProperty = Record<string, unknown>;
export interface NotionRow {
  id: string;
  properties?: Record<string, NotionProperty>;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** A query result the parser can read: an object with a string `id` and, if any, a properties object. */
export const isNotionRow = (value: unknown): value is NotionRow =>
  isRecord(value) && typeof value.id === "string" && (value.properties === undefined || isRecord(value.properties));

/** The three data sources' rows, as the Notion API returns them. */
export interface RawRegistry {
  experiments: NotionRow[];
  assets: NotionRow[];
  checkpoints: NotionRow[];
}

const text = (value: unknown): string => (typeof value === "string" ? value : "");
const field = (value: unknown, key: string): unknown => (isRecord(value) ? value[key] : undefined);
const records = (value: unknown): Record<string, unknown>[] => (Array.isArray(value) ? value.filter(isRecord) : []);

const plain = (prop: NotionProperty | undefined): string =>
  records(prop?.title ?? prop?.rich_text)
    .map((f) => text(f.plain_text))
    .join("")
    .trim();
const selectName = (prop: NotionProperty | undefined): string => {
  const select = field(prop?.select, "name");
  return typeof select === "string" ? select : text(field(prop?.status, "name"));
};
const dateStart = (prop: NotionProperty | undefined): string | undefined => {
  const start = field(prop?.date, "start");
  return typeof start === "string" ? start : undefined;
};
const urlValue = (prop: NotionProperty | undefined): string | undefined => text(prop?.url).trim() || undefined;
const relationIds = (prop: NotionProperty | undefined): string[] =>
  records(prop?.relation)
    .map((r) => normalizeId(text(r.id)))
    .filter(Boolean);
const multiNames = (prop: NotionProperty | undefined): string[] =>
  records(prop?.multi_select)
    .map((o) => text(o.name))
    .filter(Boolean);
const optional = (s: string): string | undefined => (s ? s : undefined);

/** Notion sends page IDs with and without dashes; compare them without. */
const normalizeId = (id: string) => id.replace(/-/g, "").toLowerCase();

// --- format checks --------------------------------------------------------------------

export class RegistryFormatError extends Error {
  constructor(readonly problems: string[]) {
    super(
      `The experiment registry in Notion has ${problems.length === 1 ? "a row" : "rows"} the hub can't use. Fix ${
        problems.length === 1 ? "it" : "them"
      } in Notion and run again:\n${problems.map((p) => `- ${p}`).join("\n")}`,
    );
    this.name = "RegistryFormatError";
  }
}

const WEB_URL = /^https?:\/\/[^\s/]+(\/\S*)?$/;
const SC_PROPERTY = /^(sc-domain:[a-z0-9.-]+\.[a-z]{2,}|https?:\/\/[^\s/]+\/(\S*\/)?)$/i;
const DIGITS = /^\d+$/;
const GA4_MEASUREMENT_ID = /^G-[A-Z0-9]+$/;
const VERCEL_PROJECT_ID = /^prj_[A-Za-z0-9]+$/;
const VERCEL_PROJECT_URL = /^https:\/\/vercel\.com\/[^/\s]+\/([^/\s]+)\/?$/;
const DOWNLOAD_PATH = /^(\/(?:[^/\s]+\/)+)([^/\s]+)$/;
const EVENT_NAME = /^[A-Za-z0-9_.:-]+$/;
const REPOSITORY = /^([\w.-]+)\/([\w.-]+)$/;
/**
 * A path under the hub's root: /etsy-listing-kit, not / or a full URL, no trailing slash,
 * and no "." or ".." segment (those normalise to somewhere else, possibly /).
 */
const HUB_ROUTE = /^(\/(?!\.\.?(?:\/|$))[A-Za-z0-9._~-]+)+$/;
/** GA4's event-name rules: a leading letter, then letters, digits or underscores, 40 at most. */
const GA4_EVENT_NAME = /^[A-Za-z][A-Za-z0-9_]{0,39}$/;
const ISO_DAY = /^\d{4}-\d{2}-\d{2}/;

const STORED_READING_EXAMPLE = "2026-11-12 to 2026-11-30: 4 impressions, 1 click, position 115.25, read 2026-12-01";
const STORED_READING =
  /^(\d{4}-\d{2}-\d{2}) to (\d{4}-\d{2}-\d{2}): (\d+) impressions?, (\d+) clicks?, position (\d+(?:\.\d+)?|none), read (\d{4}-\d{2}-\d{2})$/;

/**
 * A retired Search Console row's Text: the property's last reading, in the
 * words of STORED_READING_EXAMPLE. Null when it isn't in that form.
 */
export function parseStoredReading(text: string): StoredSearchReading | null {
  const m = STORED_READING.exec(text.trim());
  if (!m || m[1] > m[2]) return null;
  return {
    from: m[1],
    to: m[2],
    impressions: Number(m[3]),
    clicks: Number(m[4]),
    position: m[5] === "none" ? null : Number(m[5]),
    readOn: m[6],
  };
}

/** The fields each Hub use needs, checked before the row is used. Returns problems. */
function checkAsset(a: RegistryAsset): string[] {
  const row = `${ASSETS_DB} row "${a.row}"`;
  const id = a.identifier;
  const out: string[] = [];
  const need = (ok: boolean, what: string) => {
    if (!ok) out.push(`${row}: ${what}.`);
  };
  switch (a.hubUse) {
    case "Search Console property":
      need(
        !!id && SC_PROPERTY.test(id),
        `Resource identifier "${id ?? ""}" isn't a Search Console property. Use sc-domain:example.com, or the site's URL ending in /`,
      );
      if (a.retired) need(!!a.retiredOn, "Readiness is Retired, so Retired on needs the property's last day in use");
      if (a.text !== undefined) {
        need(a.retired, "Text holds a stored reading, which only a Retired property has");
        need(parseStoredReading(a.text) !== null, `Text "${a.text}" should be a stored reading, like "${STORED_READING_EXAMPLE}"`);
      }
      break;
    case "GA4 property":
      need(!!id && DIGITS.test(id), `Resource identifier "${id ?? ""}" should be the GA4 property ID, a number`);
      break;
    case "GA4 mirror property":
      need(!!id && DIGITS.test(id), `Resource identifier "${id ?? ""}" should be the GA4 property ID, a number`);
      need(!!a.text && GA4_MEASUREMENT_ID.test(a.text), `Text "${a.text ?? ""}" should be the stream's measurement ID, like G-ABC123`);
      break;
    case "Ads conversion action":
    case "Ads campaign":
      need(!!id && DIGITS.test(id), `Resource identifier "${id ?? ""}" should be the Google Ads ID, a number`);
      need(!!a.text, "Text should hold the name Google Ads shows");
      break;
    case "Vercel project":
      need(!!id && VERCEL_PROJECT_ID.test(id), `Resource identifier "${id ?? ""}" should be the Vercel project ID (prj_…)`);
      need(!!a.url && VERCEL_PROJECT_URL.test(a.url), `URL "${a.url ?? ""}" should be https://vercel.com/<team>/<project>`);
      // bde-dither-on-hub D6: a site the hub took over keeps its old project's counts up to the move.
      if (a.retired) need(!!a.retiredOn, "Readiness is Retired, so Retired on needs the project's last day serving the site");
      break;
    case "Tracked download":
      need(!!id && DOWNLOAD_PATH.test(id), `Resource identifier "${id ?? ""}" should be the download's full path, like /downloaded/screen-dither`);
      break;
    case "Tracked event":
      need(!!id && EVENT_NAME.test(id), `Resource identifier "${id ?? ""}" should be the event name, like png_downloaded`);
      break;
    case "Site admin":
      need(!!a.url && WEB_URL.test(a.url), `URL "${a.url ?? ""}" should be the admin page's address`);
      break;
    case "Hosting":
      need(!!a.url && WEB_URL.test(a.url), `URL "${a.url ?? ""}" should be the hosting dashboard's address`);
      need(
        (HOSTING_PROVIDERS as readonly string[]).includes(a.provider ?? ""),
        `Provider "${a.provider ?? ""}" isn't one the Links card knows (${HOSTING_PROVIDERS.join(", ")})`,
      );
      break;
    case "Hub route":
      need(!!id && HUB_ROUTE.test(id), `Resource identifier "${id ?? ""}" should be the route's path, like /etsy-listing-kit`);
      break;
    case "Success event":
      need(!!id && GA4_EVENT_NAME.test(id), `Resource identifier "${id ?? ""}" should be the GA4 event name, like waitlist_join`);
      break;
    case "Repository": {
      const m = id ? REPOSITORY.exec(id) : null;
      need(!!m, `Resource identifier "${id ?? ""}" should be owner/repo`);
      if (m) need(m[1] === GITHUB_OWNER, `the repo should be under ${GITHUB_OWNER}, not ${m[1]}`);
      break;
    }
  }
  return out;
}

/** Rules across one experiment's rows. Returns problems. */
function checkExperiment(exp: ExperimentFacts): string[] {
  const where = `${EXPERIMENTS_DB} row "${exp.name}" (repo = "${exp.slug}")`;
  const out: string[] = [];
  const rows = (use: HubUse, retired?: boolean) =>
    exp.assets.filter((a) => a.hubUse === use && (retired === undefined || a.retired === retired));

  const atMostOne: [HubUse, boolean | undefined, string][] = [
    ["Search Console property", false, "current Search Console property"],
    ["Search Console property", true, "retired Search Console property"],
    ["GA4 property", undefined, "GA4 property"],
    ["GA4 mirror property", false, "live GA4 mirror property"],
    ["Vercel project", undefined, "Vercel project"],
    ["Tracked event", undefined, "Tracked event"],
    ["Ads conversion action", undefined, "Ads conversion action"],
    ["Site admin", undefined, "Site admin"],
    ["Repository", undefined, "Repository"],
    ["Success event", undefined, "Success event"],
  ];
  for (const [use, retired, label] of atMostOne) {
    const found = rows(use, retired);
    if (found.length > 1) {
      out.push(
        `${where}: ${found.length} ${label} rows in ${ASSETS_DB} (${found.map((a) => `"${a.row}"`).join(", ")}); the hub reads one.`,
      );
    }
  }
  const hosting = rows("Hosting");
  for (const provider of HOSTING_PROVIDERS) {
    if (hosting.filter((a) => a.provider === provider).length > 1) {
      out.push(`${where}: more than one ${provider} Hosting row in ${ASSETS_DB}; the Links card shows one.`);
    }
  }
  if (rows("Search Console property", true).length > 0 && rows("Search Console property", false).length === 0) {
    out.push(`${where}: has a retired Search Console property but no current one.`);
  }
  const vercelReads = [...rows("Tracked download"), ...rows("Tracked event")];
  if (vercelReads.length > 0 && rows("Vercel project").length === 0) {
    out.push(`${where}: has tracked downloads or events but no Vercel project row to read them from.`);
  }
  const folders = new Set(
    rows("Tracked download")
      .map((a) => DOWNLOAD_PATH.exec(a.identifier ?? "")?.[1])
      .filter(Boolean),
  );
  if (folders.size > 1) {
    out.push(`${where}: tracked downloads sit under ${folders.size} folders (${[...folders].join(", ")}); the readout reads one folder.`);
  }
  if (exp.day0 !== undefined && !ISO_DAY.test(exp.day0)) out.push(`${where}: Day 0 "${exp.day0}" isn't a date.`);
  if (exp.checkpoints.length > 0 && !exp.day0) {
    out.push(`${where}: has checkpoints in ${CHECKPOINTS_DB} but no Day 0 to count them from.`);
  }
  for (const u of exp.keyUrls) {
    if (!WEB_URL.test(u)) out.push(`${where}: Key URLs line "${u}" isn't a web address.`);
  }
  return out;
}

// --- parse ----------------------------------------------------------------------------

/** Notion rows → registry. Throws `RegistryFormatError` listing every row it can't use. */
export function parseRegistry(raw: RawRegistry): Registry {
  const problems: string[] = [];
  const experiments: Record<string, ExperimentFacts> = {};
  const slugByPage = new Map<string, string>();
  const seen = new Map<string, number>();

  for (const page of raw.experiments) {
    const p = page.properties ?? {};
    const slug = plain(p["repo"]) || plain(p["Slug"]);
    if (!slug) continue;
    seen.set(slug, (seen.get(slug) ?? 0) + 1);
    slugByPage.set(normalizeId(page.id), slug);
    experiments[slug] = {
      slug,
      name: plain(p["Name"]) || slug,
      public: p["Public"]?.checkbox === true,
      ...(dateStart(p["Day 0"]) ? { day0: dateStart(p["Day 0"]) } : {}),
      keyUrls: plain(p["Key URLs"])
        .split("\n")
        .map((l) => l.trim())
        .filter(Boolean),
      keywordFamily: multiNames(p["Keyword family"]),
      checkpoints: [],
      assets: [],
    };
  }
  for (const [slug, count] of seen) {
    if (count > 1) problems.push(`${count} rows in the ${EXPERIMENTS_DB} have repo = "${slug}"; slugs must be unique.`);
  }

  for (const page of raw.assets) {
    const p = page.properties ?? {};
    const hubUse = selectName(p["Hub use"]);
    if (!hubUse) continue;
    const row = plain(p["Name"]) || page.id;
    if (!(HUB_USES as readonly string[]).includes(hubUse)) {
      problems.push(`${ASSETS_DB} row "${row}": Hub use "${hubUse}" isn't one the hub reads.`);
      continue;
    }
    const a: RegistryAsset = {
      row,
      hubUse: hubUse as HubUse,
      identifier: optional(plain(p["Resource identifier"])),
      url: urlValue(p["URL"]),
      provider: optional(plain(p["Provider"])),
      text: optional(plain(p["Text"])),
      retired: selectName(p["Readiness"]) === "Retired",
      retiredOn: dateStart(p["Retired on"]),
    };
    // Keep only what the hub reads for this Hub use. Assets is private, and the
    // snapshot of this registry is checked in (design Risks).
    const keep = READS[a.hubUse];
    for (const key of Object.keys(a) as (keyof RegistryAsset)[]) {
      if (a[key] === undefined || !(key === "row" || key === "hubUse" || key === "retired" || keep.includes(key))) delete a[key];
    }
    problems.push(...checkAsset(a));
    const slugs = relationIds(p["Product"])
      .map((id) => slugByPage.get(id))
      .filter((s): s is string => !!s);
    if (slugs.length === 0) {
      problems.push(`${ASSETS_DB} row "${row}": Hub use is set, but Product links to no ${EXPERIMENTS_DB} row with a repo slug.`);
    }
    for (const slug of slugs) experiments[slug].assets.push(a);
  }

  for (const page of raw.checkpoints) {
    const p = page.properties ?? {};
    const name = plain(p["Name"]);
    const day = dateStart(p["Date"]);
    if (!name || !day) {
      problems.push(`${CHECKPOINTS_DB} row "${name || page.id}": needs a Name and a Date.`);
      continue;
    }
    const slugs = relationIds(p["Experiment"])
      .map((id) => slugByPage.get(id))
      .filter((s): s is string => !!s);
    if (slugs.length === 0) {
      problems.push(`${CHECKPOINTS_DB} row "${name}": Experiment links to no ${EXPERIMENTS_DB} row with a repo slug.`);
    }
    for (const slug of slugs) experiments[slug].checkpoints.push({ name, date: day.slice(0, 10) });
  }

  for (const exp of Object.values(experiments)) {
    exp.checkpoints.sort((a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name));
    // Notion returns rows in no fixed order, and rows created together share a
    // timestamp; sort so the snapshot and the readout's columns are stable.
    exp.assets.sort((a, b) => a.hubUse.localeCompare(b.hubUse) || (a.identifier ?? a.row).localeCompare(b.identifier ?? b.row));
    problems.push(...checkExperiment(exp));
  }

  if (problems.length > 0) throw new RegistryFormatError(problems);
  return { experiments };
}

// --- adapters -------------------------------------------------------------------------

const of = (exp: ExperimentFacts, use: HubUse) => exp.assets.filter((a) => a.hubUse === use);

/** The organic readout's view: experiments with a Search Console, GA4 or Vercel row. */
export function toOrganic(reg: Registry): Record<string, OrganicExperiment> {
  const out: Record<string, OrganicExperiment> = {};
  for (const exp of Object.values(reg.experiments)) {
    const sc = of(exp, "Search Console property");
    const current = sc.find((a) => !a.retired);
    const previous = sc.find((a) => a.retired);
    const ga4 = of(exp, "GA4 property")[0];
    const project = of(exp, "Vercel project")[0];
    if (!current && !ga4 && !project) continue;

    const o: OrganicExperiment = {
      searchConsole: current
        ? {
            site: current.identifier!,
            ...(previous
              ? {
                  previous: {
                    site: previous.identifier!,
                    through: previous.retiredOn!.slice(0, 10),
                    ...(previous.text ? { stored: parseStoredReading(previous.text)! } : {}),
                  },
                }
              : {}),
          }
        : null,
    };
    if (exp.day0) o.day0 = exp.day0.slice(0, 10);
    if (exp.checkpoints.length > 0) o.checkpoints = exp.checkpoints;
    if (exp.keyUrls.length > 0) o.keyUrls = exp.keyUrls;
    if (exp.keywordFamily.length > 0) o.keywordFamily = exp.keywordFamily;
    if (ga4) o.ga4 = { propertyId: ga4.identifier! };
    if (project) o.vercel = vercelSource(exp, project);
    if (exp.checkpoints.length > 0) o.columns = columns(o);
    out[exp.slug] = o;
  }
  return out;
}

function vercelSource(exp: ExperimentFacts, project: RegistryAsset): VercelSource {
  const base = project.url!.replace(/\/$/, "");
  const source: VercelSource = {
    teamId: VERCEL_TEAM_ID,
    projectId: project.identifier!,
    projectName: VERCEL_PROJECT_URL.exec(project.url!)![1],
    dashboard: `${base}/analytics`,
  };
  const downloads = of(exp, "Tracked download").map((a) => DOWNLOAD_PATH.exec(a.identifier!)!);
  if (downloads.length > 0) {
    source.excludePathPrefix = downloads[0][1];
    source.downloads = downloads.map((m) => m[2]);
  }
  const event = of(exp, "Tracked event")[0];
  if (event) source.customEvent = event.identifier!;
  if (project.retired) source.through = project.retiredOn!.slice(0, 10);
  return source;
}

/** Checkpoint-table columns follow from the sources an experiment has (design D1). */
function columns(o: OrganicExperiment): ColumnKey[] {
  const cols: ColumnKey[] = [];
  if (o.searchConsole) cols.push("sc.impressions", "sc.clicks", "sc.position", "index.verdict");
  if (o.ga4) cols.push("ga4.sessions");
  if (o.vercel) {
    cols.push("vercel.pageviews");
    for (const d of o.vercel.downloads ?? []) cols.push(`vercel.download:${d}`);
  }
  return cols;
}

/** The Ads service's view: experiments with an Ads conversion action row. */
export function toAds(reg: Registry): Record<string, ExperimentAds> {
  const out: Record<string, ExperimentAds> = {};
  for (const exp of Object.values(reg.experiments)) {
    const action = of(exp, "Ads conversion action")[0];
    if (action) out[exp.slug] = { conversionActionId: action.identifier!, conversionActionName: action.text! };
  }
  return out;
}

/** The Links card's extras: hosting, site admin, repo and Ads campaign rows. */
export function toLinkExtras(reg: Registry): Record<string, PropertyLinkExtras> {
  const out: Record<string, PropertyLinkExtras> = {};
  for (const exp of Object.values(reg.experiments)) {
    const e: PropertyLinkExtras = {};
    for (const h of of(exp, "Hosting")) {
      if (h.provider === "Vercel") e.vercelProject = VERCEL_PROJECT_URL.exec(h.url!)?.[1] ?? h.url;
      if (h.provider === "IONOS") e.ionos = true;
    }
    const admin = of(exp, "Site admin")[0];
    if (admin) e.wordpress = new URL("/", admin.url!).toString();
    const repo = of(exp, "Repository")[0];
    if (repo) e.repo = REPOSITORY.exec(repo.identifier!)![2];
    const campaigns: AdsCampaign[] = of(exp, "Ads campaign")
      .map((a) => ({ id: a.identifier!, name: a.text! }))
      .sort((a, b) => a.name.localeCompare(b.name));
    if (campaigns.length > 0) e.campaigns = campaigns;
    const mirror = of(exp, "GA4 mirror property").find((a) => !a.retired);
    if (mirror) e.ga4Mirror = mirror.identifier;
    if (Object.keys(e).length > 0) out[exp.slug] = e;
  }
  return out;
}
