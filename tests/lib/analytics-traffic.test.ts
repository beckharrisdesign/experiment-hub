import { describe, expect, it } from "vitest";
import {
  asSwitch,
  classifyTraffic,
  measurementIdFor,
  parseTrafficType,
  TRAFFIC_COOKIE,
} from "@/lib/analytics/traffic";

const MARKED = `theme=dark; ${TRAFFIC_COOKIE}=internal; other=1`;
const PROD = { isProduction: true, search: "", cookie: "", sessionValue: null };

describe("classifyTraffic (design D3: dev, then ?as=, then the cookie, then visitor)", () => {
  it("calls a stranger on production a visitor", () => {
    expect(classifyTraffic(PROD)).toBe("visitor");
  });

  it("calls a marked browser on production internal", () => {
    expect(classifyTraffic({ ...PROD, cookie: MARKED })).toBe("internal");
  });

  it("calls anything off production dev, whatever else is set", () => {
    for (const extra of [{}, { cookie: MARKED }, { search: "?as=visitor" }, { sessionValue: "me" }]) {
      expect(classifyTraffic({ ...PROD, isProduction: false, ...extra })).toBe("dev");
    }
  });

  it("lets ?as=visitor walk a marked browser as a stranger", () => {
    expect(classifyTraffic({ ...PROD, cookie: MARKED, search: "?utm_source=x&as=visitor" })).toBe("visitor");
  });

  it("lets ?as=me mark a browser that never signed in", () => {
    expect(classifyTraffic({ ...PROD, search: "?as=me" })).toBe("internal");
  });

  it("remembers the switch for the tab through the session value", () => {
    expect(classifyTraffic({ ...PROD, cookie: MARKED, sessionValue: "visitor" })).toBe("visitor");
    expect(classifyTraffic({ ...PROD, sessionValue: "me" })).toBe("internal");
  });

  it("prefers the URL over what the tab remembered", () => {
    expect(classifyTraffic({ ...PROD, sessionValue: "visitor", search: "?as=me" })).toBe("internal");
  });

  it("ignores a cookie with any other value, and a cookie whose name only ends the same", () => {
    expect(classifyTraffic({ ...PROD, cookie: `${TRAFFIC_COOKIE}=visitor` })).toBe("visitor");
    expect(classifyTraffic({ ...PROD, cookie: `x${TRAFFIC_COOKIE}=internal` })).toBe("visitor");
  });

  it("ignores a leftover analytics_optout flag", () => {
    // The flag lived in localStorage; even if something passed it along, it is not an input.
    expect(classifyTraffic({ ...PROD, cookie: "analytics_optout=true" })).toBe("visitor");
  });
});

describe("asSwitch", () => {
  it("reads ?as=visitor and ?as=me and nothing else", () => {
    expect(asSwitch("?as=visitor")).toBe("visitor");
    expect(asSwitch("?a=1&as=me")).toBe("me");
    expect(asSwitch("?as=admin")).toBeNull();
    expect(asSwitch("")).toBeNull();
  });
});

describe("measurementIdFor (design D4: by deploy, not hostname)", () => {
  const ids = { production: "G-PROD", dev: "G-DEV" };

  it("sends production deploys to the production property", () => {
    expect(measurementIdFor("production", ids)).toBe("G-PROD");
  });

  it("sends previews and localhost to the dev property", () => {
    expect(measurementIdFor("preview", ids)).toBe("G-DEV");
    expect(measurementIdFor("development", ids)).toBe("G-DEV");
    expect(measurementIdFor(undefined, ids)).toBe("G-DEV");
  });

  it("loads no tag off production when there is no dev property", () => {
    expect(measurementIdFor("preview", { production: "G-PROD" })).toBeUndefined();
  });
});

describe("parseTrafficType (a class sent by a browser, allow-listed)", () => {
  it.each(["visitor", "internal", "dev"])("keeps %s", (value) => {
    expect(parseTrafficType(value)).toBe(value);
  });

  it.each([null, undefined, "", "Internal", "bot", 1])("drops %s to null", (value) => {
    expect(parseTrafficType(value)).toBeNull();
  });
});
