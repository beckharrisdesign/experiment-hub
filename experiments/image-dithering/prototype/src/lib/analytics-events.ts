/**
 * Dither's Analytics events (instrument-level-one D1). The list lives in
 * `analytics-events.json` so the hub's instrumentation collector can read it
 * (`lib/instrumentation/code.ts`) without loading this app's Astro tsconfig.
 * `./analytics` sends only these names.
 */
import list from "./analytics-events.json";

export type DitherEvent = "png_downloaded" | "dxf_downloaded";

export const SLUG: string = list.slug;

export const EVENTS = list.events as readonly DitherEvent[];
