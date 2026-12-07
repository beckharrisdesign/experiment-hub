/**
 * Who sent an event (instrument-from-day-one, traffic-classification).
 *
 * Label, don't block: every visit is classed `visitor`, `internal` or `dev`,
 * and the class rides on every Analytics event. Readouts decide what to
 * count. The one thing held back is a Google Ads conversion from anyone but a
 * visitor, because Ads can't un-count one (see `sendAdsConversion` in ./ga).
 */

export type TrafficType = "visitor" | "internal" | "dev";

export const TRAFFIC_TYPES: readonly TrafficType[] = ["visitor", "internal", "dev"];

/**
 * A class sent by a browser (a checkout form, say), allow-listed. Anything
 * else is null, which readouts count as unlabelled, never as visitor.
 */
export function parseTrafficType(value: unknown): TrafficType | null {
  return typeof value === "string" && (TRAFFIC_TYPES as readonly string[]).includes(value)
    ? (value as TrafficType)
    : null;
}

/**
 * Set by the admin login route (design D1) on `.beckharrisdesign.com`, so one
 * sign-in marks the browser for every experiment on the domain. Readable by
 * scripts on purpose: it carries no secret, and setting it by hand only hides
 * your own visits.
 */
export const TRAFFIC_COOKIE = "bhd_traffic";
export const TRAFFIC_COOKIE_VALUE = "internal";
/** 400 days, Chrome's cap on a cookie's lifetime. */
export const TRAFFIC_COOKIE_MAX_AGE = 400 * 24 * 60 * 60;
/** The parent domain the cookie is shared across. */
export const TRAFFIC_COOKIE_DOMAIN = "beckharrisdesign.com";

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
  /** True only on the production deploy (design D4). */
  isProduction: boolean;
  /** `location.search`. */
  search: string;
  /** `document.cookie`. */
  cookie: string;
  /** What this tab remembered from an earlier `?as=`. */
  sessionValue: string | null;
}

/** Design D3: dev first, then the URL switch, then the cookie, then visitor. */
export function classifyTraffic({ isProduction, search, cookie, sessionValue }: TrafficInputs): TrafficType {
  if (!isProduction) return "dev";
  const chosen = asSwitch(search) ?? (sessionValue === "visitor" || sessionValue === "me" ? sessionValue : null);
  if (chosen === "visitor") return "visitor";
  if (chosen === "me") return "internal";
  return hasTrafficCookie(cookie) ? "internal" : "visitor";
}

/**
 * The deploy this bundle was built for: `production`, `preview` or
 * `development`. next.config.js inlines it from Vercel's VERCEL_ENV at build.
 */
export function deployEnv(): string | undefined {
  return deployEnvOverride ?? process.env.NEXT_PUBLIC_VERCEL_ENV;
}

/**
 * The standalone tag on a static site can't read the build's VERCEL_ENV, so
 * it decides from the host and sets it here (bde-dither-on-hub D3). Null
 * restores the build's value.
 */
let deployEnvOverride: string | null = null;

export function setDeployEnv(env: string | null) {
  deployEnvOverride = env;
}

/**
 * Design D4: the production property only on the production deploy, the
 * Labs (dev) property everywhere else, and no tag at all off production when
 * there is no dev property.
 */
export function measurementIdFor(
  vercelEnv: string | undefined,
  ids: { production?: string; dev?: string },
): string | undefined {
  return vercelEnv === "production" ? ids.production : ids.dev || undefined;
}

/**
 * This tab's class, from the browser. Remembers a `?as=` switch in
 * sessionStorage, so it lasts until the tab closes or the other switch is used.
 */
export function currentTrafficType(): TrafficType {
  if (typeof window === "undefined") return deployEnv() === "production" ? "visitor" : "dev";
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
    isProduction: deployEnv() === "production",
    search,
    cookie: typeof document === "undefined" ? "" : document.cookie,
    sessionValue,
  });
}
