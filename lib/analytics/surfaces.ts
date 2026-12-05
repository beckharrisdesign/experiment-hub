/**
 * The surface map, built from the Notion registry (instrument-from-day-one, D8).
 * Server-side: GET /api/analytics/surfaces serves it.
 */
import type { Registry } from "../registry/model";
import type { Surface } from "./ga";

/** Every live `Hub route` row, plus each experiment's detail page as hub traffic. */
export function surfacesFrom(registry: Registry): Surface[] {
  const surfaces: Surface[] = [];
  for (const { slug, name, assets } of Object.values(registry.experiments)) {
    for (const asset of assets) {
      if (asset.hubUse !== "Hub route" || asset.retired || !asset.identifier) continue;
      surfaces.push({ prefix: asset.identifier, slug, name, surface_type: "landing" });
    }
    surfaces.push({ prefix: `/experiments/${slug}`, slug, name, surface_type: "hub" });
  }
  return surfaces;
}
