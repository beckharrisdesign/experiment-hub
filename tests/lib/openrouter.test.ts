/**
 * lib/openrouter.ts — the hub's shared OpenRouter client
 * (openspec/changes/openrouter-shared-service, spec openrouter-client).
 * fetch and the ledger are injected; nothing here reaches OpenRouter or Supabase.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  OPENROUTER_URL,
  callRecord,
  failureReason,
  isOpenRouterConfigured,
  openRouterBody,
  openRouterChat,
  recordCall,
  type CallRecord,
  type OpenRouterRequest,
} from "@/lib/openrouter";

const ENV = { OPENROUTER_API_KEY: "sk-or-test" };

const REQUEST: OpenRouterRequest = {
  experiment: "estate-sale-planner",
  model: "mistralai/mistral-nemo",
  messages: [{ role: "user", content: "hello" }],
};

function completion(content: string, extra: Record<string, unknown> = {}) {
  return {
    id: "gen-123",
    model: "mistralai/mistral-nemo-2407",
    choices: [{ message: { role: "assistant", content } }],
    usage: { prompt_tokens: 12, completion_tokens: 3, cost: 0.0000012 },
    ...extra,
  };
}

function fetchReturning(status: number, body: unknown) {
  return vi.fn(async () => new Response(typeof body === "string" ? body : JSON.stringify(body), { status }));
}

function deps(fetchImpl: ReturnType<typeof vi.fn>) {
  const rows: CallRecord[] = [];
  return { rows, deps: { env: ENV, fetch: fetchImpl as unknown as typeof fetch, record: (row: CallRecord) => void rows.push(row) } };
}

afterEach(() => vi.restoreAllMocks());

describe("1.1 An experiment's route gets an answer", () => {
  it("returns the text, the answering model and the cost, and records the call", async () => {
    const f = fetchReturning(200, completion("hi there"));
    const { rows, deps: d } = deps(f);

    const result = await openRouterChat(REQUEST, d);

    expect(result).toMatchObject({
      ok: true,
      text: "hi there",
      model: "mistralai/mistral-nemo-2407",
      generationId: "gen-123",
      costUsd: 0.0000012,
      inputTokens: 12,
      outputTokens: 3,
    });
    expect(rows).toEqual([
      expect.objectContaining({ experiment: "estate-sale-planner", ok: true, cost_usd: 0.0000012, model: "mistralai/mistral-nemo-2407" }),
    ]);
  });

  it("sends the key, attribution headers, the experiment as user, and asks for the cost", async () => {
    const f = fetchReturning(200, completion("ok"));
    await openRouterChat(REQUEST, deps(f).deps);

    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(OPENROUTER_URL);
    const headers = init.headers as Record<string, string>;
    expect(headers.Authorization).toBe("Bearer sk-or-test");
    expect(headers["HTTP-Referer"]).toBe("https://labs.beckharrisdesign.com");
    expect(headers["X-OpenRouter-Title"]).toBe("BHD Labs hub");
    const body = JSON.parse(init.body as string);
    expect(body).toMatchObject({ model: REQUEST.model, user: "estate-sale-planner", usage: { include: true } });
    expect(body.response_format).toBeUndefined();
  });

  it("returns the parsed object when a schema is given, and asks only for endpoints that honour it", async () => {
    const schema = z.object({ price: z.number().min(0), label: z.string() });
    const f = fetchReturning(200, completion(JSON.stringify({ price: 12, label: "lamp" })));
    const result = await openRouterChat({ ...REQUEST, schema, schemaName: "item" }, deps(f).deps);

    expect(result).toMatchObject({ ok: true, data: { price: 12, label: "lamp" } });
    const body = JSON.parse((f.mock.calls[0] as unknown as [string, RequestInit])[1].body as string);
    expect(body.provider).toEqual({ require_parameters: true });
    expect(body.response_format.json_schema).toMatchObject({ name: "item", strict: true });
    // Strict mode: every property required, no extras, no range keywords.
    expect(body.response_format.json_schema.schema).toMatchObject({ additionalProperties: false, required: ["price", "label"] });
    expect(body.response_format.json_schema.schema.properties.price.minimum).toBeUndefined();
  });

  it("calls an answer that doesn't match the schema bad-output, and still records what it cost", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const schema = z.object({ price: z.number() });
    const f = fetchReturning(200, completion(JSON.stringify({ price: "twelve" })));
    const { rows, deps: d } = deps(f);

    const result = await openRouterChat({ ...REQUEST, schema }, d);

    expect(result).toMatchObject({ ok: false, reason: "bad-output" });
    expect(result).not.toHaveProperty("data");
    expect(rows[0]).toMatchObject({ ok: false, reason: "bad-output", cost_usd: 0.0000012 });
  });

  it("records an answer with no cost as unpriced, not free", async () => {
    const f = fetchReturning(200, completion("ok", { usage: { prompt_tokens: 1, completion_tokens: 1 } }));
    const { rows, deps: d } = deps(f);
    const result = await openRouterChat(REQUEST, d);
    expect(result).toMatchObject({ ok: true, costUsd: null });
    expect(rows[0].cost_usd).toBeNull();
  });
});

describe("1.4 A call with no experiment is refused", () => {
  it.each(["", "Estate Sale", "../etc", "x".repeat(81)])("sends nothing for experiment %j", async (experiment) => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const f = fetchReturning(200, completion("ok"));
    const { rows, deps: d } = deps(f);

    const result = await openRouterChat({ ...REQUEST, experiment }, d);

    expect(result).toMatchObject({ ok: false, reason: "bad-request" });
    expect(f).not.toHaveBeenCalled();
    expect(rows).toHaveLength(0);
  });

  it("is a type error to leave the experiment out", () => {
    // @ts-expect-error — experiment is required
    const request: OpenRouterRequest = { model: "m", messages: [] };
    expect(request).toBeDefined();
  });
});

describe("1.5 No key means not configured", () => {
  it("returns not-configured and makes no request", async () => {
    const f = fetchReturning(200, completion("ok"));
    const rows: CallRecord[] = [];
    const result = await openRouterChat(REQUEST, { env: {}, fetch: f as unknown as typeof fetch, record: (r) => void rows.push(r) });

    expect(result).toMatchObject({ ok: false, reason: "not-configured" });
    expect(f).not.toHaveBeenCalled();
    expect(rows).toHaveLength(0);
    expect(isOpenRouterConfigured({})).toBe(false);
    expect(isOpenRouterConfigured({ OPENROUTER_API_KEY: "  " })).toBe(false);
    expect(isOpenRouterConfigured(ENV)).toBe(true);
  });
});

describe("1.6 Out of credit is named", () => {
  it("maps refusals to named reasons", () => {
    expect(failureReason(401, "")).toBe("bad-key");
    expect(failureReason(402, "")).toBe("out-of-credit");
    expect(failureReason(403, '{"error":{"message":"Key limit exceeded","metadata":{"limit_source":"openrouter_key_limit"}}}')).toBe("out-of-credit");
    expect(failureReason(403, '{"error":{"message":"Flagged by moderation"}}')).toBe("error");
    expect(failureReason(429, "")).toBe("rate-limited");
    expect(failureReason(500, "")).toBe("error");
  });

  it("returns out-of-credit with OpenRouter's message, logs the experiment and model, and records it", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const f = fetchReturning(402, { error: { code: 402, message: "Insufficient credits" } });
    const { rows, deps: d } = deps(f);

    const result = await openRouterChat(REQUEST, d);

    expect(result).toEqual({ ok: false, reason: "out-of-credit", status: 402, message: "Insufficient credits" });
    expect(log.mock.calls.flat().join(" ")).toMatch(/estate-sale-planner.*mistralai\/mistral-nemo.*out-of-credit/);
    expect(rows[0]).toMatchObject({ ok: false, reason: "out-of-credit", status: 402, cost_usd: null });
  });

  it("never throws on a network failure or a provider error inside a 200", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const down = vi.fn(async () => {
      throw new TypeError("fetch failed");
    });
    await expect(openRouterChat(REQUEST, deps(down).deps)).resolves.toMatchObject({ ok: false, reason: "error", message: "fetch failed" });

    const providerError = fetchReturning(200, { error: { code: 502, message: "upstream down" } });
    await expect(openRouterChat(REQUEST, deps(providerError).deps)).resolves.toMatchObject({ ok: false, reason: "error", status: 502 });
  });
});

describe("1.3 Two experiments' spend shows separately (the ledger)", () => {
  it("writes one row per call, keyed by experiment", () => {
    expect(
      callRecord({ ...REQUEST, experiment: "etsy-listing-kit" }, { ok: false, reason: "rate-limited", status: 429, message: "slow down" }, 40),
    ).toEqual({
      experiment: "etsy-listing-kit",
      requested_model: "mistralai/mistral-nemo",
      model: null,
      generation_id: null,
      ok: false,
      reason: "rate-limited",
      status: 429,
      input_tokens: null,
      output_tokens: null,
      cost_usd: null,
      ms: 40,
    });
  });

  it("never fails the call when the ledger can't be written; it logs", async () => {
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    const row = callRecord(REQUEST, { ok: false, reason: "error", message: "x" });
    const failing = { from: () => ({ insert: async () => ({ error: { message: "relation openrouter_calls does not exist" } }) }) } as unknown as SupabaseClient;
    await expect(recordCall(row, failing)).resolves.toBe("failed");
    const throwing = { from: () => { throw new Error("boom"); } } as unknown as SupabaseClient;
    await expect(recordCall(row, throwing)).resolves.toBe("failed");
    expect(err).toHaveBeenCalledTimes(2);
  });

  it("logs the row when Supabase isn't configured, and writes it when it is", async () => {
    vi.spyOn(console, "info").mockImplementation(() => {});
    const row = callRecord(REQUEST, { ok: false, reason: "error", message: "x" });
    await expect(recordCall(row, null)).resolves.toBe("log");
    const insert = vi.fn(async () => ({ error: null }));
    const db = { from: vi.fn(() => ({ insert })) } as unknown as SupabaseClient;
    await expect(recordCall(row, db)).resolves.toBe("db");
    expect((db as unknown as { from: ReturnType<typeof vi.fn> }).from).toHaveBeenCalledWith("openrouter_calls");
    expect(insert).toHaveBeenCalledWith(row);
  });
});

describe("request body", () => {
  it("passes max tokens and temperature through only when given", () => {
    expect(openRouterBody(REQUEST)).not.toHaveProperty("max_tokens");
    expect(openRouterBody({ ...REQUEST, maxTokens: 16, temperature: 0 })).toMatchObject({ max_tokens: 16, temperature: 0 });
  });
});
