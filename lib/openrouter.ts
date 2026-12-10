/**
 * The hub's shared OpenRouter client (server-only): one key in front of most
 * model providers, for every hub experiment (openspec change
 * openrouter-shared-service).
 *
 * Every call names the experiment that made it, and every call (failures
 * included) is written to `openrouter_calls` with the cost OpenRouter reports.
 * OpenRouter itself splits spend only by API key, so the `openrouter_spend`
 * view in the hub's Supabase is where spend per experiment is read (design D4).
 *
 * Nothing here throws: a missing key, a refused call or a bad answer comes
 * back as `{ ok: false, reason }` for the caller to handle (design D2).
 */
import "server-only";
import { after } from "next/server";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminSupabaseClient } from "./supabase-admin";
import { strictJsonSchema } from "./strict-json-schema";

export const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";
/** App attribution: how the hub appears in OpenRouter's own app listings. Not a spend split. */
export const OPENROUTER_REFERER = "https://labs.beckharrisdesign.com";
export const OPENROUTER_TITLE = "BHD Labs hub";
const DEFAULT_TIMEOUT_MS = 60_000;
/** The shape of a `repo` slug in the BHD Labs Database. */
const EXPERIMENT_SLUG = /^[a-z0-9][a-z0-9-]{0,79}$/;

export type OpenRouterContentPart =
  | { type: "text"; text: string }
  | { type: "image_url"; image_url: { url: string } };

export interface OpenRouterMessage {
  role: "system" | "user" | "assistant";
  content: string | OpenRouterContentPart[];
}

export interface OpenRouterRequest<T = unknown> {
  /** The experiment's `repo` slug. Spend is recorded against it. */
  experiment: string;
  /** An OpenRouter model ID, e.g. "mistralai/mistral-nemo". */
  model: string;
  messages: OpenRouterMessage[];
  /** Ask for JSON matching this schema; the answer is checked against it before it's returned. */
  schema?: z.ZodType<T>;
  /** Name for the schema in the request (letters, digits, _ and -). Defaults to "answer". */
  schemaName?: string;
  maxTokens?: number;
  temperature?: number;
  timeoutMs?: number;
}

export type OpenRouterFailureReason =
  | "not-configured"
  | "bad-request"
  | "bad-key"
  | "out-of-credit"
  | "rate-limited"
  | "bad-output"
  | "error";

export interface OpenRouterSuccess<T> {
  ok: true;
  text: string;
  /** The parsed answer, when a schema was given. */
  data?: T;
  /** The model that answered (may differ from the one asked for, e.g. a dated ID). */
  model: string;
  generationId: string | null;
  /** USD, as OpenRouter reported it; null when the answer carried no cost. */
  costUsd: number | null;
  inputTokens: number | null;
  outputTokens: number | null;
  ms: number;
}

export interface OpenRouterFailure {
  ok: false;
  reason: OpenRouterFailureReason;
  status?: number;
  message: string;
  /** Set when the model did answer and was charged, but the answer was unusable (bad-output). */
  spent?: Omit<OpenRouterSuccess<never>, "ok" | "text" | "data">;
}

export type OpenRouterResult<T = unknown> = OpenRouterSuccess<T> | OpenRouterFailure;

type Env = Record<string, string | undefined>;

function apiKey(env: Env): string | undefined {
  return env.OPENROUTER_API_KEY?.trim() || undefined;
}

/** True when OPENROUTER_API_KEY is set. Read on every call, so a key set after import counts. */
export function isOpenRouterConfigured(env: Env = process.env): boolean {
  return apiKey(env) !== undefined;
}

/** The request body sent to OpenRouter; exported so a test can pin it. */
export function openRouterBody(request: OpenRouterRequest) {
  const { experiment, model, messages, schema, schemaName, maxTokens, temperature } = request;
  return {
    model,
    messages,
    // Shows up as the end-user identity upstream; OpenRouter doesn't split spend by it.
    user: experiment,
    usage: { include: true },
    ...(maxTokens !== undefined ? { max_tokens: maxTokens } : {}),
    ...(temperature !== undefined ? { temperature } : {}),
    ...(schema
      ? {
          response_format: {
            type: "json_schema",
            json_schema: { name: schemaName ?? "answer", strict: true, schema: strictJsonSchema(z.toJSONSchema(schema)) },
          },
          // Route only to endpoints that honour every parameter, the schema included.
          provider: { require_parameters: true },
        }
      : {}),
  };
}

/** Map a refused call to a reason (design D2). */
export function failureReason(status: number, body: string): OpenRouterFailureReason {
  if (status === 401) return "bad-key";
  if (status === 402) return "out-of-credit";
  // The docs disagree on 402 vs 403 for a spent key or budget limit; a 403 that names one counts.
  if (status === 403 && /limit|budget|credit/i.test(body)) return "out-of-credit";
  if (status === 429) return "rate-limited";
  return "error";
}

