## Human anchor

> Lets start a proposal to wire in openrouter to the hub shared services -- I have created my key and added it to 1password vault already

— Katy, 2026-12-10

## Outcomes

- **Who:** Katy, and the agents building hub experiments for her.
- **Job:** Call any model OpenRouter offers from an experiment's server code, using the hub's one shared key, the same way experiments already share Stripe, Resend and Supabase.
- **Done when:**
  - Server code in any hub experiment can call an OpenRouter model by importing one module and passing a model ID and the experiment's name. No experiment needs its own key.
  - Katy can see what each experiment spent, and which experiment made each call.
  - With `OPENROUTER_API_KEY` unset, the module reports "not configured" instead of throwing. The calling route then behaves the way the hub's routes already do when a model key is missing.
  - `scripts/sync-secrets.sh` pushes the key from the vault to Vercel, and `.env.example` lists it with its vault path, what uses it, and how to rotate it.
  - A probe run from Katy's terminal, and the same call on production (admin-only), each get an answer from one cheap model. Previews get no model keys, by the hub's existing rule, so the deployed check runs on production.
  - The test suite passes with no key set.
- **Not doing:**
  - Moving any existing caller. The ELK composer, the ESP vision pass and comps, Dropzone extraction, PDF suggest and the seed organizer keep their direct OpenAI or Anthropic keys. Moving one is its own change, checked on stored inputs the way the gpt-5 replacement probe was.
  - Calls from the browser. The module is server-only, and the hub's content security policy stays as it is.
  - A spending cap in code. The limit goes on the key in OpenRouter's dashboard, where Katy sets it.
  - Routing rules: which model a job uses, or OpenRouter falling back to another provider. Each caller names its own model.
  - An SDK. Plain `fetch`, like the hub's existing model adapters.

## Why

Each model provider in the hub is a separate account, vault item, sync entry and adapter. Today that's OpenAI and Anthropic. Trying a model from a third provider (Google, Mistral, an open-weight model) means setting all four up again, before anyone knows whether the model is any good for the job.

OpenRouter is one endpoint and one key in front of most providers. It takes the same Chat Completions request body that the ESP vision pass and the ELK composer already send. So one shared module makes any of those models one model ID away, and comparing models becomes a config change instead of a new integration.

The key is already in the vault. What's missing is the hub side: the shared module, the sync entry and the registry entry.

## What changes

- **A shared OpenRouter module (`lib/openrouter.ts`), server-only.** It reads `OPENROUTER_API_KEY` and is null when the key is unset, as `lib/stripe.ts` is. It exposes one call: Chat Completions with a model ID, messages, and optionally a JSON-schema response format. Every call names its experiment.
- **Every call says which experiment made it.** This does the job workspaces do for Anthropic (`lib/anthropic-workspace.ts`): one key, with spend visible per experiment. OpenRouter's docs split spend only by API key: the app-attribution headers and the request's `user` field don't show up in its activity data. So design picks between one key per experiment (created under a management key, each with its own credit limit) and the hub recording each call's cost and experiment itself, using the cost OpenRouter returns with every answer.
- **The key is synced and registered.** It's added to the `scripts/sync-secrets.sh` manifest (Vercel target, like the other model keys), and gets an OpenRouter section in `.env.example`.
- **A probe script** (`scripts/openrouter-probe.ts`, run through a `run-*.sh` wrapper from Katy's terminal) makes one live call and prints the model, cost and time. It proves the key and the attribution before anything depends on them.

## Capabilities

### New Capabilities

- `openrouter-client`: the hub's shared OpenRouter access. Covers the server-only module, naming the experiment on every call, the "not configured" state when the key is missing, and the sync and registry entries. At most five requirements.

### Modified Capabilities

None. `secret-sync` and `secret-references` already require that every synced credential has a manifest entry and a written rotation path. This change adds an entry under those rules and leaves the rules alone.

## Impact

- **Code:** new `lib/openrouter.ts` and its test; new `scripts/openrouter-probe.ts` and `scripts/run-openrouter-probe.sh`.
- **Configuration:** one line in the `scripts/sync-secrets.sh` manifest; a new OpenRouter section in `.env.example`; `OPENROUTER_API_KEY` on Vercel after Katy runs the sync. No GitHub Actions secret, because no workflow calls a model.
- **Vault:** nothing new. The item is "OpenRouter — API Key — BHD Labs", referenced by its ID because op:// references can't carry the em dashes in its title: `op://BHD Labs/bfvtju47rvsos6y3kp4kg2ly44/credential` (confirmed from Katy's terminal 2026-12-10, resolves to a 73-character key).
- **UI:** none, so no Figma round.
- **Order:** independent of the open changes. This change has no consumers. The first experiment to use the module does so in its own change.

## Optional links

- Patterns it follows: [lib/stripe.ts](../../../lib/stripe.ts) (shared client, null when unconfigured), [lib/anthropic-workspace.ts](../../../lib/anthropic-workspace.ts) (spend per experiment on one key), [scripts/run-openai-model-probe.sh](../../../scripts/run-openai-model-probe.sh) (a vault-keyed probe run from Katy's terminal)
- Registry: [.env.example](../../../.env.example), OpenAI and Anthropic sections
