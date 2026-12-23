import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { guideForDate, MONTH_GUIDES } from "./plc-guides";

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

describe("MONTH_GUIDES", () => {
  it("has one guide for each month, in order", () => {
    expect(MONTH_GUIDES.map((g) => g.month)).toEqual(MONTHS);
  });

  it.each(MONTH_GUIDES)("$month has a title, text, picture and link", (g) => {
    expect(g.title).toBe(`What to plant in ${g.month} in Central Texas`);
    expect(g.text).toMatch(/\.$/);
    expect(g.alt).not.toBe("");
    expect(existsSync(`public${g.image}`)).toBe(true);
    expect(g.path).toBe(
      g.month === "July"
        ? "/what-im-doing-in-my-central-texas-garden-in-july/"
        : `/what-to-plant-in-${g.month.toLowerCase()}-central-texas/`,
    );
  });

  it("keeps the approved December text word for word", () => {
    expect(MONTH_GUIDES[11].text).toBe(
      "The few cool-season crops still worth sowing, plus frost dates and seeds to order for spring.",
    );
  });
});

describe("guideForDate", () => {
  it.each(MONTHS.map((m, i) => [m, i] as const))(
    "shows the %s guide mid-month",
    (month, i) => {
      expect(guideForDate(new Date(Date.UTC(2027, i, 15, 18))).month).toBe(
        month,
      );
    },
  );

  // Central is UTC-6 in winter and UTC-5 in summer.
  it("turns over at midnight Central on January 1", () => {
    expect(guideForDate(new Date("2027-01-01T05:59:59Z")).month).toBe(
      "December",
    );
    expect(guideForDate(new Date("2027-01-01T06:00:00Z")).month).toBe(
      "January",
    );
  });

  it("turns over at midnight Central in daylight time", () => {
    expect(guideForDate(new Date("2027-07-01T04:59:59Z")).month).toBe("June");
    expect(guideForDate(new Date("2027-07-01T05:00:00Z")).month).toBe("July");
  });
});