function errorMessage(body: string, fallback: string): string {
  try {
    const parsed = JSON.parse(body) as { error?: { message?: unknown } };
    if (typeof parsed.error?.message === "string") return parsed.error.message.slice(0, 300);
  } catch {
    /* not JSON */
  }
  return (body || fallback).slice(0, 300);
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function numberOrNull(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

/** One `openrouter_calls` row; exported so a test can pin it. */
export interface CallRecord {
  experiment: string;
  requested_model: string;
  model: string | null;
  generation_id: string | null;
  ok: boolean;
  reason: OpenRouterFailureReason | null;
  status: number | null;
  input_tokens: number | null;
  output_tokens: number | null;
  cost_usd: number | null;
  ms: number;
}

export function callRecord(request: OpenRouterRequest, result: OpenRouterResult, elapsedMs = 0): CallRecord {
  const spent = result.ok ? result : result.spent;
  return {
    experiment: request.experiment,
    requested_model: request.model,
    model: spent?.model ?? null,
    generation_id: spent?.generationId ?? null,
    ok: result.ok,
    reason: result.ok ? null : result.reason,
    status: result.ok ? 200 : (result.status ?? null),
    input_tokens: spent?.inputTokens ?? null,
    output_tokens: spent?.outputTokens ?? null,
    cost_usd: spent?.costUsd ?? null,
    ms: spent?.ms ?? elapsedMs,
  };
}

/** Write one ledger row. Never throws; resolves to where it went. */
export async function recordCall(
  row: CallRecord,
  db: SupabaseClient | null = createAdminSupabaseClient(),
): Promise<"db" | "log" | "failed"> {
  try {
    if (!db) {
      console.info(`[openrouter] ${JSON.stringify(row)}`);
      return "log";
    }
    const { error } = await db.from("openrouter_calls").insert(row);
    if (error) throw error;
    return "db";
  } catch (error: unknown) {
    console.error(`[openrouter] couldn't record a call for ${row.experiment}:`, messageOf(error));
    return "failed";
  }
}

export interface OpenRouterDeps {
  env?: Env;
  fetch?: typeof fetch;
  /** Where the ledger row goes. Defaults to after() inside a request, else awaited. */
  record?: (row: CallRecord) => Promise<unknown> | void;
}

async function defaultRecord(row: CallRecord): Promise<void> {
  try {
    // Inside a request: write after the response is sent, so the caller never waits on it.
    after(() => recordCall(row));
  } catch {
    // Outside a request (scripts, tests) after() throws: write now, so a short-lived
    // process doesn't exit before the row lands.
    await recordCall(row);
  }
}

/**
 * Call one OpenRouter model as `experiment`. Never throws.
 *
 * With no key, or a missing or malformed experiment name, nothing is sent and
 * nothing is recorded. Every call that is sent is recorded, whatever its outcome.
 */
export async function openRouterChat<T = unknown>(
  request: OpenRouterRequest<T>,
  deps: OpenRouterDeps = {},
): Promise<OpenRouterResult<T>> {
  const env = deps.env ?? process.env;
  const key = apiKey(env);
  if (!key) return { ok: false, reason: "not-configured", message: "OPENROUTER_API_KEY is not set" };

  if (typeof request.experiment !== "string" || !EXPERIMENT_SLUG.test(request.experiment)) {
    console.error(`[openrouter] refused a call with no valid experiment name (model ${request.model})`);
    return { ok: false, reason: "bad-request", message: "every call must name its experiment by its repo slug" };
  }

  const doFetch = deps.fetch ?? fetch;
  const started = Date.now();
  let result: OpenRouterResult<T>;
  try {
    const response = await doFetch(OPENROUTER_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
        "HTTP-Referer": OPENROUTER_REFERER,
        "X-OpenRouter-Title": OPENROUTER_TITLE,
      },
      body: JSON.stringify(openRouterBody(request)),
      signal: AbortSignal.timeout(request.timeoutMs ?? DEFAULT_TIMEOUT_MS),
    });
    const body = await response.text();
    if (!response.ok) {
      result = {
        ok: false,
        reason: failureReason(response.status, body),
        status: response.status,
        message: errorMessage(body, response.statusText),
      };
    } else {
      result = parseAnswer<T>(body, request, Date.now() - started);
    }
  } catch (error: unknown) {
    result = { ok: false, reason: "error", message: messageOf(error).slice(0, 300) };
  }

  if (!result.ok) {
    console.error(`[openrouter] ${request.experiment} · ${request.model} · ${result.reason}: ${result.message}`);
  }
  await (deps.record ?? defaultRecord)(callRecord(request, result, Date.now() - started));
  return result;
}

interface ChatCompletion {
  id?: string;
  model?: string;
  choices?: { message?: { content?: unknown } }[];
  usage?: { prompt_tokens?: unknown; completion_tokens?: unknown; cost?: unknown };
  error?: { message?: unknown; code?: unknown };
}

function parseAnswer<T>(body: string, request: OpenRouterRequest<T>, ms: number): OpenRouterResult<T> {
  let completion: ChatCompletion;
  try {
    completion = JSON.parse(body) as ChatCompletion;
  } catch {
    return { ok: false, reason: "error", status: 200, message: "OpenRouter's answer was not JSON" };
  }
  // A provider error can arrive inside a 200.
  if (completion.error) {
    return {
      ok: false,
      reason: "error",
      status: typeof completion.error.code === "number" ? completion.error.code : 200,
      message: String(completion.error.message ?? "provider error").slice(0, 300),
    };
  }
  const content = completion.choices?.[0]?.message?.content;
  const text = typeof content === "string" ? content : "";
  const spent = {
    model: completion.model ?? request.model,
    generationId: completion.id ?? null,
    costUsd: numberOrNull(completion.usage?.cost),
    inputTokens: numberOrNull(completion.usage?.prompt_tokens),
    outputTokens: numberOrNull(completion.usage?.completion_tokens),
    ms,
  };
  const base = { ok: true as const, text, ...spent };
  if (!request.schema) return base;

  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return { ok: false, reason: "bad-output", status: 200, message: "the answer was not JSON", spent };
  }
  const parsed = request.schema.safeParse(json);
  if (!parsed.success) {
    return { ok: false, reason: "bad-output", status: 200, message: parsed.error.message.slice(0, 300), spent };
  }
  return { ...base, data: parsed.data };
}
