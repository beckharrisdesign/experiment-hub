import { NextRequest, NextResponse } from "next/server";
// Relative, not the "@/" alias, and deliberately so. The seed organizer app
// (experiments/simple-seed-organizer/prototype/app) is a pnpm workspace member
// whose Turbopack build infers the repo root as its workspace root and compiles
// this file along with its own. Both tsconfigs map "@/*" to "./*", so under that
// build "@/lib/pdf-auth" resolves against the seed app, where it does not exist,
// and its build fails on code it never referenced. A relative specifier resolves
// against this file instead, which is correct under either root.
import {
  PDF_SESSION_COOKIE,
  PDF_SYNC_KEY_HEADER,
  PDF_SYNC_PATH,
  isGatedPath,
  verifySession,
  verifySyncKey,
} from "./lib/pdf-auth";
import {
  DEVICE_COOKIE,
  DEVICE_PATH,
  newDeviceId,
  setDeviceCookie,
  validDeviceId,
} from "./lib/estate-sale-planner/device";
import { routeStaticSite } from "./lib/static-sites";
import { ELK_HOST, ESP_HOST, hiddenFromSearch, ownHostAddress } from "./lib/own-hosts";
import { PLC_NEWS_HOST, PLC_NEWS_PREFIX } from "./lib/plc-newsletter/config";
import { ROOT_SEARCH_FILES } from "./lib/search-files";

// Vanity hosts for the Etsy Listing Kit ad funnel — each serves /etsy-listing-kit
// at its root so ads can point at a clean URL. listingkit.beckharrisdesign.com is
// the address to use; etsy-listing-kit.vercel.app stays so ads and emails already
// out keep working. On production the labs.* pages redirect here (lib/own-hosts.ts);
// its API routes stay where they are (Stripe webhook).
const ELK_HOSTS = new Set([ELK_HOST, "etsy-listing-kit.vercel.app"]);

// Where the bot check's script and challenges live (the botid package). Vercel
// answers them on every host, so an own host must not move them.
const BOT_CHECK_PATH = "/149e9513-01fa-4fb0-aad4-566afd725d1b/";

// Estate Sale Planner's own address (ESP_HOST). Redirected to /estate-sale-planner rather than
// rewritten like ELK: the phone's id cookie, the web manifest's scope and the app's links
// all live under that path, and a page served at / would sit outside all three (a new id
// on every visit, and no home-screen install).

export async function middleware(request: NextRequest) {
  const host = request.headers.get("host") ?? request.nextUrl.host;
  const response = await route(request, host);
  // ── Experiments not ready for search: noindex on everything they answer ───
  // Whatever route() decided, redirects included (lib/own-hosts.ts, searchReady).
  if (hiddenFromSearch(request.nextUrl.pathname, host)) {
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
  }
  return response;
}

