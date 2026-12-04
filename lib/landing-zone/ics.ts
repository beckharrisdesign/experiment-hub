/**
 * The .ics file, built in the browser from the ticked, edited rows (design D4,
 * RFC 5545). All-day events are DATE values; timed events are floating local
 * times, so 8:15 AM on the PDF lands at 8:15 AM in the visitor's calendar.
 */
import type { EventRow } from "./types";
import { compactDate, floatingRange, nextDay } from "./time";

function escapeText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

/** Lines over 75 octets are folded with CRLF + space (RFC 5545 §3.1). */
function fold(line: string): string {
  const bytes = new TextEncoder().encode(line);
  if (bytes.length <= 75) return line;
  const parts: string[] = [];
  let current = "";
  let size = 0;
  for (const ch of line) {
    const n = new TextEncoder().encode(ch).length;
    if (size + n > (parts.length === 0 ? 75 : 74)) {
      parts.push(current);
      current = "";
      size = 0;
    }
    current += ch;
    size += n;
  }
  parts.push(current);
  return parts.join("\r\n ");
}

function stamp(now: Date): string {
  return now.toISOString().slice(0, 19).replace(/[-:]/g, "") + "Z";
}

export function buildIcs(rows: EventRow[], now: Date = new Date()): string {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//BHD Labs//Dates to calendar//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
  ];
  const dtstamp = stamp(now);
  rows
    .filter((row) => row.ticked)
    .forEach((row, i) => {
      lines.push("BEGIN:VEVENT");
      lines.push(`UID:${dtstamp}-${i}-${row.id}@pdf-to-calendar`);
      lines.push(`DTSTAMP:${dtstamp}`);
      if (row.allDay || !row.start) {
        lines.push(`DTSTART;VALUE=DATE:${compactDate(row.date)}`);
        lines.push(`DTEND;VALUE=DATE:${nextDay(row.date)}`);
      } else {
        const [start, end] = floatingRange(row.date, row.start, row.end);
        lines.push(`DTSTART:${start}`);
        lines.push(`DTEND:${end}`);
      }
      lines.push(`SUMMARY:${escapeText(row.title.trim() || "Event")}`);
      lines.push("END:VEVENT");
    });
  lines.push("END:VCALENDAR");
  return lines.map(fold).join("\r\n") + "\r\n";
}
