/**
 * Typed funnel analytics for Landing Zone's PDF to calendar test (design D7),
 * sent through the hub's GA helper like the Etsy Listing Kit's.
 *
 *   upload_started → events_extracted | upload_rejected | extract_failed
 *     └─ events_exported (method ics | google)
 *          └─ waitlist_join (only on a 200 from the signup API)
 *
 * Every event carries the visit's UTM fields. Properties are an allow-list, so
 * no email, filename or event text can reach GA4 by accident.
 */
import { trackEvent } from "../analytics/ga";
import { attributionFromLocation } from "../analytics/attribution";

export const EXPERIMENT_SLUG = "landing-zone";
const ATTRIBUTION_KEY = "lz_attribution";

export type FunnelEvent =
  | "upload_started"
  | "events_extracted"
  | "events_exported"
  | "waitlist_join"
  | "upload_rejected"
  | "extract_failed";

export interface FunnelProps {
  pages?: number;
  event_count?: number;
  method?: "ics" | "google";
  limit?: "type" | "size" | "pages" | "rate";
  status?: number;
  price?: number;
}

const ALLOWED: ReadonlyArray<keyof FunnelProps> = ["pages", "event_count", "method", "limit", "status", "price"];

export function track(event: FunnelEvent, props: FunnelProps = {}): void {
  const safe: Record<string, string | number> = {};
  for (const key of ALLOWED) {
    const value = props[key];
    if (typeof value === "string" || typeof value === "number") safe[key] = value;
  }
  trackEvent(event, {
    experiment_slug: EXPERIMENT_SLUG,
    ...attributionFromLocation(ATTRIBUTION_KEY),
    ...safe,
  });
}

/** The visit's ad tags, for the waitlist signup's metadata. */
export function visitAttribution(): Record<string, string | undefined> {
  return attributionFromLocation(ATTRIBUTION_KEY);
}