async function route(request: NextRequest, host: string): Promise<NextResponse> {
  const { pathname } = request.nextUrl;

  // ── Labs copies of experiments with their own address → that address ─────
  // First, so a labs page never answers at two addresses (lib/own-hosts.ts).
  const official = ownHostAddress(new URL(request.url), host);
  if (official) return NextResponse.redirect(official, 308);

  // ── Static sites: Best Day Ever and Dither (bde-dither-on-hub D1) ─────────
  // First, so the Dither host never reaches a hub route, gated or not. Not on the
  // planner's host: there /best-day-ever or /dither belong under the planner prefix.
  const site = host === ESP_HOST ? null : routeStaticSite(request, host);
  if (site) return site;

  // ── Trailing slash → none, as Next.js did before skipTrailingSlashRedirect ─
  // (next.config.js), which the static sites above need off.
  // The raw URL: NextURL keeps the slash apart from its pathname.
  const raw = new URL(request.url);
  if (raw.pathname.length > 1 && raw.pathname.endsWith("/")) {
    raw.pathname = raw.pathname.replace(/\/+$/, "") || "/";
    return NextResponse.redirect(raw, 308);
  }

  // ── pdf-metadata-viewer: refuse before anything else runs ─────────────────
  // The spec requires an unauthenticated request to be refused before any
  // storage, database, or third-party call, and to leave no way to tell an
  // existing document from a missing one. Both hold because this returns here,
  // identically, for every gated path — the route handler never executes, so it
  // never opens a connection and never has a chance to 404 differently.
  if (isGatedPath(pathname)) {
    // The scheduled folder sync: its key, on its one route, by POST only.
    // Anything else falls through to the session check below.
    if (
      pathname === PDF_SYNC_PATH &&
      request.method === "POST" &&
      (await verifySyncKey(
        request.headers.get(PDF_SYNC_KEY_HEADER),
        process.env.SUPABASE_SERVICE_ROLE_KEY ?? "",
      ))
    ) {
      return NextResponse.next();
    }

    const session = await verifySession(
      request.cookies.get(PDF_SESSION_COOKIE)?.value,
      process.env.PDF_SESSION_SECRET ?? "",
    );

    if (!session) {
      // Uniform for forged, expired, malformed, and absent alike.
      if (pathname.startsWith("/api/")) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }
      return NextResponse.redirect(
        new URL("/pdf-metadata-viewer/sign-in", request.url),
      );
    }

    return NextResponse.next();
  }

  // ── Etsy Listing Kit vanity host → rewrite to the funnel routes ────────────
  // The tracker's surface map is the hub's, wherever the page is served.
  if (ELK_HOSTS.has(host) &&!pathname.startsWith("/etsy-listing-kit") && pathname !== "/api/analytics/surfaces") {
    const url = request.nextUrl.clone();
    url.pathname = `/etsy-listing-kit${pathname === "/" ? "" : pathname}`;
    return NextResponse.rewrite(url);
  }

  // ── Peace Love & Compost's newsletter host → the signup pages ──────────────
  // Everything moves under the prefix, so none of the hub answers here. The
  // pages post to the full path, which is left alone (plc-newsletter-resend).
  if (
    host === PLC_NEWS_HOST &&
    pathname !== PLC_NEWS_PREFIX &&
    !pathname.startsWith(`${PLC_NEWS_PREFIX}/`) &&
    !pathname.startsWith(BOT_CHECK_PATH) &&
    pathname !== "/api/analytics/surfaces"
  ) {
    const url = request.nextUrl.clone();
    url.pathname = `${PLC_NEWS_PREFIX}${pathname === "/" ? "" : pathname}`;
    return NextResponse.rewrite(url);
  }

  // ── Estate Sale Planner's own host: its sitemap and robots.txt ─────────────
  // Crawlers read these at the root of the host, so they are served there
  // rather than redirected into the planner like everything else.
  if (host === ESP_HOST && (ROOT_SEARCH_FILES as readonly string[]).includes(pathname)) {
    const url = request.nextUrl.clone();
    url.pathname = `${DEVICE_PATH}${pathname}`;
    return NextResponse.rewrite(url);
  }

  // ── Estate Sale Planner's own host → the planner ───────────────────────────
  // 307, not 308: browsers cache a permanent redirect, and this one may change.
  if (
    host === ESP_HOST &&
    pathname !== DEVICE_PATH &&
    !pathname.startsWith(`${DEVICE_PATH}/`) &&
    pathname !== "/api/analytics/surfaces"
  ) {
    const url = request.nextUrl.clone();
    url.pathname = `${DEVICE_PATH}${pathname === "/" ? "" : pathname}`;
    return NextResponse.redirect(url, 307);
  }

  // ── Estate Sale Planner: the phone's private id (esp-server-sales D1) ─────
  // Set by the server so Safari's 7-day cap on script-written storage can't
  // clear it, and re-set on every visit so the 400 days roll. A first request
  // gets the new id on the request too, so even an API call sees it.
  if (pathname === DEVICE_PATH || pathname.startsWith(`${DEVICE_PATH}/`)) {
    const existing = request.cookies.get(DEVICE_COOKIE)?.value;
    const id = validDeviceId(existing) ? existing : newDeviceId();
    if (id !== existing) request.cookies.set(DEVICE_COOKIE, id);
    const response = NextResponse.next({ request: { headers: request.headers } });
    setDeviceCookie(response, id);
    return response;
  }

  // ── Admin area protection ──────────────────────────────────────────────────
  if (pathname.startsWith("/admin") && pathname !== "/admin/login") {
    const editCookie = request.cookies.get("hub-edit");
    const isAuthenticated =
      !!editCookie && editCookie.value === process.env.ADMIN_SECRET;

    if (!isAuthenticated) {
      return NextResponse.redirect(new URL("/admin/login", request.url));
    }

    return NextResponse.next();
  }

  // ── Legacy ?edit= URL param → cookie (kept for backwards compat) ───────────
  // Scoped to the paths the old matcher covered; the matcher itself is now
  // wider so the ELK host rewrite can see every route.
  if (
    !pathname.startsWith("/admin") &&
    !pathname.startsWith("/experiments")
  ) {
    return NextResponse.next();
  }
  const editSecret = request.nextUrl.searchParams.get("edit");

  if (editSecret) {
    if (editSecret === process.env.ADMIN_SECRET) {
      const url = request.nextUrl.clone();
      url.searchParams.delete("edit");
      const response = NextResponse.redirect(url);
      response.cookies.set("hub-edit", editSecret, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "strict",
        path: "/",
        maxAge: 60 * 60 * 8,
      });
      return response;
    }
    const url = request.nextUrl.clone();
    url.searchParams.delete("edit");
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    // Wide match (minus _next internals and files with extensions) so the ELK
    // host rewrite applies everywhere; admin/edit logic self-scopes by pathname.
    "/((?!_next/|.*\\..*).*)",
    // The static sites' files have extensions, so they are matched by name
    // (lib/static-sites.ts). Literals: Next reads this config without running it.
    "/best-day-ever/:path*",
    "/landing/best-day-ever/:path*",
    "/dither/:path*",
    // The listing kit's and planner's files too, so their labs copies redirect
    // like their pages do (lib/own-hosts.ts).
    "/etsy-listing-kit/:path*",
    "/estate-sale-planner/:path*",
    // The root files search engines read (lib/search-files.ts), so the listing
    // kit's host rewrite above serves its own. Other hosts pass them through.
    "/sitemap.xml",
    "/robots.txt",
    { source: "/((?!_next/).*)", has: [{ type: "host", value: "dither.beckharrisdesign.com" }] },
    { source: "/((?!_next/).*)", has: [{ type: "host", value: "bestdayever.beckharrisdesign.com" }] },
    // The planner's host redirects files with extensions too (/favicon.ico), so
    // nothing on it is served from outside /estate-sale-planner.
    { source: "/((?!_next/).*)", has: [{ type: "host", value: "estatesaleplanner.beckharrisdesign.com" }] },
  ],
};
