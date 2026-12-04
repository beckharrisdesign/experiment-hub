/** Turning events into editable rows and back (task 3.5). */
import type { CalendarEvent, EventRow } from "./types";

export function toRows(events: CalendarEvent[]): EventRow[] {
  return events.map((event, i) => ({ ...event, id: `e${i}`, ticked: true }));
}

export function tickedCount(rows: EventRow[]): number {
  return rows.filter((row) => row.ticked).length;
}

/** "08:15" → "8:15 AM"; null → "All day". */
export function formatTime(time: string | null): string {
  if (!time) return "All day";
  const [h, m] = time.split(":").map(Number);
  const suffix = h < 12 ? "AM" : "PM";
  const hour = h % 12 === 0 ? 12 : h % 12;
  return `${hour}:${String(m).padStart(2, "0")} ${suffix}`;
}

/** What a visitor types in the time box, back to "HH:MM" or null for all day. */
export function parseTime(raw: string): { ok: true; value: string | null } | { ok: false } {
  const text = raw.trim().toLowerCase().replace(/\./g, "");
  if (text === "" || text === "all day" || text === "allday") return { ok: true, value: null };
  const match = text.match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm|a|p)?$/);
  if (!match) return { ok: false };
  let hour = Number(match[1]);
  const minute = match[2] ? Number(match[2]) : 0;
  const meridiem = match[3]?.[0];
  if (minute > 59) return { ok: false };
  if (meridiem) {
    if (hour < 1 || hour > 12) return { ok: false };
    if (meridiem === "a") hour = hour === 12 ? 0 : hour;
    else hour = hour === 12 ? 12 : hour + 12;
  } else if (hour > 23 || !match[2]) {
    return { ok: false };
  }
  return { ok: true, value: `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}` };
}
