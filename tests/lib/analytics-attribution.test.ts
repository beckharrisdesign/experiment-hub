import { describe, it, expect, beforeEach } from "vitest";
import { attributionFromLocation } from "@/lib/analytics/attribution";

describe("shared attributionFromLocation", () => {
  let store: Record<string, string>;
  const visit = (url: string) => window.history.replaceState(null, "", url);

  beforeEach(() => {
    store = {};
    Object.defineProperty(window, "sessionStorage", {
      configurable: true,
      value: {
        getItem: (k: string) => store[k] ?? null,
        setItem: (k: string, v: string) => {
          store[k] = v;
        },
      },
    });
  });

  it("keeps each experiment's tags under its own key", () => {
    visit("/pdf-to-calendar?utm_campaign=landing-zone-burst1");
    attributionFromLocation("lz_attribution");
    visit("/pdf-to-calendar");
    expect(attributionFromLocation("lz_attribution").utm_campaign).toBe("landing-zone-burst1");
    expect(attributionFromLocation("elk_attribution")).toEqual({ landing_path: "/pdf-to-calendar" });
  });
});
