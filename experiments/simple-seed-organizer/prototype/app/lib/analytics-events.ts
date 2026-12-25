/**
 * Seed Organizer's Analytics event names and its Google Ads sign-up
 * `send_to`, kept free of browser code so the hub's instrumentation collector
 * can import them (`lib/instrumentation/code.ts`). `./analytics` sends only
 * these names, so the list can't drift from what the app fires.
 */

export const SLUG = "simple-seed-organizer";

export const EVENTS = [
  "sign_up",
  "seed_added",
  "search_performed",
  "seed_opened",
  "use_first_filter_used",
  "save_error",
  "import_error",
  "blog_click",
] as const;

export type SeedOrganizerEvent = (typeof EVENTS)[number];

/** Google Ads account 671-160-6591. */
export const AW_ID = "AW-10904266222";
/** Its sign-up conversion action. */
export const ADS_CONVERSION_SIGN_UP = `${AW_ID}/dX8MCLuApMQcEO7Lx88o`;
