/**
 * Dither's Analytics events, kept free of browser code so the hub's
 * instrumentation collector can import them (`lib/instrumentation/code.ts`).
 * `./analytics` sends only these names (instrument-level-one D1).
 */

export const SLUG = "image-dithering";

export const EVENTS = ["png_downloaded"] as const;

export type DitherEvent = (typeof EVENTS)[number];
