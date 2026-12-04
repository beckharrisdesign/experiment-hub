#!/bin/bash
# Landing Zone dogfood check (scripts/landing-zone/dogfood.ts, tasks 4.4).
# Spends a few cents of OpenAI credit per read; stores nothing.
#
# Run from Katy's own terminal (op resolves vault keys only there):
#   bash scripts/landing-zone/run-dogfood.sh ~/Desktop/school-dates
set -euo pipefail
cd "$(dirname "$0")/../.."
FOLDER="${1:?give a folder of PDFs and screenshots}"
export OPENAI_API_KEY="$(op read 'op://BHD Labs/OpenAI/credential')"
exec npx tsx scripts/landing-zone/dogfood.ts "$FOLDER"
