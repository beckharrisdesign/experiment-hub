/**
 * Who sent an event (instrument-from-day-one, design D11).
 *
 * A copy of the hub's `lib/analytics/traffic.ts`: this app is not a workspace
 * member, and a shared package waits until a second app needs it. Keep the
 * two in step.
 *
 * Label, don't block: every visit is classed `visitor`, `internal` or `dev`,
 * and the class rides on every Analytics event. The one thing held back is a
 * Google Ads conversion from anyone but a visitor (see `sendAdsConversion` in
 * ./analytics), because Ads can't un-count one.
 */
import { CANONICAL_SITE_URL } from "./site-url";

export type TrafficType = "visitor" | "internal" | "dev";

/**
 * Set on sign-in for the accounts in NEXT_PUBLIC_INTERNAL_USER_IDS. Host-only:
 * this app's domains don't share a parent with the hub's cookie.
 */
export const TRAFFIC_COOKIE = "bhd_traffic";
export const TRAFFIC_COOKIE_VALUE = "internal";
/** 400 days, Chrome's cap on a cookie's lifetime. */
export const TRAFFIC_COOKIE_MAX_AGE = 400 * 24 * 60 * 60;

/** sessionStorage key that remembers a `?as=` switch for the tab. */
export const AS_SESSION_KEY = "bhd_traffic_as";

export type AsSwitch = "visitor" | "me";

/** `?as=visitor` or `?as=me`, or null for anything else. */
export function asSwitch(search: string): AsSwitch | null {
  const value = new URLSearchParams(search).get("as");
  return value === "visitor" || value === "me" ? value : null;
}

function hasTrafficCookie(cookie: string): boolean {
  return cookie
    .split(";")
    .some((part) => part.trim() === `${TRAFFIC_COOKIE}=${TRAFFIC_COOKIE_VALUE}`);
}

export interface TrafficInputs {
  isProduction: boolean;
  search: string;
  cookie: string;
  sessionValue: string | null;
}

/** Dev first, then the URL switch, then the cookie, then visitor. */
export function classifyTraffic({ isProduction, search, cookie, sessionValue }: TrafficInputs): TrafficType {
  if (!isProduction) return "dev";
  const chosen = asSwitch(search) ?? (sessionValue === "visitor" || sessionValue === "me" ? sessionValue : null);
  if (chosen === "visitor") return "visitor";
  if (chosen === "me") return "internal";
  return hasTrafficCookie(cookie) ? "internal" : "visitor";
}

const CANONICAL_HOST = new URL(CANONICAL_SITE_URL).hostname;

/**
 * The production deploy. Vercel builds this app itself and exposes
 * NEXT_PUBLIC_VERCEL_ENV, which decides whenever it is set: a preview stays a
 * preview even on the custom domain. Only a deploy built without it falls
 * back to the hostname, so live sign-ups never go quiet in Ads.
 */
export function isProductionDeploy(hostname?: string): boolean {
  const env = process.env.NEXT_PUBLIC_VERCEL_ENV;
  if (env) return env === "production";
  return hostname === CANONICAL_HOST;
}

/** This tab's class, from the browser. */
export function currentTrafficType(): TrafficType {
  if (typeof window === "undefined") return isProductionDeploy() ? "visitor" : "dev";
  const search = window.location?.search ?? "";
  let sessionValue: string | null = null;
  try {
    const chosen = asSwitch(search);
    if (chosen) window.sessionStorage.setItem(AS_SESSION_KEY, chosen);
    sessionValue = window.sessionStorage.getItem(AS_SESSION_KEY);
  } catch {
    // Storage can be blocked; the URL and the cookie still decide.
  }
  return classifyTraffic({
    isProduction: isProductionDeploy(window.location?.hostname),
    search,
    cookie: typeof document === "undefined" ? "" : document.cookie,
    sessionValue,
  });
}

/** The `set` payload for a class. */
export function trafficLabel(traffic: TrafficType): Record<string, string> {
  return { traffic_type: traffic };
}

/**
 * The `debug_mode` parameter for a class, which puts internal and dev hits in
 * DebugView (design D6). It goes on the Analytics `config` and on each event,
 * never on `set`: Analytics ignores it there (the hub found this on
 * 2026-12-05, PR 740). GA4 treats any `debug_mode` value as on, so a visitor
 * gets none at all.
 */
export function debugParams(traffic: TrafficType): { debug_mode?: true } {
  return traffic === "visitor" ? {} : { debug_mode: true };
}

/** NEXT_PUBLIC_INTERNAL_USER_IDS: comma-separated Supabase user ids. */
export function internalUserIds(raw: string | undefined = process.env.NEXT_PUBLIC_INTERNAL_USER_IDS): Set<string> {
  return new Set(
    (raw ?? "")
      .split(",")
      .map((id) => id.trim())
      .filter(Boolean),
  );
}

/**
 * Mark this browser as Katy's when one of her accounts signs in, and relabel
 * the open tab so the rest of this visit counts as hers too.
 */
export function markInternalIfListed(userId: string | null | undefined): boolean {
  if (!userId || typeof document === "undefined") return false;
  if (!internalUserIds().has(userId)) return false;
  const secure = window.location?.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${TRAFFIC_COOKIE}=${TRAFFIC_COOKIE_VALUE}; Path=/; Max-Age=${TRAFFIC_COOKIE_MAX_AGE}; SameSite=Lax${secure}`;
  const gtag = (globalThis as { gtag?: (...args: unknown[]) => void }).gtag;
  if (typeof gtag === "function") gtag("set", trafficLabel(currentTrafficType()));
  return true;
}
