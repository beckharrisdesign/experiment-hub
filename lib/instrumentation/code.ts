/**
 * What the code wires, read from the experiments' own exports (design D9),
 * so the collector's levels follow the code rather than a list typed here.
 * An experiment joins by exporting `SLUG` and `EVENTS` from
 * `lib/<slug>/analytics.ts`, and is added below. An experiment that lives
 * off the hub keeps its list in an `analytics-events.json` beside the code
 * that fires the events (Dither, Best Day Ever's landing page, Peace Love &
 * Compost's WordPress plugin). JSON, not TypeScript, so this import never
 * loads an app's own tsconfig (Dither's extends Astro's, which CI lacks).
 *
 * Seed Organizer is a separate app with no `EVENTS` export, so it isn't
 * listed: its level stops below 1 until it has one.
 */
import * as etsyListingKit from "../etsy-listing-kit/analytics";
import * as estateSalePlanner from "../estate-sale-planner/analytics";
import * as landingZone from "../landing-zone/analytics";
import dither from "../../experiments/image-dithering/prototype/src/lib/analytics-events.json";
import bestDayEver from "../../experiments/best-day-ever/landing/analytics-events.json";
import peaceLoveAndCompost from "../../sites/peaceloveandcompost/plc-site-fixes/analytics-events.json";
import { ADS_CONVERSION_WAITLIST } from "../landing-zone/waitlist";
import type { ExperimentCode } from "./model";

export const EXPERIMENT_CODE: readonly ExperimentCode[] = [
  {
    slug: etsyListingKit.SLUG,
    events: etsyListingKit.EVENTS,
    gatedConversions: [etsyListingKit.ADS_CONVERSION_PURCHASE, etsyListingKit.ADS_CONVERSION_CHECKOUT_STARTED],
  },
  { slug: landingZone.SLUG, events: landingZone.EVENTS, gatedConversions: [ADS_CONVERSION_WAITLIST] },
  { slug: estateSalePlanner.SLUG, events: estateSalePlanner.EVENTS, gatedConversions: [] },
  { slug: bestDayEver.slug, events: bestDayEver.events, gatedConversions: [] },
  { slug: dither.slug, events: dither.events, gatedConversions: [] },
  { slug: peaceLoveAndCompost.slug, events: peaceLoveAndCompost.events, gatedConversions: [] },
];
