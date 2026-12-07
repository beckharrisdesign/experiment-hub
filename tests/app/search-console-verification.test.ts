import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * labs.beckharrisdesign.com is a URL-prefix property in Search Console,
 * verified by an HTML meta tag. Google re-checks it, so removing the tag
 * unverifies the property. (The DNS lives at IONOS, and the Google Analytics
 * method fails because the hub's tag loads after the head.)
 */
const TOKEN = "Cw_AweXLDnkE0-1aCV_RhxqeItzpWdOMqlNpawtkEY8";

describe("Search Console verification", () => {
  it("the root layout carries the labs verification token", () => {
    const layout = readFileSync(join(process.cwd(), "app/layout.tsx"), "utf8");
    expect(layout).toMatch(
      new RegExp(`verification:\\s*\\{\\s*google:\\s*"${TOKEN}"`),
    );
  });
});
