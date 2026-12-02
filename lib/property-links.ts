/**
 * The edit-mode Links panel's data (openspec/changes/experiment-property-links).
 *
 * One builder per service turns a property's identifier into the URL that
 * opens that property itself, not the service's home page or an account
 * picker (design Decision 2). `resolvePropertyLinks` gathers an experiment's
 * links from the experiment registry, which lives in Notion since
 * notion-only-registry: `linkSources(registry)` turns the loaded registry
 * into the three inputs it reads.
 *
 * Only the experiment page's edit-mode branch calls this, so none of it
 * reaches a public page (spec: visitors never see it).
 */
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import type { OrganicExperiment } from "./organic/registry";
import { GITHUB_OWNER, toAds, toLinkExtras, toOrganic, type Registry } from "./registry/model";

export type LinkGroupName = "Site" | "Search" | "Analytics" | "Ads" | "Hosting & admin";

/** The panel's fixed group order; empty groups are dropped. */
export const GROUP_ORDER: readonly LinkGroupName[] = ["Site", "Search", "Analytics", "Ads", "Hosting & admin"];

export interface PropertyLink {
  /** The service, e.g. "Search Console". */
  label: string;
  /** The property's name or ID, shown in monospace beside the label. */
  detail: string;
  href: string;
  /** Marks a property the site has moved away from. */
  badge?: "previous";
}

export interface PropertyLinkGroup {
  group: LinkGroupName;
  links: PropertyLink[];
}

/** Google Ads account 671-160-6591. `ocid` selects it and skips the account picker. */
export const ADS_ACCOUNT = "671-160-6591";
const ADS_OCID = "917273027";
const VERCEL_TEAM_SLUG = "katy-beckharrisdes-projects";

export const searchConsoleUrl = (site: string) =>
  `https://search.google.com/search-console?resource_id=${encodeURIComponent(site)}`;
export const ga4Url = (propertyId: string) =>
  `https://analytics.google.com/analytics/web/#/p${propertyId}/reports/intelligenthome`;
export const adsAccountUrl = () => `https://ads.google.com/aw/campaigns?ocid=${ADS_OCID}`;
export const adsCampaignUrl = (campaignId: string) =>
  `https://ads.google.com/aw/overview?ocid=${ADS_OCID}&campaignId=${campaignId}`;
export const vercelProjectUrl = (project: string) => `https://vercel.com/${VERCEL_TEAM_SLUG}/${project}`;
export const wpAdminUrl = (site: string) => new URL("/wp-admin/", site).toString();
/** The IONOS control panel's front door. The contract URL would put its ID in a public repo. */
export const IONOS_URL = "https://my.ionos.com/";
export const repoUrl = (repo: string) => `https://github.com/${GITHUB_OWNER}/${repo}`;

/** Site admin, hosting, repo, and Ads campaigns from before plan files (`toLinkExtras`). */
export interface PropertyLinkExtras {
  /** The WordPress site's origin; links its `/wp-admin/`. */
  wordpress?: string;
  /** Hosted on IONOS. */
  ionos?: boolean;
  /** Repo name under beckharrisdesign. */
  repo?: string;
  /** Vercel project page, for sites without Web Analytics in the readout registry. */
  vercelProject?: string;
  /** Campaigns made before the Ads service wrote IDs into plan files. */
  campaigns?: readonly AdsCampaign[];
}

export interface AdsCampaign {
  id: string;
  name: string;
}

/** The code copy the parity test checks Notion against; task 3.7 removes it. */
export const PROPERTY_LINK_EXTRAS: Record<string, PropertyLinkExtras> = {
  "simple-seed-organizer": {
    vercelProject: "simple-seed-organizer",
    // Read from the Ads API, 2026-12-02.
    campaigns: [{ id: "23959912764", name: "SSO-validation-phase1" }],
  },
  "etsy-listing-kit": {
    campaigns: [{ id: "24091208777", name: "etsy-listing-kit-test1" }],
  },
  "peace-love-and-compost": { wordpress: "https://peaceloveandcompost.com/", ionos: true },
  mvds: { repo: "mvds" },
};

