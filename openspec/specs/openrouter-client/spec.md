# openrouter-client Specification

## Purpose
The hub's shared access to OpenRouter: one server-only module (`lib/openrouter.ts`) through which any hub experiment calls any OpenRouter model on one shared key, with every call recorded against the experiment that made it, so spend per experiment is readable even though OpenRouter splits spend only by key (openrouter-shared-service, 2026-12-10).

## Requirements

### Requirement: Any experiment calls a model through one shared module

An experiment's server code imports `lib/openrouter.ts`, passes a model ID, its messages and its own name, and gets the model's answer back. It needs no key of its own.

**Fails until:** a server route that imports only `lib/openrouter.ts` gets an answer from an OpenRouter model, and nothing under `lib/<experiment>/` reads `OPENROUTER_API_KEY`.

SHALL expose one server-only Chat Completions call that takes a model ID, messages, an experiment name and an optional JSON-schema response format.

#### Scenario: An experiment's route gets an answer

- **WHEN** a hub experiment's server route calls the shared module with a model ID, a prompt and its experiment name
- **THEN** it gets back the model's text, or the parsed object when it passed a JSON schema, along with the model that answered and the call's cost

#### Scenario: The module can't be bundled into the browser

- **WHEN** a client component imports `lib/openrouter.ts`
- **THEN** the build fails, so the key can never reach a browser

### Requirement: Katy can see what each experiment spent

Spend on the one shared key can be broken down by the experiment that made each call.

**Fails until:** after the probe has run as two different experiments, Katy can read each one's spend separately, and see which experiment each call came from.

SHALL charge every call to the experiment named on it, in a form Katy can read per experiment, and SHALL refuse a call that names no experiment.

#### Scenario: Two experiments' spend shows separately

- **WHEN** the probe runs once as one experiment and once as another
- **THEN** Katy can see each experiment's spend on its own row of the `openrouter_spend` view in the hub's Supabase

#### Scenario: A call with no experiment is refused

- **WHEN** code calls the shared module without naming an experiment
- **THEN** TypeScript rejects it, and the module sends nothing if the name is empty at runtime

### Requirement: A missing key or a refused call never breaks the caller

With no key, or when OpenRouter refuses a call, the module returns a failure the caller can handle and says why. It never throws.

**Fails until:** with `OPENROUTER_API_KEY` unset, the shared module returns "not configured" without making a network call, and the test suite passes.

SHALL return "not configured" with no network call when the key is unset, and SHALL return a named failure (bad key, out of credit, rate limited, or other) for a refused call.

#### Scenario: No key means not configured

- **WHEN** `OPENROUTER_API_KEY` is unset and an experiment calls the module
- **THEN** it gets "not configured" back, no request leaves the server, and the route handles it the way hub routes already handle a missing model key

#### Scenario: Out of credit is named

- **WHEN** OpenRouter refuses a call because the key's credit limit is spent
- **THEN** the caller gets an "out of credit" failure, and the server log names the experiment and the model

#### Scenario: The test suite runs with no key

- **WHEN** the test suite runs with `OPENROUTER_API_KEY` unset
- **THEN** every test passes and none of them calls OpenRouter

### Requirement: The key is synced and written down like every other hub key

The key goes from the vault to Vercel with the existing sync command, and `.env.example` records it.

**Fails until:** `scripts/sync-secrets.sh` lists `OPENROUTER_API_KEY` with its vault path and a Vercel target, and `.env.example` has an OpenRouter section.

SHALL list the key in the `scripts/sync-secrets.sh` manifest with a Vercel target, and in `.env.example` with its vault path, its users and how to rotate it.

#### Scenario: The sync puts the key on Vercel

- **WHEN** Katy runs `scripts/sync-secrets.sh` from her terminal
- **THEN** `OPENROUTER_API_KEY` is set on the hub's Vercel project, and a second run reports it unchanged

#### Scenario: The registry says where the key lives

- **WHEN** someone searches `.env.example` for OpenRouter
- **THEN** they find the variable name, its vault path, what uses it, and how to rotate it

### Requirement: A live probe proves the key before anything depends on it

One command from Katy's terminal makes a real call and shows what it cost. The same call run on production, behind the admin secret, shows the deployed key works too. (Not on a preview: previews deliberately get no model keys.)

**Fails until:** `scripts/run-openrouter-probe.sh` prints a model's answer, the model that answered, the cost and the time taken.

SHALL provide a vault-keyed probe that makes one live call to a cheap model and prints the answer, model, cost and time, and nothing secret.

#### Scenario: The probe answers from Katy's terminal

- **WHEN** Katy runs `scripts/run-openrouter-probe.sh`
- **THEN** it prints one model's answer, the model, the cost and the time, and never prints the key

#### Scenario: Production answers too

- **WHEN** Katy runs `scripts/run-openrouter-probe.sh --prod`, which calls the hub's admin-only probe route on production
- **THEN** it gets an answer through production's own key, and the call is in production's spend record
