/**
 * POST /api/admin/openrouter-probe — the production check for the shared
 * OpenRouter key (openrouter-shared-service, spec scenario 1.11, design D7).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const runOpenRouterProbe = vi.fn();
vi.mock("@/lib/openrouter-probe", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/openrouter-probe")>()),
  runOpenRouterProbe: (...args: unknown[]) => runOpenRouterProbe(...args),
}));

const { POST } = await import("@/app/api/admin/openrouter-probe/route");

const SECRET = "test-admin-secret";
const URL = "https://labs.beckharrisdesign.com/api/admin/openrouter-probe";

function probe(token?: string) {
  return POST(new NextRequest(URL, { method: "POST", headers: token ? { authorization: `Bearer ${token}` } : {} }));
}

describe("POST /api/admin/openrouter-probe", () => {
  beforeEach(() => vi.stubEnv("ADMIN_SECRET", SECRET));
  afterEach(() => {
    vi.unstubAllEnvs();
    runOpenRouterProbe.mockReset();
  });

  it("refuses without the admin secret and spends nothing", async () => {
    expect((await probe()).status).toBe(401);
    expect((await probe("wrong")).status).toBe(401);
    expect(runOpenRouterProbe).not.toHaveBeenCalled();
  });

  it("returns the model, answer, cost and time, never the key", async () => {
    runOpenRouterProbe.mockResolvedValue({
      ok: true,
      text: " probe ok\n",
      model: "mistralai/mistral-nemo",
      generationId: "gen-1",
      costUsd: 0.0000004,
      inputTokens: 10,
      outputTokens: 3,
      ms: 420,
    });
    const response = await probe(SECRET);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true, model: "mistralai/mistral-nemo", answer: "probe ok", costUsd: 0.0000004, ms: 420 });
  });

  it("passes a failure through by reason", async () => {
    runOpenRouterProbe.mockResolvedValue({ ok: false, reason: "not-configured", message: "OPENROUTER_API_KEY is not set" });
    const notConfigured = await probe(SECRET);
    expect(notConfigured.status).toBe(503);
    expect(await notConfigured.json()).toMatchObject({ ok: false, reason: "not-configured" });

    runOpenRouterProbe.mockResolvedValue({ ok: false, reason: "out-of-credit", status: 402, message: "Insufficient credits" });
    expect((await probe(SECRET)).status).toBe(502);
  });
});
