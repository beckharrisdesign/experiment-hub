import { describe, it, expect } from "vitest";
import { googleCalendarUrl } from "@/lib/landing-zone/google";

// 1.6 One event goes to Google Calendar.
describe("googleCalendarUrl", () => {
  it("fills in an all-day event with an exclusive end date", () => {
    const url = new URL(googleCalendarUrl({ title: "No school", date: "2027-01-18", start: null, end: null, allDay: true }));
    expect(url.origin + url.pathname).toBe("https://calendar.google.com/calendar/render");
    expect(url.searchParams.get("action")).toBe("TEMPLATE");
    expect(url.searchParams.get("text")).toBe("No school");
    expect(url.searchParams.get("dates")).toBe("20270118/20270119");
  });

  it("fills in a timed event as floating local time, one hour when there's no end", () => {
    const url = new URL(googleCalendarUrl({ title: "Picture day", date: "2027-02-03", start: "08:15", end: null, allDay: false }));
    expect(url.searchParams.get("dates")).toBe("20270203T081500/20270203T091500");
    expect(url.searchParams.get("ctz")).toBeNull();
  });

  it("uses the stated end time", () => {
    const url = new URL(googleCalendarUrl({ title: "Concert", date: "2027-03-11", start: "18:30", end: "20:00", allDay: false }));
    expect(url.searchParams.get("dates")).toBe("20270311T183000/20270311T200000");
  });
});
