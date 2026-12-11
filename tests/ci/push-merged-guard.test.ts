import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { execFileSync } from "child_process";
import fs from "fs";
import os from "os";
import path from "path";

// ---------------------------------------------------------------------------
// Guards the pre-tool-use hook's "don't push to a branch whose PR merged" check.
//
// On 2026-12-07 the bde-dither-on-hub 4.4 session pushed from a worktree and
// the hook blocked it: it read the branch of the directory the hook ran in
// (the main checkout), not the directory the push ran in. The check must
// follow `cd <dir> &&`, `git -C <dir>`, the payload's cwd, and an explicit
// refspec.
//
// `gh` is replaced by a stub on PATH: it reports MERGED for the branch named
// "merged-branch" and OPEN for anything else, so no network call is made.
// ---------------------------------------------------------------------------

const HOOK = path.resolve(__dirname, "../../.claude/hooks/pre-tool-use.sh");

let tmp: string;
let binDir: string;
let mergedRepo: string; // checked out on merged-branch
let openRepo: string; // checked out on open-branch

function git(cwd: string, ...args: string[]) {
  execFileSync("git", args, { cwd, stdio: "pipe" });
}

function makeRepo(name: string, branch: string): string {
  const dir = path.join(tmp, name);
  fs.mkdirSync(dir);
  git(dir, "init", "-q", "-b", branch);
  git(dir, "-c", "user.email=t@t", "-c", "user.name=t", "commit", "-q", "--allow-empty", "-m", "init");
  git(dir, "branch", "-q", branch === "merged-branch" ? "open-branch" : "merged-branch");
  return dir;
}

beforeAll(() => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), "push-guard-"));
  binDir = path.join(tmp, "bin");
  fs.mkdirSync(binDir);
  // gh pr view <branch> --json state -q .state
  fs.writeFileSync(
    path.join(binDir, "gh"),
    '#!/bin/bash\nif [ "$3" = "merged-branch" ]; then echo MERGED; else echo OPEN; fi\n',
    { mode: 0o755 },
  );
  mergedRepo = makeRepo("merged", "merged-branch");
  openRepo = makeRepo("open", "open-branch");
});

afterAll(() => {
  fs.rmSync(tmp, { recursive: true, force: true });
});

/** Runs the hook from `runDir` with a Bash payload. Exit 0 = allowed, 2 = blocked. */
function runHook(command: string, runDir: string, payloadCwd?: string): number {
  const payload = JSON.stringify({
    tool_name: "Bash",
    tool_input: { command },
    ...(payloadCwd ? { cwd: payloadCwd } : {}),
  });
  try {
    execFileSync("bash", [HOOK], {
      input: payload,
      cwd: runDir,
      encoding: "utf8",
      stdio: "pipe",
      env: { ...process.env, PATH: `${binDir}:${process.env.PATH}` },
    });
    return 0;
  } catch (err) {
    return (err as { status?: number }).status ?? -1;
  }
}

describe("pre-tool-use hook: push to a merged PR's branch", () => {
  it("blocks a plain push from a merged branch", () => {
    expect(runHook("git push -u origin HEAD", mergedRepo)).toBe(2);
  });

  it("allows a plain push from an open branch", () => {
    expect(runHook("git push -u origin HEAD", openRepo)).toBe(0);
  });

  it("follows `cd <dir> &&` instead of the hook's own directory", () => {
    expect(runHook(`cd ${openRepo} && git push -u origin HEAD`, mergedRepo)).toBe(0);
    expect(runHook(`cd ${mergedRepo} && git push -u origin HEAD`, openRepo)).toBe(2);
  });

  it("follows `git -C <dir>`", () => {
    expect(runHook(`git -C ${openRepo} push -u origin HEAD`, mergedRepo)).toBe(0);
    expect(runHook(`git -C ${mergedRepo} push`, openRepo)).toBe(2);
  });

  it("follows the payload's cwd", () => {
    expect(runHook("git push", mergedRepo, openRepo)).toBe(0);
    expect(runHook("git push", openRepo, mergedRepo)).toBe(2);
  });

  it("judges an explicit refspec by the branch it names", () => {
    expect(runHook("git push -u origin open-branch", mergedRepo)).toBe(0);
    expect(runHook("git push origin merged-branch:merged-branch", openRepo)).toBe(2);
  });

  it("still matches the RTK-rewritten form", () => {
    expect(runHook(`rtk git -C ${mergedRepo} push origin HEAD`, openRepo)).toBe(2);
  });
});
