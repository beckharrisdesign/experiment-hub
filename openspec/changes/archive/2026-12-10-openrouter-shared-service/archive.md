# Archive — openrouter-shared-service

**Archived:** 2026-12-10 · **Created:** 2026-12-10 · **Tasks:** 24/26 (2.1 N/A; 4.2 checked by mechanism, not a full build)
**Outcome:** SHIPPED

Live on production: any hub experiment can call any OpenRouter model through `lib/openrouter.ts` on the one shared key. Each call is recorded against the experiment that made it, and `openrouter_spend` breaks the spend down per experiment, because OpenRouter splits spend only by key. Katy capped the key at $10, a lifetime cap that doesn't reset.

**Evidence:**
- PR #771 merged as `5c52a347`; Deploy Hub run 48593882911 succeeded
- the `--prod` probe returned HTTP 200 and "probe ok" for $0.00000042
- migration `039_openrouter_calls` applied to Experiment Hub 2.0 (`ulqdjuiffpazzixnwwso`)
- `openrouter_spend` shows `hub-probe` (2 calls) and `hub-probe-split` (1 call) on separate rows
- `OPENROUTER_API_KEY` synced to Vercel production
- promoted spec `openspec/specs/openrouter-client/spec.md`

**Left open:**
- No experiment uses the module yet. The first one to adopt it does so in its own change.
- The key's $10 cap doesn't reset, so raise it on openrouter.ai once real use begins.
- 4.2 was never proven with a real `next build`, only through how the `server-only` package resolves.
