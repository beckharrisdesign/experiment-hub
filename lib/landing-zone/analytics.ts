/**
 * Typed funnel analytics for Landing Zone's dates-to-calendar test (design D7),
 * sent through the hub's GA helper like the Etsy Listing Kit's.
 *
 *   upload_started → events_extracted | upload_rejected | extract_failed
 *     └─ events_exported (method ics | google)
 *          └─ waitlist_join (only on a 200 from the signup API)
 *
 * Every event carries the visit's UTM fields. Upload events also say what kind
 * the read was and how many images it held (landing-zone-screenshot-upload D8).
 * Properties are an allow-list, so no email, filename, pasted text or event
 * text can reach GA4 by accident.
 */
import { trackEvent } from "../analytics/ga";
import { attributionFromLocation } from "../analytics/attribution";
import type { LimitName, UploadKind } from "./limits";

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
  limit?: LimitName | "rate";
  kind?: UploadKind;
  image_count?: number;
  status?: number;
  price?: number;
}

const ALLOWED: ReadonlyArray<keyof FunnelProps> = [
  "pages",
  "event_count",
  "method",
  "limit",
  "status",
  "price",
  "kind",
  "image_count",
];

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
