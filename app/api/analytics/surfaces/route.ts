/**
 * GET /api/analytics/surfaces (instrument-from-day-one, design D8).
 *
 * The route map AnalyticsTracker tags page views from: every Notion `Hub route`
 * row, plus every experiment's detail page as hub traffic for that experiment.
 * Read through `loadRegistry()` here, not in the root layout, so pages stay
 * static and a page load never waits on Notion. The tracker fetches it once
 * per tab and caches it for the tab.
 */
import { NextResponse } from "next/server";
import type { Surface } from "@/lib/analytics/ga";
import { surfacesFrom } from "@/lib/analytics/surfaces";
import { loadRegistry } from "@/lib/registry/load";

const CACHED = "public, s-maxage=300, stale-while-revalidate=86400";

/** The last map Notion gave this instance, served when Notion fails. */
let lastGood: Surface[] | null = null;

export async function GET() {
  try {
    lastGood = surfacesFrom(await loadRegistry());
  } catch (err) {
    console.error("[analytics/surfaces] registry read failed:", err instanceof Error ? err.message : err);
    if (!lastGood) {
      // No map at all: page views go out untagged and count as "unmapped".
      return NextResponse.json(
        { error: "The surface map is unavailable" },
        { status: 503, headers: { "Cache-Control": "no-store" } },
      );
    }
  }
  return NextResponse.json({ success: true, surfaces: lastGood }, { headers: { "Cache-Control": CACHED } });
}
