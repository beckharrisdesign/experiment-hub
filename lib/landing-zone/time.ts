/** Date and time helpers shared by the .ics and Google link builders (design D4). */

/** "2027-01-18" → "20270118" */
export function compactDate(date: string): string {
  return date.replace(/-/g, "");
}

/** The day after a YYYY-MM-DD date, as YYYYMMDD (all-day ends are exclusive). */
export function nextDay(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  const next = new Date(Date.UTC(y, m - 1, d + 1));
  return next.toISOString().slice(0, 10).replace(/-/g, "");
}

/**
 * Floating local start and end (no time zone), YYYYMMDDTHHMMSS. A timed event
 * with no end, or an end not after the start, gets one hour.
 */
export function floatingRange(date: string, start: string, end: string | null): [string, string] {
  const [y, m, d] = date.split("-").map(Number);
  const [sh, sm] = start.split(":").map(Number);
  const startMs = Date.UTC(y, m - 1, d, sh, sm);
  let endMs = startMs + 60 * 60 * 1000;
  if (end) {
    const [eh, em] = end.split(":").map(Number);
    const stated = Date.UTC(y, m - 1, d, eh, em);
    if (stated > startMs) endMs = stated;
  }
  const fmt = (ms: number) => new Date(ms).toISOString().slice(0, 19).replace(/[-:]/g, "");
  return [fmt(startMs), fmt(endMs)];
}
