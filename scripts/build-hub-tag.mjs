#!/usr/bin/env node
/**
 * Bundles the hub's tag for static sites (lib/analytics/standalone.ts) into
 * public/_hub/tag.js, before `next build` (bde-dither-on-hub D3, task 3.3).
 *
 *   pnpm build:tag
 *
 * The bundle runs in a page the hub didn't render, so there is no Next.js to
 * inline env vars: each one the tag reads is defined as undefined, and the tag
 * decides production from the host instead.
 */
import { build } from "esbuild";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

export const HUB_TAG_OPTIONS = {
  entryPoints: [join(root, "lib/analytics/standalone.ts")],
  bundle: true,
  format: "iife",
  platform: "browser",
  target: "es2019",
  minify: true,
  legalComments: "none",
  define: {
    "process.env.NEXT_PUBLIC_VERCEL_ENV": "undefined",
    "process.env.NEXT_PUBLIC_GOOGLE_ANALYTICS_ID": "undefined",
    "process.env.NODE_ENV": '"production"',
  },
};

/** Build the tag; `write: false` returns it in memory, for tests. */
export async function bundleHubTag({ write = true } = {}) {
  const result = await build({ ...HUB_TAG_OPTIONS, outfile: join(root, "public/_hub/tag.js"), write });
  return write ? null : result.outputFiles[0].text;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await bundleHubTag();
  console.log("Built public/_hub/tag.js");
}
