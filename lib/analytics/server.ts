/**
 * Where a server-side (Measurement Protocol) event goes
 * (instrument-from-day-one 3.17, design D4). Chosen by the deploy, like the
 * browser tag: the production property only from the production deploy, the
 * Labs (dev) property elsewhere, and nothing at all when the dev property has
 * no API secret, rather than borrow production's.
 */
import { HUB_GA_MEASUREMENT_ID } from "./ga";

export interface ServerMeasurement {
  measurementId: string;
  apiSecret: string;
}

export function serverMeasurement(): ServerMeasurement | null {
  if (process.env.VERCEL_ENV === "production") {
    const measurementId =
      process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID || process.env.NEXT_PUBLIC_GOOGLE_ANALYTICS_ID || HUB_GA_MEASUREMENT_ID;
    const apiSecret = process.env.GA_API_SECRET;
    return apiSecret ? { measurementId, apiSecret } : null;
  }
  const measurementId = process.env.NEXT_PUBLIC_GA_DEV_MEASUREMENT_ID;
  const apiSecret = process.env.GA_DEV_API_SECRET;
  return measurementId && apiSecret ? { measurementId, apiSecret } : null;
}
