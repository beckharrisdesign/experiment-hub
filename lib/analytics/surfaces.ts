/**
 * The surface map, built from the Notion registry (instrument-from-day-one, D8).
 * Server-side: GET /api/analytics/surfaces serves it.
 */
import type { Registry } from "../registry/model";
import type { Surface } from "./ga";

/**
 * Every live `Hub route` row, plus each public experiment's detail page as hub
 * traffic. A private experiment's detail page 404s for visitors, so it is left
 * out rather than named in a public map. Each surface carries its experiment's
 * live mirror property, if it has one (property-per-experiment D2); a
 * measurement ID is public anyway, since every page that sends to it names it.
 */
export function surfacesFrom(registry: Registry): Surface[] {
  const surfaces: Surface[] = [];
  for (const { slug, name, assets, public: isPublic } of Object.values(registry.experiments)) {
    const mirror = assets.find((a) => a.hubUse === "GA4 mirror property" && !a.retired)?.text;
    const extra = mirror ? { measurement_id: mirror } : {};
    for (const asset of assets) {
      if (asset.hubUse !== "Hub route" || asset.retired || !asset.identifier) continue;
      surfaces.push({ prefix: asset.identifier, slug, name, surface_type: "landing", ...extra });
    }
    if (isPublic) surfaces.push({ prefix: `/experiments/${slug}`, slug, name, surface_type: "hub", ...extra });
  }
  return surfaces;
}
