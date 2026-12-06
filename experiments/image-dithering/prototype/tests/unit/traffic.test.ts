import { describe, expect, it } from "vitest";
import { classifyTraffic } from "../../src/lib/traffic";

const base = { isProduction: true, search: "", cookie: "", sessionValue: null };

describe("traffic label (the hub's order)", () => {
  it("is dev off the production host, whatever else says", () => {
    expect(classifyTraffic({ ...base, isProduction: false, search: "?as=me", cookie: "bhd_traffic=internal" })).toBe("dev");
  });

  it("is internal in a browser the hub's admin sign-in marked", () => {
    expect(classifyTraffic({ ...base, cookie: "_ga=GA1.1.1; bhd_traffic=internal" })).toBe("internal");
  });

  it("lets ?as=visitor win over the cookie, and ?as=me mark an unmarked tab", () => {
    expect(classifyTraffic({ ...base, search: "?as=visitor", cookie: "bhd_traffic=internal" })).toBe("visitor");
    expect(classifyTraffic({ ...base, search: "?as=me" })).toBe("internal");
    expect(classifyTraffic({ ...base, sessionValue: "visitor", cookie: "bhd_traffic=internal" })).toBe("visitor");
  });

  it("is visitor otherwise", () => {
    expect(classifyTraffic(base)).toBe("visitor");
    expect(classifyTraffic({ ...base, cookie: "bhd_traffic=other", sessionValue: "junk" })).toBe("visitor");
  });
});
