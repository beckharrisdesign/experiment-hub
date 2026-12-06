/**
 * Who sent an event (instrument-level-one D2): a copy of the hub's order in
 * lib/analytics/traffic.ts, since Dither is a separate app. Dev off the
 * production host, then a `?as=` switch (kept for the tab), then the hub's
 * `bhd_traffic` cookie, which Dither can read because it shares
 * `.beckharrisdesign.com`, then visitor. Dither reads the cookie and never
 * writes one. Label, don't block: nothing here stops an event.
 */

export type TrafficType = "visitor" | "internal" | "dev";

/** Set by the hub's admin sign-in on `.beckharrisdesign.com`. */
export const TRAFFIC_COOKIE = "bhd_traffic";
export const TRAFFIC_COOKIE_VALUE = "internal";
/** sessionStorage key for a `?as=` switch, the hub's name. */
export const AS_SESSION_KEY = "bhd_traffic_as";

export type AsSwitch = "visitor" | "me";

export function asSwitch(search: string): AsSwitch | null {
  const value = new URLSearchParams(search).get("as");
  return value === "visitor" || value === "me" ? value : null;
}

function hasTrafficCookie(cookie: string): boolean {
  return cookie.split(";").some((part) => part.trim() === `${TRAFFIC_COOKIE}=${TRAFFIC_COOKIE_VALUE}`);
}

export interface TrafficInputs {
  isProduction: boolean;
  search: string;
  cookie: string;
  sessionValue: string | null;
}

export function classifyTraffic({ isProduction, search, cookie, sessionValue }: TrafficInputs): TrafficType {
  if (!isProduction) return "dev";
  const chosen = asSwitch(search) ?? (sessionValue === "visitor" || sessionValue === "me" ? sessionValue : null);
  if (chosen === "visitor") return "visitor";
  if (chosen === "me") return "internal";
  return hasTrafficCookie(cookie) ? "internal" : "visitor";
}

/** This tab's class, from the browser. */
export function currentTrafficType(isProduction: boolean): TrafficType {
  const search = location.search;
  let sessionValue: string | null = null;
  try {
    const chosen = asSwitch(search);
    if (chosen) sessionStorage.setItem(AS_SESSION_KEY, chosen);
    sessionValue = sessionStorage.getItem(AS_SESSION_KEY);
  } catch {
    // Storage blocked: the URL and the cookie still decide.
  }
  return classifyTraffic({ isProduction, search, cookie: document.cookie, sessionValue });
}
