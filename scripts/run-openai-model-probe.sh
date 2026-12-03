#!/bin/bash
# Old OpenAI models vs their replacements on stored real inputs (scripts/openai-model-probe.ts).
# Reads the hub's Supabase (no writes) and spends about 50¢ of OpenAI credit.
#
# Run from Katy's own terminal (op resolves vault keys only there):
#   bash scripts/run-openai-model-probe.sh /path/outside/the/repo/probe.json
# One section only: PROBE_ONLY=pdf bash scripts/run-openai-model-probe.sh …
set -euo pipefail
cd "$(dirname "$0")/.."
OUT="${1:?give a JSON output path outside the repo (it holds sale contents)}"
export OPENAI_API_KEY="$(op read 'op://BHD Labs/OpenAI/credential')"
export SUPABASE_URL="https://ulqdjuiffpazzixnwwso.supabase.co"
export SUPABASE_SERVICE_ROLE_KEY="$(op read 'op://BHD Labs/Supabase experiment-hub/service role key')"
export NOTION_TOKEN="$(op read 'op://BHD Labs/Notion/token')"
export NOTION_ENTITIES_DATA_SOURCE_ID="$(op read 'op://BHD Labs/Notion/entities data source id')"
exec npx tsx scripts/openai-model-probe.ts "$OUT" "${2:-}"
