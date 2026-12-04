import { describe, it, expect } from "vitest";
import { formatTime, parseTime, toRows, tickedCount } from "@/lib/landing-zone/rows";

describe("event rows", () => {
  it("shows times the way a parent writes them", () => {
    expect(formatTime(null)).toBe("All day");
    expect(formatTime("08:15")).toBe("8:15 AM");
    expect(formatTime("18:00")).toBe("6:00 PM");
    expect(formatTime("00:30")).toBe("12:30 AM");
    expect(formatTime("12:00")).toBe("12:00 PM");
  });

  it("reads an edited time back", () => {
    expect(parseTime("All day")).toEqual({ ok: true, value: null });
    expect(parseTime("")).toEqual({ ok: true, value: null });
    expect(parseTime("8:15 AM")).toEqual({ ok: true, value: "08:15" });
    expect(parseTime("6pm")).toEqual({ ok: true, value: "18:00" });
    expect(parseTime("12:30 am")).toEqual({ ok: true, value: "00:30" });
    expect(parseTime("14:05")).toEqual({ ok: true, value: "14:05" });
    expect(parseTime("noonish").ok).toBe(false);
    expect(parseTime("25:00").ok).toBe(false);
  });

  it("starts every row ticked and counts the ticked ones (1.5)", () => {
    const rows = toRows([
      { title: "A", date: "2027-01-01", start: null, end: null, allDay: true },
      { title: "B", date: "2027-01-02", start: "09:00", end: null, allDay: false },
    ]);
    expect(rows.every((r) => r.ticked)).toBe(true);
    expect(new Set(rows.map((r) => r.id)).size).toBe(2);
    expect(tickedCount([{ ...rows[0], ticked: false }, rows[1]])).toBe(1);
  });
});