/** A URL without its protocol and trailing slash, for the detail column. */
function displayUrl(url: string): string {
  return url.replace(/^https?:\/\//, "").replace(/\/$/, "");
}

/** A Search Console property as Search Console names it: domain properties keep `sc-domain:`. */
function displayProperty(site: string): string {
  return site.startsWith("sc-domain:") ? site : displayUrl(site);
}

export interface LinkSources {
  organic: Record<string, OrganicExperiment>;
  extras: Record<string, PropertyLinkExtras>;
  ads: Record<string, unknown>;
}

/** The loaded registry, as the three inputs the resolver reads. */
export function linkSources(registry: Registry): LinkSources {
  return { organic: toOrganic(registry), extras: toLinkExtras(registry), ads: toAds(registry) };
}

export interface ResolveOptions extends LinkSources {
  /** The Notion row's `URL`; the first key URL stands in when it's empty. */
  notionUrl?: string;
  /** Runs read from `experiments/<slug>/ads/*.json` (see `readAdsRuns`). */
  adsRuns?: readonly AdsCampaign[];
}

export function resolvePropertyLinks(slug: string, options: ResolveOptions): PropertyLinkGroup[] {
  const organic = options.organic[slug];
  const extras = options.extras[slug] ?? {};
  const hasAds = slug in options.ads;
  const byGroup = new Map<LinkGroupName, PropertyLink[]>();
  const add = (group: LinkGroupName, link: PropertyLink) => byGroup.set(group, [...(byGroup.get(group) ?? []), link]);

  const live = options.notionUrl?.trim() || organic?.keyUrls?.[0];
  if (live) add("Site", { label: "Live site", detail: displayUrl(live), href: live });

  const sc = organic?.searchConsole;
  if (sc) {
    add("Search", { label: "Search Console", detail: displayProperty(sc.site), href: searchConsoleUrl(sc.site) });
    if (sc.previous) {
      add("Search", {
        label: "Search Console",
        detail: displayProperty(sc.previous.site),
        href: searchConsoleUrl(sc.previous.site),
        badge: "previous",
      });
    }
  }

  if (organic?.ga4) {
    const id = organic.ga4.propertyId;
    add("Analytics", { label: "Google Analytics", detail: `GA4 · ${id}`, href: ga4Url(id) });
  }
  if (organic?.vercel) {
    add("Analytics", {
      label: "Vercel Web Analytics",
      detail: organic.vercel.projectName,
      href: organic.vercel.dashboard,
    });
  }

  // A run can have both an Assets row and a plan file; link it once.
  const campaigns = [...(extras.campaigns ?? []), ...(options.adsRuns ?? [])].filter(
    (c, i, all) => all.findIndex((d) => d.id === c.id) === i,
  );
  for (const c of campaigns) add("Ads", { label: "Google Ads", detail: c.name, href: adsCampaignUrl(c.id) });
  if (campaigns.length === 0 && hasAds) {
    add("Ads", { label: "Google Ads", detail: `Account ${ADS_ACCOUNT}`, href: adsAccountUrl() });
  }

  if (extras.vercelProject) {
    add("Hosting & admin", {
      label: "Vercel",
      detail: extras.vercelProject,
      href: vercelProjectUrl(extras.vercelProject),
    });
  }
  if (extras.wordpress) {
    const href = wpAdminUrl(extras.wordpress);
    add("Hosting & admin", { label: "WordPress admin", detail: displayUrl(href), href });
  }
  if (extras.ionos) add("Hosting & admin", { label: "IONOS", detail: "IONOS hosting", href: IONOS_URL });
  if (extras.repo) {
    add("Hosting & admin", { label: "GitHub", detail: `${GITHUB_OWNER}/${extras.repo}`, href: repoUrl(extras.repo) });
  }

  return GROUP_ORDER.filter((g) => byGroup.has(g)).map((group) => ({ group, links: byGroup.get(group) ?? [] }));
}

/**
 * The experiment's Ads runs that exist as campaigns: every
 * `experiments/<slug>/ads/<run>.json` with a `campaignId`. Drafts and missing
 * folders give nothing. next.config traces these files into the deploy.
 */
export async function readAdsRuns(slug: string, root = process.cwd()): Promise<AdsCampaign[]> {
  const dir = join(root, "experiments", slug, "ads");
  let files: string[];
  try {
    files = (await readdir(dir)).filter((f) => f.endsWith(".json")).sort();
  } catch {
    return [];
  }
  const runs: AdsCampaign[] = [];
  for (const file of files) {
    try {
      const plan = JSON.parse(await readFile(join(dir, file), "utf8")) as { campaignId?: unknown };
      if (typeof plan.campaignId === "string" && plan.campaignId) {
        runs.push({ id: plan.campaignId, name: `${slug}-${file.replace(/\.json$/, "")}` });
      }
    } catch {
      // An unreadable plan gives no link rather than breaking the page.
    }
  }
  return runs;
}
