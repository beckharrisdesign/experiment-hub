#!/bin/bash
# One live OpenRouter call through lib/openrouter.ts (openrouter-shared-service, design D7).
#
# Run from Katy's own terminal (op resolves vault keys only there):
#   bash scripts/run-openrouter-probe.sh                  local, as hub-probe, on the probe model
#   bash scripts/run-openrouter-probe.sh other-name       local, as another experiment (spend split check)
#   bash scripts/run-openrouter-probe.sh --prod           the same call on production, via the admin-only route
#
# Local mode writes its row to the hub's Supabase ledger (openrouter_calls), so
# it shows in the openrouter_spend view. --prod uses production's own key and
# ledger. Neither prints a secret. Each call costs a small fraction of a cent.
set -euo pipefail
cd "$(dirname "$0")/.."

OPENROUTER_REF="op://BHD Labs/bfvtju47rvsos6y3kp4kg2ly44/credential"   # item "OpenRouter — API Key — BHD Labs"
HUB_URL="${HUB_URL:-https://labs.beckharrisdesign.com}"

if [ "${1:-}" = "--prod" ]; then
  ADMIN_SECRET="$(op read 'op://BHD Labs/BHD Labs Admin Secret/password')"
  echo "OpenRouter probe on ${HUB_URL}…"
  curl -sS -X POST "${HUB_URL}/api/admin/openrouter-probe" \
    -H "Authorization: Bearer ${ADMIN_SECRET}" \
    -w '\nHTTP %{http_code}\n'
  exit 0
fi

export OPENROUTER_API_KEY="$(op read "$OPENROUTER_REF")"
export SUPABASE_URL="https://ulqdjuiffpazzixnwwso.supabase.co"
export SUPABASE_SERVICE_ROLE_KEY="$(op read 'op://BHD Labs/Supabase experiment-hub/service role key')"
# lib/openrouter.ts imports "server-only", which only resolves outside a client
# bundle under the react-server condition.
exec npx tsx --conditions=react-server scripts/openrouter-probe.ts "$@"
