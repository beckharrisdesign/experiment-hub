import { describe, it, expect } from "vitest";
import { buildIcs } from "@/lib/landing-zone/ics";
import type { EventRow } from "@/lib/landing-zone/types";

const rows: EventRow[] = [
  { id: "a", title: "No school, teacher in-service", date: "2027-01-18", start: null, end: null, allDay: true, ticked: true },
  { id: "b", title: "Picture day", date: "2027-02-03", start: "08:15", end: null, allDay: false, ticked: true },
  { id: "c", title: "Spring concert; bring chairs, please", date: "2027-03-11", start: "18:30", end: "20:00", allDay: false, ticked: true },
  { id: "d", title: "Unticked event", date: "2027-04-01", start: null, end: null, allDay: true, ticked: false },
];

function vevents(ics: string) {
  return ics.split("BEGIN:VEVENT").slice(1).map((b) => b.split("END:VEVENT")[0]);
}

// 1.5 Edits and unticks carry into the .ics file.
describe("buildIcs", () => {
  const ics = buildIcs(rows, new Date("2026-12-04T12:00:00Z"));

  it("is a well-formed calendar with CRLF line endings", () => {
    expect(ics.startsWith("BEGIN:VCALENDAR\r\nVERSION:2.0\r\n")).toBe(true);
    expect(ics.trimEnd().endsWith("END:VCALENDAR")).toBe(true);
    expect(ics.replace(/\r\n/g, "")).not.toMatch(/\n/);
  });

  it("holds exactly the ticked rows", () => {
    const evs = vevents(ics);
    expect(evs).toHaveLength(3);
    expect(ics).not.toContain("Unticked event");
  });

  it("writes an all-day event as a DATE with an exclusive next-day end", () => {
    const [ev] = vevents(ics);
    expect(ev).toContain("DTSTART;VALUE=DATE:20270118");
    expect(ev).toContain("DTEND;VALUE=DATE:20270119");
  });

  it("writes timed events as floating local times, one hour when there's no end", () => {
    const [, pic, concert] = vevents(ics);
    expect(pic).toContain("DTSTART:20270203T081500\r\n");
    expect(pic).toContain("DTEND:20270203T091500\r\n");
    expect(concert).toContain("DTSTART:20270311T183000\r\n");
    expect(concert).toContain("DTEND:20270311T200000\r\n");
    expect(ics).not.toContain("TZID");
    expect(ics).not.toMatch(/DT(START|END):\d{8}T\d{6}Z/);
  });

  it("escapes commas and semicolons in titles", () => {
    expect(ics).toContain("SUMMARY:Spring concert\\; bring chairs\\, please");
    expect(ics).toContain("SUMMARY:No school\\, teacher in-service");
  });

  it("carries an edited title and date", () => {
    const edited = buildIcs([{ ...rows[1], title: "Picture day (retakes)", date: "2027-02-10" }]);
    expect(edited).toContain("SUMMARY:Picture day (retakes)");
    expect(edited).toContain("DTSTART:20270210T081500");
  });

  it("gives every event a UID and DTSTAMP", () => {
    for (const ev of vevents(ics)) {
      expect(ev).toMatch(/UID:[^\r\n]+@pdf-to-calendar/);
      expect(ev).toContain("DTSTAMP:20261204T120000Z");
    }
  });

  it("rolls a one-hour default past midnight into the next day", () => {
    const late = buildIcs([{ ...rows[1], start: "23:30" }]);
    expect(late).toContain("DTEND:20270204T003000");
  });
});
