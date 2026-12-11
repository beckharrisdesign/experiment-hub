import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { execFileSync } from "child_process";
import fs from "fs";
import os from "os";
import path from "path";

// ---------------------------------------------------------------------------
// session-handoffs: the listing a new session sees at start-up.
//
// A session that stops with work open writes a note to the main checkout's
// .claude/handoffs/. scripts/list-handoffs.sh prints the Open and Waiting on
// lines of recent notes, from the main checkout or any worktree, and nothing
// when there is nothing open. Runs against temp git repos; no network.
// ---------------------------------------------------------------------------

const ROOT = path.resolve(__dirname, "../..");
const SCRIPT = path.join(ROOT, "scripts/list-handoffs.sh");
const HOOK = path.join(ROOT, ".claude/hooks/session-start.sh");
const HEADER =
  "Open handoffs — check each line against git, GitHub, the database or tasks.md before acting on it:";

const NOTE = [
  "# elk-copilot — 2026-12-11",
  "## Done",
  "- intake card merged — PR #775",
  "## Open",
  "- PR #777 — write the rule (Claude)",
  "## Waiting on",
  "- Katy — approve tasks, since 2026-12-11",
  "",
].join("\n");

let tmp: string;
let repo: string;

function git(cwd: string, ...args: string[]) {
  execFileSync("git", args, { cwd, stdio: "pipe" });
}

function list(cwd: string): string {
  return execFileSync("bash", [SCRIPT, cwd], { encoding: "utf8", stdio: "pipe" });
}

function writeNote(name: string, body = NOTE, ageDays = 0): string {
  const dir = path.join(repo, ".claude/handoffs", path.dirname(name));
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(repo, ".claude/handoffs", name);
  fs.writeFileSync(file, body);
  if (ageDays) {
    const t = new Date(Date.now() - ageDays * 86_400_000);
    fs.utimesSync(file, t, t);
  }
  return file;
}

beforeEach(() => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), "handoffs-"));
  repo = path.join(tmp, "main");
  fs.mkdirSync(repo);
  git(repo, "init", "-q", "-b", "main");
  git(repo, "-c", "user.email=t@t", "-c", "user.name=t", "commit", "-q", "--allow-empty", "-m", "init");
});

afterEach(() => {
  fs.rmSync(tmp, { recursive: true, force: true });
});

describe("list-handoffs.sh", () => {
  it("lists a recent note's path, Open and Waiting on lines, not Done (1.3)", () => {
    writeNote("2026-12-11-elk-copilot.md");
    const out = list(repo);
    expect(out.split("\n")[0]).toBe(HEADER);
    expect(out).toContain("2026-12-11-elk-copilot.md");
    expect(out).toContain("- PR #777 — write the rule (Claude)");
    expect(out).toContain("- Katy — approve tasks, since 2026-12-11");
    expect(out).not.toContain("PR #775");
  });

  it("prints nothing for a note over 14 days old (1.4)", () => {
    writeNote("2026-11-01-old.md", NOTE, 20);
    expect(list(repo)).toBe("");
  });

  it("prints nothing for a note in done/ (1.4)", () => {
    writeNote("done/2026-12-10-closed.md");
    expect(list(repo)).toBe("");
  });

  it("prints nothing when the folder doesn't exist (1.4)", () => {
    expect(list(repo)).toBe("");
  });

  it("prints nothing for a note with no open or waiting lines", () => {
    writeNote("2026-12-11-settled.md", "# settled\n## Done\n- x — PR #1\n## Open\n## Waiting on\n");
    expect(list(repo)).toBe("");
  });

  it("lists the main checkout's notes from a worktree (1.5)", () => {
    writeNote("2026-12-11-elk-copilot.md");
    const wt = path.join(tmp, "wt");
    git(repo, "worktree", "add", "-q", "-b", "wt-branch", wt);
    const out = list(wt);
    expect(out).toContain("- PR #777 — write the rule (Claude)");
    expect(out).toContain(path.join(fs.realpathSync(repo), ".claude/handoffs/2026-12-11-elk-copilot.md"));
  });

  it("stops at 40 lines and says how many were left out", () => {
    const open = Array.from({ length: 60 }, (_, i) => `- PR #${i} — step ${i}`).join("\n");
    writeNote("2026-12-11-big.md", `# big\n## Open\n${open}\n`);
    const lines = list(repo).trimEnd().split("\n");
    expect(lines.length).toBe(41);
    expect(lines[40]).toMatch(/^… \d+ more line\(s\) not shown/);
  });
});

describe("session-start hook", () => {
  it("calls list-handoffs.sh before the remote-only exit (3.3)", () => {
    const hook = fs.readFileSync(HOOK, "utf8");
    const call = hook.indexOf("scripts/list-handoffs.sh");
    const remoteExit = hook.indexOf('if [ "${CLAUDE_CODE_REMOTE:-}" != "true" ]');
    expect(call).toBeGreaterThan(-1);
    expect(remoteExit).toBeGreaterThan(-1);
    expect(call).toBeLessThan(remoteExit);
  });
});

describe(".gitignore", () => {
  it("ignores .claude/handoffs/ (1.8)", () => {
    expect(() =>
      execFileSync("git", ["check-ignore", "-q", ".claude/handoffs/x.md"], { cwd: ROOT, stdio: "pipe" }),
    ).not.toThrow();
  });
});
