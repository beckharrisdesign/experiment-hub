import { describe, expect, it } from "vitest";
import { execFileSync } from "node:child_process";

/**
 * instrument-from-day-one 3.5: the localStorage opt-out is gone. While any code
 * reads it, it is a second way for Katy to be invisible, and her visits are
 * meant to be labelled, not dropped. Tests (here and in the Seed Organizer's
 * `*.test.ts` files) may still set it, to prove a leftover flag changes nothing.
 */
function filesMentioning(pattern: string, pathspecs: string[]): string[] {
  try {
    return execFileSync("git", ["grep", "-l", pattern, "--", ...pathspecs], { encoding: "utf8" })
      .split("\n")
      .filter(Boolean);
  } catch (error) {
    // git grep exits 1 when nothing matches.
    if ((error as { status?: number }).status === 1) return [];
    throw error;
  }
}

describe("the analytics opt-out flag", () => {
  it("is read by no code in the repo", () => {
    expect(filesMentioning("analytics_optout", ["*.ts", "*.tsx", "*.js", "*.mjs", ":!tests/", ":!*.test.ts", ":!*.test.tsx"])).toEqual([]);
  });

  it("is not something any README tells Katy to set", () => {
    expect(filesMentioning("analytics_optout", ["*README.md"])).toEqual([]);
  });
});
