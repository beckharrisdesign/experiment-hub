import { describe, it, expect, beforeAll, afterEach, vi } from "vitest";
import { mkdtemp, readFile, writeFile, mkdir } from "node:fs/promises";
import { createServer } from "node:net";
import os from "node:os";
import path from "node:path";
import { executeRun, EXIT } from "../../scripts/task-effort-audit/lib/runner.mjs";
import { approveBaseline } from "../../scripts/task-effort-audit/lib/store.mjs";

/**
 * Fail-closed guards in the runner (PR #648 review), against the local fixture
 * in a real browser: each test is a case where the run used to pass (or hang)
 * and must now stop, fail, or be refused approval.
 */

// Lets one test make every actions.json write fail, as a full disk would.
const flags = vi.hoisted(() => ({ failLedger: false }));
vi.mock("node:fs/promises", async (importOriginal) => {
  const real = await importOriginal<typeof import("node:fs/promises")>();
  const writeFile = (file: any, ...rest: any[]) =>
    flags.failLedger && String(file).endsWith("actions.json")
      ? Promise.reject(Object.assign(new Error("ENOSPC: simulated full disk"), { code: "ENOSPC" }))
      : (real.writeFile as any)(file, ...rest);
  return { ...real, default: { ...real, writeFile }, writeFile };
});

const ROOT = path.resolve(__dirname, "../..");
const AUDITS = path.join(ROOT, "scripts/task-effort-audit/audits");
const FIXTURE = path.join(ROOT, "scripts/task-effort-audit/fixture/server.mjs");

let work: string;
let dataDir: string;
let baseTask: any;

function freePort(): Promise<number> {
  return new Promise((resolve) => {
    const s = createServer();
    s.listen(0, "127.0.0.1", () => {
      const { port } = s.address() as any;
      s.close(() => resolve(port));
    });
  });
}

async function writeTask(name: string, mutate: (t: any) => void = () => {}) {
  const t = structuredClone(baseTask);
  mutate(t);
  const p = path.join(work, "tasks", `${name}.json`);
  await writeFile(p, JSON.stringify(t, null, 2));
  return p;
}

/** A read-only task: no setup, cleanup, or declared mutations. */
function readOnly(t: any) {
  t.allowedMutations = [];
  t.setup = [];
  t.cleanup = [];
  delete t.scenarios.recovery;
  t.verify = [
    { id: "state-check", do: "httpJson", path: "/api/account", expect: { email: "alex@example.test" } },
  ];
}

const run = (taskPath: string, opts: Record<string, any> = {}) =>
  executeRun({ taskPath, dataDir, allowWrites: false, fixtureVariant: "v1", log: () => {}, ...opts });

beforeAll(async () => {
  work = await mkdtemp(path.join(os.tmpdir(), "tea-guards-"));
  dataDir = path.join(work, "data");
  await mkdir(path.join(work, "tasks"), { recursive: true });
  await mkdir(path.join(work, "properties"), { recursive: true });
  const prop = JSON.parse(await readFile(path.join(AUDITS, "properties/local-fixture.json"), "utf8"));
  prop.baseUrl = `http://127.0.0.1:${await freePort()}`;
  prop.fixture.module = FIXTURE;
  await writeFile(path.join(work, "properties/local-fixture.json"), JSON.stringify(prop, null, 2));
  // Same fixture behind a saved-session profile whose login page is /sign-in.
  const authProp = {
    ...prop,
    id: "local-fixture-session",
    authProfiles: { session: { type: "storageState", pathEnv: "TEA_E2E_SESSION", loginUrlPattern: "/sign-in" } },
  };
  await writeFile(path.join(work, "properties/session-fixture.json"), JSON.stringify(authProp, null, 2));
  const session = path.join(work, "session.json");
  await writeFile(session, JSON.stringify({ cookies: [], origins: [] }));
  process.env.TEA_E2E_SESSION = session;
  baseTask = JSON.parse(await readFile(path.join(AUDITS, "tasks/update-contact-email.json"), "utf8"));
});

afterEach(() => {
  flags.failLedger = false;
});

