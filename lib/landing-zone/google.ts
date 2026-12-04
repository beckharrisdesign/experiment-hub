/**
 * "Add to Google": one event per link (design D4). Google Calendar's template
 * link carries one event, so the .ics file is the bulk path.
 */
import type { CalendarEvent } from "./types";
import { compactDate, floatingRange, nextDay } from "./time";

export function googleCalendarUrl(event: CalendarEvent): string {
  const dates =
    event.allDay || !event.start
      ? `${compactDate(event.date)}/${nextDay(event.date)}`
      : floatingRange(event.date, event.start, event.end).join("/");
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: event.title.trim() || "Event",
    dates,
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}
