/**
 * Links to Peace Love & Compost, tagged so the blog's analytics can count the
 * visits the organizer sends. Every link to the blog goes through `blogUrl`.
 */

const BLOG_ORIGIN = "https://peaceloveandcompost.com";

/** Where on the organizer the link sits. */
export type BlogLinkSpot = "landing" | "footer";

export function blogUrl(path: string, spot: BlogLinkSpot): string {
  const url = new URL(path, BLOG_ORIGIN);
  url.searchParams.set("utm_source", "simple-seed");
  url.searchParams.set("utm_medium", "referral");
  url.searchParams.set("utm_campaign", spot);
  return url.toString();
}
