#!/usr/bin/env node
/**
 * Vercel build: copy static assets to dist and inject Supabase config into config.js.
 * Run from landing folder: node scripts/build.js
 */
const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "..");
const dist = path.join(root, "dist");
const events = require("../analytics-events.json");

// The BHD Labs property on the production deploy, Labs (dev) everywhere else
// (instrument-level-one D3, the hub's rule in lib/analytics/traffic.ts).
const GA_PRODUCTION_ID = "G-120M120GDY";
const GA_DEV_ID = "G-4P9SE74BPG";
const ANALYTICS_PLACEHOLDER = "<!-- analytics -->";

function measurementIdFor(vercelEnv) {
  return vercelEnv === "production" ? GA_PRODUCTION_ID : GA_DEV_ID;
}

/**
 * The Google tag for this deploy. `set` carries the traffic label (Google maps
 * traffic_type to its own `tt` field). `set` drops a custom parameter like
 * experiment_slug, so the slug goes on `config`, which puts it on the page view
 * and Analytics' automatic events. Internal and dev page views also carry
 * `debug_mode`, for DebugView.
 */
function tagSnippet(vercelEnv) {
  const id = measurementIdFor(vercelEnv);
  const isProduction = vercelEnv === "production";
  return [
    `<script async src="https://www.googletagmanager.com/gtag/js?id=${id}"></script>`,
    `<script src="traffic.js"></script>`,
    "<script>",
    "  window.dataLayer = window.dataLayer || [];",
    "  function gtag() { dataLayer.push(arguments); }",
    `  window.BDE_ANALYTICS = { slug: ${JSON.stringify(events.slug)}, traffic: bdeTraffic.current(${isProduction}) };`,
    "  gtag('js', new Date());",
    "  gtag('set', { experiment_slug: BDE_ANALYTICS.slug, traffic_type: BDE_ANALYTICS.traffic });",
    "  var config = { experiment_slug: BDE_ANALYTICS.slug };",
    "  if (BDE_ANALYTICS.traffic !== 'visitor') config.debug_mode = true;",
    `  gtag('config', ${JSON.stringify(id)}, config);`,
    "</script>",
  ].join("\n  ");
}

module.exports = { GA_PRODUCTION_ID, GA_DEV_ID, ANALYTICS_PLACEHOLDER, measurementIdFor, tagSnippet };

if (require.main !== module) return;

if (!fs.existsSync(dist)) {
  fs.mkdirSync(dist, { recursive: true });
}

// Copy static files
["index.html", "script.js", "traffic.js"].forEach((file) => {
  fs.copyFileSync(path.join(root, file), path.join(dist, file));
});

// The Google tag goes where index.html marks it.
const indexPath = path.join(dist, "index.html");
const indexHtml = fs.readFileSync(indexPath, "utf8");
if (!indexHtml.includes(ANALYTICS_PLACEHOLDER)) {
  console.error(`\nBuild failed: index.html has no ${ANALYTICS_PLACEHOLDER} marker for the Google tag.\n`);
  process.exit(1);
}
fs.writeFileSync(indexPath, indexHtml.replace(ANALYTICS_PLACEHOLDER, tagSnippet(process.env.VERCEL_ENV)), "utf8");

// Write config.js with Supabase credentials (publishable key — safe for browser)
const supabaseUrl = (process.env.SUPABASE_URL || "").trim();
const supabaseKey = (process.env.SUPABASE_PUBLISHABLE_KEY || "").trim();
const configContent = `// Injected at build time. Publishable key only — safe to expose in browser.
window.SUPABASE_URL = ${JSON.stringify(supabaseUrl)};
window.SUPABASE_PUBLISHABLE_KEY = ${JSON.stringify(supabaseKey)};
`;
fs.writeFileSync(path.join(dist, "config.js"), configContent, "utf8");

// Guard: fail the build if any localhost: URL slipped in (e.g. from Figma Desktop MCP server)
const htmlOut = fs.readFileSync(path.join(dist, "index.html"), "utf8");
if (htmlOut.includes("localhost:")) {
  console.error("\nBuild failed: index.html contains a localhost: URL.");
  console.error(
    "Figma Desktop MCP assets (localhost:3845) must not reach production.",
  );
  console.error(
    "Replace localhost: image <img> tags with inline SVGs or hosted assets before deploying.\n",
  );
  process.exit(1);
}

console.log(
  "Build complete: dist/ (SUPABASE_URL =",
  supabaseUrl || "(not set)",
  ", Google tag",
  measurementIdFor(process.env.VERCEL_ENV),
  ")",
);
