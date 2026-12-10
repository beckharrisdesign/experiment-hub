## Context

The hub calls models two ways today. The ESP vision pass and the ELK composer use plain `fetch` against OpenAI's Chat Completions. Dropzone uses plain `fetch` against Anthropic's Messages API, with one org key split into workspaces (`lib/anthropic-workspace.ts`). Each provider has its own vault item, sync line and adapter. Shared services follow one pattern: a module in `lib/` reads its key from the environment, and when the key is missing it reports "not configured" instead of throwing (`lib/stripe.ts`, `lib/supabase-admin.ts`).

OpenRouter's docs (read 2026-12-10) shaped two decisions here:

- **Spend splits only by API key.** The app-attribution headers (`HTTP-Referer`, `X-OpenRouter-Title`) and the request's `user` field don't appear in its activity data. The activity API's only breakdown that could separate experiments is the key.
- **Every answer reports its own cost**, as `usage.cost` in USD. A spent key limit returns 402 (one page of the docs says 403), and a bad key returns 401.

Preview deploys get only the Supabase and Notion values. `deploy-hub.yml` keeps model and payment keys production-only, on purpose. That is why the spec's second live check runs on production, behind the admin secret, and not on a preview.

## Goals / Non-Goals

**Goals:**

- One server-only module that any hub experiment calls with a model ID, messages and its own name.
- Spend per experiment, readable by Katy, on the one shared key.
- Failures come back as values the caller handles, never as throws.
- The key synced and recorded like every other hub key.
- Two live checks: one from Katy's terminal, one against production.

**Non-Goals:**

- Moving any existing OpenAI or Anthropic caller.
- A hub page for spend. A Supabase view is the readout. A page can come later, through the Figma gate.
- Streaming, tool calls, image input, and OpenRouter's fallback across models. None of these has a caller yet.
- A spending cap in code. The limit lives on the key in OpenRouter.

## User flow / IA

Not a user-facing flow. There are three ways in:

1. **An experiment's server code** calls `openRouterChat({ experiment, model, messages, schema? })` and branches on `result.ok`.
2. **Katy, reading spend**, opens the `openrouter_spend` view in the hub's Supabase project (Table editor, or `select * from openrouter_spend`). It has one row per experiment: calls, failures, total USD, first call and last call. The `openrouter_calls` table holds the call-by-call record.
3. **Katy, checking it works**, runs `bash scripts/run-openrouter-probe.sh` from her terminal, which checks locally. `bash scripts/run-openrouter-probe.sh --prod` runs the same probe on production.

## Visual design / Figma

| Item                | Value                                                                                             |
| ------------------- | ------------------------------------------------------------------------------------------------- |
| Primary file URL    | N/A — no UI                                                                                       |
| As-is frame(s)      | N/A — no UI                                                                                       |
| Proposed frame(s)   | N/A — no UI                                                                                       |
| Libraries / version | N/A — no UI                                                                                       |
| Code Connect        | N/A — no code surface                                                                             |
| Breakpoints         | N/A — no UI                                                                                       |
| Status              | N/A — server module, a Supabase table and view, a script, and an admin-only API route. Nothing renders. |

## Decisions

**D1. One function, plain `fetch`, server-only.** `lib/openrouter.ts` exports `openRouterChat(request)` and `isOpenRouterConfigured()`. The first line is `import "server-only"`, so the build fails if a client component imports it. This adds the `server-only` package, and Vitest aliases it to an empty module. The key is read on every call, as `lib/supabase-admin.ts` does, so a key set after import still counts. The request goes to `https://openrouter.ai/api/v1/chat/completions` with `Authorization: Bearer`, `HTTP-Referer: https://labs.beckharrisdesign.com` and `X-OpenRouter-Title: BHD Labs hub`. It sends `usage: { include: true }`, so the answer carries its cost. The default timeout is 60 s, and a caller can pass its own. *Why not the `openai` SDK pointed at OpenRouter:* the hub's adapters are already plain `fetch`, and the docs describe the schema as only "very similar" to OpenAI's.

**D2. A result, never a throw.** The call returns `{ ok: true, text, data?, model, generationId, costUsd, inputTokens, outputTokens, ms }` or `{ ok: false, reason, status?, message }`. The reasons are:

| Reason           | When                                                             |
| ---------------- | ---------------------------------------------------------------- |
| `not-configured` | the key is unset. Nothing is sent.                               |
| `bad-request`    | no experiment was named, or the name isn't slug-shaped. Nothing is sent. |
| `bad-key`        | 401                                                              |
| `out-of-credit`  | 402, or 403 whose body names a key or budget limit               |
| `rate-limited`   | 429                                                              |
| `bad-output`     | a schema was given and the answer didn't parse against it        |
| `error`          | anything else: other statuses, network, timeout                  |

