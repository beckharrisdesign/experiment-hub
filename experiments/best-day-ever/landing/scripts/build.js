#!/usr/bin/env node
/**
 * Builds the waitlist page for the hub to serve at /best-day-ever/
 * (bde-dither-on-hub D1, D3, D5).
 *
 *   node scripts/build.js [outDir]     # default: dist/
 *
 * The hub's deploy runs it with outDir public/_sites/best-day-ever. It copies
 * the page, puts the hub's tag where index.html marks it, and writes config.js
 * from site.json.
 */
const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "..");
const events = require("../analytics-events.json");
const site = require("../site.json");

const ANALYTICS_PLACEHOLDER = "<!-- analytics -->";

/**
 * The hub's tag for static sites (lib/analytics/standalone.ts). It labels the
 * visit, sends the page view and gives script.js `bhdTrack`, routed to Labs
 * and Best Day Ever's own property on production and to Labs (dev) elsewhere.
 */
function tagSnippet() {
  return `<script src="/_hub/tag.js" data-experiment=${JSON.stringify(events.slug)} data-surface="landing" data-name="Best Day Ever" defer></script>`;
}

/** config.js: the Supabase project's URL and publishable key, both public by design. */
function configContent({ supabaseUrl, supabasePublishableKey }) {
  return `// From site.json. Publishable key only — safe to expose in browser.
window.SUPABASE_URL = ${JSON.stringify(supabaseUrl)};
window.SUPABASE_PUBLISHABLE_KEY = ${JSON.stringify(supabasePublishableKey)};
`;
}

module.exports = { ANALYTICS_PLACEHOLDER, tagSnippet, configContent };

if (require.main !== module) return;

const out = path.resolve(process.cwd(), process.argv[2] || path.join(root, "dist"));
fs.mkdirSync(out, { recursive: true });

// sitemap.xml and robots.txt are for its own address (lib/search-files.ts).
["index.html", "script.js", "sitemap.xml", "robots.txt"].forEach((file) => {
  fs.copyFileSync(path.join(root, file), path.join(out, file));
});

// The hub's tag goes where index.html marks it.
const indexPath = path.join(out, "index.html");
const indexHtml = fs.readFileSync(indexPath, "utf8");
if (!indexHtml.includes(ANALYTICS_PLACEHOLDER)) {
  console.error(`\nBuild failed: index.html has no ${ANALYTICS_PLACEHOLDER} marker for the hub's tag.\n`);
  process.exit(1);
}
fs.writeFileSync(indexPath, indexHtml.replace(ANALYTICS_PLACEHOLDER, tagSnippet()), "utf8");

fs.writeFileSync(path.join(out, "config.js"), configContent(site), "utf8");

// Guard: fail the build if any localhost: URL slipped in (e.g. from Figma Desktop MCP server)
const htmlOut = fs.readFileSync(indexPath, "utf8");
if (htmlOut.includes("localhost:")) {
  console.error("\nBuild failed: index.html contains a localhost: URL.");
  console.error("Figma Desktop MCP assets (localhost:3845) must not reach production.");
  console.error("Replace localhost: image <img> tags with inline SVGs or hosted assets before deploying.\n");
  process.exit(1);
}

console.log(`Build complete: ${path.relative(process.cwd(), out) || "."} (Supabase ${site.supabaseUrl}, hub tag)`);
