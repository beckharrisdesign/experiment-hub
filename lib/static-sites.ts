/**
 * The static sites the hub serves (bde-dither-on-hub D1, D4): Best Day Ever's
 * waitlist at labs `/best-day-ever/` and on its own host, and Dither on its own host. Their builds
 * land in `public/_sites/<slug>/` at deploy time; middleware maps addresses
 * onto those files and sends each site's headers.
 *
 * Relative imports only, for the reason given at the top of middleware.ts.
 */
import { NextRequest, NextResponse } from "next/server";
import hubCsp from "./hub-csp";
import bdeSite from "../experiments/best-day-ever/landing/site.json";

export const DITHER_HOST = "dither.beckharrisdesign.com";
/** Best Day Ever's own address. labs /best-day-ever/ keeps serving it too. */
export const BDE_HOST = "bestdayever.beckharrisdesign.com";
export const BDE_PREFIX = "/best-day-ever";
const SITES_ROOT = "/_sites";

type Csp = Record<string, string[]>;

/** Best Day Ever loads Tailwind and supabase-js from CDNs and calls its Supabase project. */
export const BDE_CSP: Csp = hubCsp.extendCsp(hubCsp.HUB_CSP, {
  "script-src": ["https://cdn.tailwindcss.com", "https://cdn.jsdelivr.net"],
  "connect-src": [new URL(bdeSite.supabaseUrl).origin],
});

/** Dither runs its engine in a module worker. */
export const DITHER_CSP: Csp = hubCsp.extendCsp(hubCsp.HUB_CSP, {
  "worker-src": ["'self'"],
});

/**
 * Both builds name a page `<folder>/index.html`, so a path whose last segment
 * has no extension is a folder: `/` → `/index.html`, `/wood` and `/wood/` →
 * `/wood/index.html`. Anything else is a file and stays as it is.
 */
export function sitePath(path: string): string {
  const last = path.slice(path.lastIndexOf("/") + 1);
  if (last.includes(".")) return path;
  return `${path.replace(/\/+$/, "")}/index.html`;
}

// Plain URLs, not request.nextUrl: NextURL keeps a trailing slash apart from
// the path and puts it back when formatted, and the slash matters here.
function serve(request: NextRequest, slug: string, path: string, csp: Csp) {
  const url = new URL(request.url);
  url.pathname = `${SITES_ROOT}/${slug}${sitePath(path)}`;
  const response = NextResponse.rewrite(url);
  for (const { key, value } of hubCsp.SECURITY_HEADERS) response.headers.set(key, value);
  response.headers.set("Content-Security-Policy", hubCsp.renderCsp(csp));
  return response;
}

function redirectTo(request: NextRequest, pathname: string) {
  const url = new URL(request.url);
  url.pathname = pathname;
  return NextResponse.redirect(url, 308);
}

const under = (pathname: string, prefix: string) => pathname === prefix || pathname.startsWith(`${prefix}/`);

/** Sites served at the root of their own host. A Map, so a Host like `constructor` finds nothing. */
const HOSTED = new Map<string, { slug: string; csp: Csp }>([
  [DITHER_HOST, { slug: "image-dithering", csp: DITHER_CSP }],
  [BDE_HOST, { slug: "best-day-ever", csp: BDE_CSP }],
]);

/**
 * The response for a static-site address, or null when the request is the
 * hub's own. `host` is the request's Host header.
 */
export function routeStaticSite(request: NextRequest, host: string): NextResponse | null {
  const { pathname, search } = new URL(request.url);

  const own = HOSTED.get(host);
  if (own) {
    // The hub's tag and its surface map, which the tag fetches from its own
    // origin; and Next's own assets, which a 404 page needs.
    if (pathname === "/api/analytics/surfaces" || pathname.startsWith("/_hub/") || pathname.startsWith("/_next/")) {
      return NextResponse.next();
    }
    return serve(request, own.slug, pathname, own.csp);
  }

  // The page loads script.js by a relative path, so it needs the slash.
  if (pathname === BDE_PREFIX) return redirectTo(request, `${BDE_PREFIX}/`);
  if (pathname.startsWith(`${BDE_PREFIX}/`)) {
    return serve(request, "best-day-ever", pathname.slice(BDE_PREFIX.length), BDE_CSP);
  }
  // Its old address in the hub, a stale copy that is gone.
  if (under(pathname, "/landing/best-day-ever")) return redirectTo(request, `${BDE_PREFIX}/`);

  // Dither lives on its own host.
  if (under(pathname, "/dither")) {
    return NextResponse.redirect(`https://${DITHER_HOST}${pathname.slice("/dither".length) || "/"}${search}`, 308);
  }

  return null;
}
