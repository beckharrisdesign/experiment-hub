/**
 * The OpenRouter probe (openrouter-shared-service design D7): one fixed, cheap
 * call that proves the key and the spend ledger work. Shared by the terminal
 * script (scripts/openrouter-probe.ts) and the admin-only production route
 * (app/api/admin/openrouter-probe), so both make exactly the same call.
 */
import "server-only";
import { openRouterChat, type OpenRouterDeps, type OpenRouterResult } from "./openrouter";

/**
 * Picked 2026-12-10 from OpenRouter's public model list: one of the cheapest
 * models that supports structured outputs, from a well-known provider
 * ($0.029 in / $0.030 out per million tokens). The probe's call costs a
 * small fraction of a cent.
 */
export const PROBE_MODEL = "mistralai/mistral-nemo";
export const PROBE_EXPERIMENT = "hub-probe";
export const PROBE_PROMPT = "Reply with exactly the words: probe ok";

export function runOpenRouterProbe(
  options: { experiment?: string; model?: string } = {},
  deps?: OpenRouterDeps,
): Promise<OpenRouterResult> {
  return openRouterChat(
    {
      experiment: options.experiment ?? PROBE_EXPERIMENT,
      model: options.model ?? PROBE_MODEL,
      messages: [{ role: "user", content: PROBE_PROMPT }],
      maxTokens: 16,
      temperature: 0,
    },
    deps,
  );
}

/** What the probe reports: never the key, never the request. */
export function probeSummary(result: OpenRouterResult) {
  return result.ok
    ? { ok: true, model: result.model, answer: result.text.trim(), costUsd: result.costUsd, ms: result.ms }
    : { ok: false, reason: result.reason, status: result.status ?? null, message: result.message };
}
