import { describe, expect, it } from "vitest";
import { readAddress } from "@/lib/plc-newsletter/address";

describe("readAddress", () => {
  it("tidies spaces and capitals, so one reader is one address", () => {
    expect(readAddress("  Reader@Example.COM ")).toBe("reader@example.com");
    expect(readAddress("first.last+garden@mail.example.co.uk")).toBe("first.last+garden@mail.example.co.uk");
  });

  it("refuses what can't be an address, and anything that could add email headers", () => {
    for (const bad of [
      "", "reader", "reader@", "@example.com", "reader@example", "a b@example.com", "a@b@example.com",
      "reader@example.com\nBcc: other@example.com", "reader@example.com,other@example.com", "<reader@example.com>",
      `${"a".repeat(250)}@example.com`, null, undefined, 7,
    ]) {
      expect(readAddress(bad), String(bad)).toBeNull();
    }
  });
});
