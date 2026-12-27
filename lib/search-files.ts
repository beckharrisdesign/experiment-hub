/**
 * The files search engines read at the root of an experiment's own address:
 * /sitemap.xml and /robots.txt. Each Search Console property is one of those
 * addresses (lib/own-hosts.ts), so each gets its own pair.
 *
 * A sitemap lists only the pages meant for search, which for every experiment
 * so far is its front door (and the listing kit's photo-size guide): the listing kit's per-listing checks and orders,
 * and the planner's screens of one phone's own sales, are not.
 *
 * Best Day Ever is a static site, so its pair are plain files in
 * experiments/best-day-ever/landing that its build copies.
 */
import { ELK_HOST, ESP_HOST, isSearchReady } from "./own-hosts";
import { PLC_NEWS_HOST } from "./plc-newsletter/config";
import { PHOTO_SIZE_PAGE_OPEN } from "./etsy-listing-kit/config";

interface SearchFiles {
  /** Where the sitemap is served: the root of the host, which the robots.txt names. */
  sitemap: string;
  pages: readonly string[];
  /** Not ready (OWN_HOSTS' searchReady): no sitemap, and robots.txt names none. */
  ready: boolean;
}

/**
 * The listing kit's pages for search: its front door, and the photo-size page
 * while it is open (elk-photo-size-page; PHOTO_SIZE_PAGE_OPEN in its config).
 */
export function elkSearchPages(photoSizeOpen: boolean): string[] {
  return [`https://${ELK_HOST}/`, ...(photoSizeOpen ? [`https://${ELK_HOST}/etsy-photo-size`] : [])];
}

export const ELK_SEARCH: SearchFiles = {
  sitemap: `https://${ELK_HOST}/sitemap.xml`,
  pages: elkSearchPages(PHOTO_SIZE_PAGE_OPEN),
  ready: isSearchReady(ELK_HOST),
};

export const ESP_SEARCH: SearchFiles = {
  sitemap: `https://${ESP_HOST}/sitemap.xml`,
  // The planner's canonical address (app/estate-sale-planner/layout.tsx).
  pages: [`https://${ESP_HOST}/estate-sale-planner`],
  ready: isSearchReady(ESP_HOST),
};

/** The newsletter signup has no page meant for search (lib/own-hosts.ts). */
export const PLC_NEWS_SEARCH: SearchFiles = {
  sitemap: `https://${PLC_NEWS_HOST}/sitemap.xml`,
  pages: [],
  ready: isSearchReady(PLC_NEWS_HOST),
};

/** The two files an own host serves at its root, whose own routes live under a prefix. */
export const ROOT_SEARCH_FILES = ["/sitemap.xml", "/robots.txt"] as const;

export function sitemapResponse({ pages, ready }: SearchFiles): Response {
  if (!ready) return new Response("Not found\n", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...pages.map((page) => `  <url><loc>${page}</loc></url>`),
    "</urlset>",
    "",
  ].join("\n");
  return new Response(xml, { headers: { "Content-Type": "application/xml; charset=utf-8" } });
}

export function robotsResponse({ sitemap, ready }: SearchFiles): Response {
  const body = `User-agent: *\nAllow: /\n${ready ? `\nSitemap: ${sitemap}\n` : ""}`;
  return new Response(body, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
