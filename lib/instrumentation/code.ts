/**
 * What the code wires, read from the experiments' own exports (design D9),
 * so the collector's levels follow the code rather than a list typed here.
 * An experiment joins by exporting `SLUG` and `EVENTS` from
 * `lib/<slug>/analytics.ts`, and is added below.
 *
 * Seed Organizer is a separate app, so its exports live in its own
 * `lib/analytics-events.ts`, a module with no browser code.
 */
import * as etsyListingKit from "../etsy-listing-kit/analytics";
import * as estateSalePlanner from "../estate-sale-planner/analytics";
import * as landingZone from "../landing-zone/analytics";
import { ADS_CONVERSION_WAITLIST } from "../landing-zone/waitlist";
import * as seedOrganizer from "../../experiments/simple-seed-organizer/prototype/app/lib/analytics-events";
import type { ExperimentCode } from "./model";

export const EXPERIMENT_CODE: readonly ExperimentCode[] = [
  {
    slug: etsyListingKit.SLUG,
    events: etsyListingKit.EVENTS,
    gatedConversions: [etsyListingKit.ADS_CONVERSION_PURCHASE, etsyListingKit.ADS_CONVERSION_CHECKOUT_STARTED],
  },
  { slug: landingZone.SLUG, events: landingZone.EVENTS, gatedConversions: [ADS_CONVERSION_WAITLIST] },
  { slug: estateSalePlanner.SLUG, events: estateSalePlanner.EVENTS, gatedConversions: [] },
  { slug: seedOrganizer.SLUG, events: seedOrganizer.EVENTS, gatedConversions: [seedOrganizer.ADS_CONVERSION_SIGN_UP] },
];
