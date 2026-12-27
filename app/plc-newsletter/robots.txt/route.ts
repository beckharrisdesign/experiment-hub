import { PLC_NEWS_SEARCH, robotsResponse } from "@/lib/search-files";

/** Served at the root of the experiment's own host too, by middleware.ts (lib/search-files.ts). */
export function GET() {
  return robotsResponse(PLC_NEWS_SEARCH);
}
