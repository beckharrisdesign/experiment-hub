// @vitest-environment node
/**
 * bde-dither-on-hub 3.3: the hub's tag for static sites bundles for the
 * browser. esbuild needs Node's own TextEncoder, so this runs outside jsdom.
 */
import { describe, expect, it } from "vitest";

describe("the tag bundle (3.3)", () => {
  it("builds for the browser with no env lookups left in it", async () => {
    const { bundleHubTag } = await import("../../scripts/build-hub-tag.mjs");
    const code = (await bundleHubTag({ write: false })) ?? "";
    expect(code.length).toBeGreaterThan(1000);
    expect(code).not.toContain("process.env");
    expect(code).toContain("G-120M120GDY");
    expect(code).toContain("bhdTrack");
  }, 20_000);
});
