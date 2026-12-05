/**
 * The experiment contract (instrument-from-day-one, design D9).
 *
 * Each experiment that sends its own events has one file, `lib/<slug>/analytics.ts`,
 * exporting `SLUG`, `EVENTS` (a readonly tuple) and the `track` this returns.
 * The instrumentation collector reads `EVENTS` to work out the experiment's
 * level, and a Notion `Success event` row must name one of them.
 *
 * Who sent the event is not this file's job: the root tracker labels every
 * event with `traffic_type`. Ads conversions go through `sendAdsConversion`.
 */
import { trackEvent } from "./ga";

type Primitive = string | number | boolean | undefined;
export type EventProps = Record<string, Primitive>;

export interface ExperimentTrackerOptions<P extends object> {
  /**
   * The only properties that may reach Analytics. Use it whenever a caller
   * could pass something personal (an email, a filename, pasted text).
   */
  allow?: ReadonlyArray<keyof P & string>;
  /** Properties every event carries, read at send time (ad tags, say). */
  base?: () => EventProps;
}

export function createExperimentTracker<
  const E extends readonly string[],
  P extends object = EventProps,
>(slug: string, events: E, options: ExperimentTrackerOptions<P> = {}) {
  const known = new Set<string>(events);
  return function track(event: E[number], props: P = {} as P): void {
    if (!known.has(event)) return;
    const sent: EventProps = {};
    for (const [key, value] of Object.entries(props) as [string, unknown][]) {
      if (options.allow && !options.allow.includes(key as keyof P & string)) continue;
      if (typeof value !== "string" && typeof value !== "number" && typeof value !== "boolean") continue;
      sent[key] = value;
    }
    trackEvent(event, { ...options.base?.(), ...sent, experiment_slug: slug });
  };
}