Every failure except `not-configured` logs one line with the experiment, the model and the reason.

**D3. The experiment is a required, slug-shaped string, not a list in code.** `experiment: string` is required, so TypeScript rejects a call that leaves it out. At runtime it must match `^[a-z0-9][a-z0-9-]{0,79}$`, the shape of a `repo` slug. Keeping a union of known experiments in code would go against `notion-only-registry`, which removed per-experiment lists from code. The name is also sent as the request's `user` field. It costs nothing, though OpenRouter doesn't show it in spend.

**D4. Spend per experiment is a hub ledger, not a key per experiment.** Every call, failures included, writes one row to a new `openrouter_calls` table, using `costUsd` straight from OpenRouter's answer. The `openrouter_spend` view groups those rows by experiment. Migration `039_openrouter_calls.sql` turns RLS on with no client policies, so only the service role can read or write, as `esp_costs` does. Recording never fails or slows the call it describes. Inside a request it runs in `after()`. Outside one (the probe) it is awaited, and errors are swallowed. A missing Supabase config, a write error or a throw each end in one log line and nothing else, the same contract as ESP's cost ledger. *Rejected: one OpenRouter key per experiment.* It would mean a management key (a key that mints keys), a vault field, a sync line and a deploy for every new experiment. That breaks the proposal's "no experiment needs its own key". The one thing it would add is a hard cap per experiment. If an experiment ever needs one, it can get its own key then, and the module would take that key as an override.

**D5. Structured output reuses the strict-schema transform.** When a zod `schema` is passed, the module sends `response_format: { type: "json_schema", json_schema: { name, strict: true, schema } }` built with `z.toJSONSchema`. It also sends `provider: { require_parameters: true }`, so OpenRouter routes only to endpoints that honour the schema, and it checks the answer with zod before returning `data`. Strict mode accepts only a subset of JSON Schema, so the transform that trims a schema to that subset moves from `lib/estate-sale-planner/vision/schema.ts` to `lib/strict-json-schema.ts`, and the ESP file re-exports it. ESP's behaviour doesn't change.

**D6. The key is production-only, like the other model keys.** The sync line is `OPENROUTER_API_KEY|op://BHD Labs/bfvtju47rvsos6y3kp4kg2ly44/credential|vercel`. The item is "OpenRouter — API Key — BHD Labs". It is referenced by ID because op:// references allow only letters, digits, `-`, `_`, `.` and spaces, and the title has em dashes. Confirmed from Katy's terminal 2026-12-10. `.env.example` gets an OpenRouter section: the variable, its vault path, what uses it (only the probe, until a first experiment adopts the module), how to rotate it, and where spend is read (the view and the key's limit in OpenRouter). `deploy-hub.yml` doesn't change. Previews stay without model keys.

**D7. One probe, two places.** `scripts/openrouter-probe.ts` calls `openRouterChat` as an experiment named on the command line (default `hub-probe`), with a fixed one-line prompt and a cheap model chosen when the probe is built (overridable). It prints the model, the answer, the cost and the time, never the key. `scripts/run-openrouter-probe.sh` resolves the OpenRouter key and the hub's Supabase pair from the vault and runs it locally, so the call also lands in the ledger. `--prod` instead resolves `ADMIN_SECRET` and POSTs to `https://labs.beckharrisdesign.com/api/admin/openrouter-probe`. That route checks `checkAdminAuth` (Bearer), makes the same call through the module on production's own key and ledger, and returns the same fields. It's POST because it spends money, so a prefetch or a link can't trigger it.

## Risks / Trade-offs

- **A ledger is only as complete as its callers.** Any call that bypasses `lib/openrouter.ts` is invisible to the view. OpenRouter's own activity page still shows the key's total, so the two totals can be compared, and a gap means a caller is going around the module.
- **`usage.cost` is documented as optional.** If it ever comes back missing, the row records `null`, not 0, and the view's total counts its calls separately as "unpriced". The generation lookup (`/api/v1/generation?id=`) can fill these in later if it matters.
- **The 402 vs 403 inconsistency in the docs** is handled by mapping both to `out-of-credit` when the body names a limit. The first real one gets checked against a live response.
- **The probe route is a new way to spend money from the internet.** It is guarded by the admin secret, is POST-only, uses one fixed prompt and model, and spends a fraction of a cent per call. The worst case is bounded by the key's limit in OpenRouter.
- **`strict: true` is best-effort on some providers.** The zod check on the way back catches a non-conforming answer as `bad-output`, so a bad shape never reaches the caller as `data`.