describe("runner fails closed", () => {
  it("a write during a skipped conditional (the last path step) is a safety stop", async () => {
    const taskPath = await writeTask("skipped-conditional", (t) => {
      readOnly(t);
      // The page POSTs 300 ms after loading, while the conditional waits.
      t.startingState.path = "/ping?delay=300";
      t.scenarios.normal.steps = [
        {
          id: "dismiss-if-asked",
          do: "click",
          target: { role: "button", name: "Dismiss" },
          conditional: { ifVisible: { role: "button", name: "Dismiss" }, waitMs: 2000, reason: "a banner some sessions show" },
        },
      ];
    });
    const { run: r, exitCode } = await run(taskPath);
    expect(exitCode).toBe(EXIT.RUN_FAILED);
    expect(r.execution.failure).toMatchObject({ stepId: "dismiss-if-asked", category: "safety-stop" });
    expect(r.safety.blockedRequests[0]).toMatchObject({ method: "POST" });
    expect(r.verification.status).toBe("unknown");
  });

  it("a write during verification fails the run and can't be approved", async () => {
    const taskPath = await writeTask("verify-write", (t) => {
      readOnly(t);
      t.scenarios.normal.steps = [{ id: "see-settings", do: "assertVisible", target: { role: "link", name: "Settings" } }];
      t.verify = [
        { id: "ping-page", do: "goto", path: "/ping?delay=0" },
        { id: "ping-heading", do: "assertVisible", target: { role: "heading", name: "Ping page" } },
      ];
    });
    const { run: r, exitCode } = await run(taskPath);
    expect(r.execution.status).toBe("completed");
    expect(r.verification.status).toBe("unknown");
    expect(exitCode).toBe(EXIT.RUN_FAILED);
    expect(r.safety.blockedRequests[0].url).toMatch(/\/api\/ping$/);
    await expect(approveBaseline(dataDir, r.runId)).rejects.toThrow(/not verified/);
  });

  it("a verify navigation that lands on the login page is an auth stop (exit 3), not a product failure", async () => {
    const taskPath = await writeTask("verify-expired", (t) => {
      readOnly(t);
      t.propertyRef = "../properties/session-fixture.json";
      t.authRef = "session";
      t.scenarios.normal.steps = [{ id: "see-settings", do: "assertVisible", target: { role: "link", name: "Settings" } }];
      t.verify = [
        { id: "reload-contact", do: "goto", path: "/sign-in" },
        { id: "shows-email", do: "assertText", target: { testId: "contact-email" }, value: "alex@example.test" },
      ];
    });
    const { run: r, exitCode } = await run(taskPath);
    expect(exitCode).toBe(EXIT.AUTH);
    expect(r.verification.status).toBe("unknown");
    expect(r.verification.assertions.at(-1)).toMatchObject({ stepId: "reload-contact", category: "authentication" });
  });

  it("a verify state check that is redirected to login is an auth stop (exit 3)", async () => {
    const taskPath = await writeTask("verify-http-expired", (t) => {
      readOnly(t);
      t.propertyRef = "../properties/session-fixture.json";
      t.authRef = "session";
      t.scenarios.normal.steps = [{ id: "see-settings", do: "assertVisible", target: { role: "link", name: "Settings" } }];
      t.verify = [{ id: "state-check", do: "httpJson", path: "/sign-in", expect: { email: "alex@example.test" } }];
    });
    const { run: r, exitCode } = await run(taskPath);
    expect(exitCode).toBe(EXIT.AUTH);
    expect(r.verification.assertions.at(-1)).toMatchObject({ stepId: "state-check", category: "authentication" });
  });

  it("a setup call that never answers stops within the step timeout", async () => {
    const taskPath = await writeTask("setup-hang", (t) => {
      t.limits.stepTimeoutMs = 1000;
      t.setup = [{ type: "fixtureApi", method: "POST", path: "/__fixture/hang" }];
    });
    const started = Date.now();
    const { run: r, exitCode } = await run(taskPath, { allowWrites: true });
    expect(Date.now() - started).toBeLessThan(15_000);
    expect(exitCode).toBe(EXIT.RUN_FAILED);
    expect(r.execution.failure).toMatchObject({ stepId: "(setup)", category: "environment" });
  });

  it("a cleanup call that never answers is reported as failed cleanup within the step timeout", async () => {
    const taskPath = await writeTask("cleanup-hang", (t) => {
      t.limits.stepTimeoutMs = 2000;
      t.cleanup = [{ type: "fixtureApi", method: "POST", path: "/__fixture/hang" }];
    });
    const started = Date.now();
    const { run: r } = await run(taskPath, { allowWrites: true });
    expect(Date.now() - started).toBeLessThan(25_000);
    expect(r.cleanup).toMatchObject({ status: "failed", residualChanges: true });
  });

  it("a run whose action ledger could not be saved fails and can't be approved", async () => {
    const taskPath = await writeTask("ledger-fails", (t) => {
      delete t.scenarios.recovery;
    });
    flags.failLedger = true;
    const { run: r, exitCode } = await run(taskPath, { allowWrites: true });
    flags.failLedger = false;
    expect(r.execution.status).toBe("completed");
    expect(r.verification.status).toBe("pass");
    expect(r.evidenceError).toMatch(/actions\.json could not be written/);
    expect(exitCode).toBe(EXIT.RUN_FAILED);
    await expect(approveBaseline(dataDir, r.runId)).rejects.toThrow(/evidence is incomplete/);
  });
});
