#!/bin/bash
# Landing Zone dogfood check (scripts/landing-zone/dogfood.ts, tasks 4.4).
# Spends a few cents of model credit per read; stores nothing. Reads with
# Anthropic when its vault item is filled in (as the page does), else OpenAI.
#
# Run from Katy's own terminal (op resolves vault keys only there):
#   bash scripts/landing-zone/run-dogfood.sh ~/Desktop/school-dates
set -euo pipefail
cd "$(dirname "$0")/../.."
FOLDER="${1:?give a folder of PDFs and screenshots}"
# Each key is optional on its own; the read needs at least one.
if ANTHROPIC_API_KEY="$(op read 'op://BHD Labs/Anthropic API Key/credential' 2>/dev/null)"; then export ANTHROPIC_API_KEY; else unset ANTHROPIC_API_KEY; fi
if ANTHROPIC_WORKSPACE_DROPZONE="$(op read 'op://BHD Labs/Anthropic API Key/workspace dropzone' 2>/dev/null)"; then export ANTHROPIC_WORKSPACE_DROPZONE; fi
if OPENAI_API_KEY="$(op read 'op://BHD Labs/OpenAI/credential' 2>/dev/null)"; then export OPENAI_API_KEY; else unset OPENAI_API_KEY; fi
if [ -z "${ANTHROPIC_API_KEY:-}" ] && [ -z "${OPENAI_API_KEY:-}" ]; then
  echo "Neither the Anthropic API Key nor the OpenAI vault item could be read (is op signed in?)" >&2
  exit 1
fi
exec npx tsx scripts/landing-zone/dogfood.ts "$FOLDER"
