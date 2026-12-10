## 1. User outcomes (from spec scenarios)

- [ ] 1.1 An experiment's route gets an answer: a hub server route calls the shared module with a model, a prompt and its name, and gets text (or a parsed object), the answering model and the cost back
- [ ] 1.2 The module can't be bundled into the browser: a client component importing it fails the build
- [ ] 1.3 Two experiments' spend shows separately: after the probe runs as two experiments, `openrouter_spend` shows each one's calls and cost on its own row
- [ ] 1.4 A call with no experiment is refused: TypeScript rejects a call without one, and an empty or malformed name sends nothing
- [ ] 1.5 No key means not configured: with the key unset, the caller gets "not configured" and no request leaves the server
- [ ] 1.6 Out of credit is named: a spent key limit comes back as "out of credit", and the log names the experiment and model
- [ ] 1.7 The test suite runs with no key: every test passes with `OPENROUTER_API_KEY` unset, and none calls OpenRouter
- [ ] 1.8 The sync puts the key on Vercel: `scripts/sync-secrets.sh --apply` sets `OPENROUTER_API_KEY` on the hub's project, and a second run reports it unchanged
- [ ] 1.9 The registry says where the key lives: `.env.example` has an OpenRouter section with the variable, vault path, users, rotation and where spend is read
- [ ] 1.10 The probe answers from Katy's terminal: `bash scripts/run-openrouter-probe.sh` prints the answer, model, cost and time, and never the key
- [ ] 1.11 Production answers too: `bash scripts/run-openrouter-probe.sh --prod` gets an answer through production's key, and the call is in production's ledger

## 2. Prototype shell

- [~] 2.1 N/A: this is a shared hub module, not an experiment prototype. There is no `experiments/<slug>/prototype/`.

## 3. Implementation

- [ ] 3.1 Add the `server-only` dependency (pnpm). Alias it to an empty module in `vitest.config.ts` (D1).
- [ ] 3.2 Move `strictJsonSchema` to `lib/strict-json-schema.ts`. `lib/estate-sale-planner/vision/schema.ts` re-exports it, so no ESP import changes (D5).
- [ ] 3.3 Migration `supabase/migrations/039_openrouter_calls.sql` (D4):
  - `openrouter_calls`: experiment, requested model, answering model, generation id, ok, reason, status, input and output tokens, `cost_usd` numeric (null when unpriced), ms, created_at.
  - `openrouter_spend` view, grouped by experiment: calls, failures, unpriced, total USD, first call, last call.
  - RLS on, no policies.
- [ ] 3.4 `lib/openrouter.ts`:
  - `openRouterChat` and `isOpenRouterConfigured` (D1–D3, D5)
  - result union and failure reasons (D2)
  - a slug-shaped experiment check
  - attribution headers and the `user` field
  - `usage: { include: true }`
  - a zod-checked structured output with `require_parameters`
  - ledger write via `after()`, or awaited outside a request, never failing the call (D4)
- [ ] 3.5 `tests/openrouter.test.ts`, with fetch and Supabase mocked:
  - an answer with text, data and cost
  - a missing or malformed experiment sends nothing
  - no key: not configured, no fetch
  - 401 / 402 / 403-limit / 429 / 500 / network map to their reasons
  - a schema mismatch is `bad-output`
  - a ledger row is written for both a success and a failure
  - a ledger failure doesn't fail the call
- [ ] 3.6 `app/api/admin/openrouter-probe/route.ts`: POST only, behind `checkAdminAuth`, one fixed prompt and model through the module as `hub-probe`. Returns model, answer, cost and ms, or the failure reason. Test: 401 without the secret; the module's result passed through (D7).
- [ ] 3.7 `scripts/openrouter-probe.ts` and `scripts/run-openrouter-probe.sh` (D7). Pick the default cheap model from OpenRouter's public model list when building. Local mode resolves the key and the hub Supabase pair from the vault. `--prod` resolves `ADMIN_SECRET` and POSTs to the production route. Neither prints a secret.
- [ ] 3.8 Add `OPENROUTER_API_KEY|op://BHD Labs/bfvtju47rvsos6y3kp4kg2ly44/credential|vercel` to the `scripts/sync-secrets.sh` manifest, with a comment (D6).
- [ ] 3.9 Add the OpenRouter section to `.env.example` (D6).

## 4. QA

- [ ] 4.1 Automated: `pnpm test`, typecheck and lint pass with `OPENROUTER_API_KEY` unset; CI green on the PR.
- [ ] 4.2 Build check for 1.2: a throwaway client component importing `lib/openrouter.ts` fails `next build`. Run once locally and recorded; not committed.
- [ ] 4.3 Migration 039 applied to Experiment Hub 2.0 (`ulqdjuiffpazzixnwwso`). Table and view present, RLS on with 0 policies, advisors clean for them.
- [ ] 4.4 Manual walkthrough, from Katy's terminal, in order:
  1. sync preview, then `--apply` (1.8)
  2. local probe as `hub-probe` and again as a second name (1.10, 1.3)
  3. after merge and production deploy, the `--prod` probe (1.11)
  4. `select * from openrouter_spend` shows the experiments separately (1.3)
