/**
 * POST /api/admin/openrouter-probe — one fixed OpenRouter call on this
 * deployment's own key, recorded in its own ledger (openrouter-shared-service
 * design D7). Proves production's synced key works, since previews get no
 * model keys.
 *
 * Admin-only (Bearer ADMIN_SECRET), POST-only so no prefetch or link can spend
 * money, and the prompt and model are fixed: the caller chooses nothing.
 * Run it with `bash scripts/run-openrouter-probe.sh --prod`.
 */
import { NextRequest, NextResponse } from "next/server";
import { checkAdminAuth } from "@/lib/admin-auth";
import { probeSummary, runOpenRouterProbe } from "@/lib/openrouter-probe";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const denied = checkAdminAuth(request);
  if (denied) return denied;

  const summary = probeSummary(await runOpenRouterProbe());
  const status = summary.ok ? 200 : summary.reason === "not-configured" ? 503 : 502;
  return NextResponse.json(summary, { status });
}
