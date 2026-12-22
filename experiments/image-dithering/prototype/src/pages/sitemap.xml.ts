import type { APIRoute } from "astro";
import { MATERIALS } from "../lib/presets";
import { fileUrl, pageUrl } from "../lib/site";

export const GET: APIRoute = ({ site }) => {
  const home = pageUrl(site, import.meta.env.BASE_URL);
  const urls = [home, ...MATERIALS.filter((m) => m.page).map((m) => fileUrl(home, `${m.page.slug}/`)), fileUrl(home, "jpg-to-dxf/")];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${u}</loc></url>`).join("\n")}\n</urlset>\n`;
  return new Response(xml, { headers: { "Content-Type": "application/xml" } });
};
