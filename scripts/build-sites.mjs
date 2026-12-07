#!/usr/bin/env node
/**
 * Builds the static sites the hub serves into public/_sites/<slug>/
 * (bde-dither-on-hub D2), one at a time, for middleware.ts to serve:
 *
 *   best-day-ever    experiments/best-day-ever/landing  (scripts/build.js)
 *   image-dithering  experiments/image-dithering/prototype  (astro build)
 *
 *   pnpm build:sites               # what Deploy Hub's build-sites job runs
 *   pnpm build:sites --no-install  # skip Dither's install (already installed)
 *
 * Dither is its own pnpm project, not a workspace member, with its own
 * lockfile; it needs Node >= 22.23.4. public/_sites/ is gitignored.
 */
import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, rmSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const out = path.join(root, "public", "_sites");
const dither = path.join(root, "experiments", "image-dithering", "prototype");

/** Dither's production address: its canonicals, sitemap and robots name it. */
const DITHER_SITE_URL = "https://dither.beckharrisdesign.com";

function run(cmd, args, options = {}) {
  console.log(`\n$ ${cmd} ${args.join(" ")}${options.cwd ? `  (in ${path.relative(root, options.cwd)})` : ""}`);
  execFileSync(cmd, args, { stdio: "inherit", cwd: root, ...options });
}

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

run("node", [path.join("experiments", "best-day-ever", "landing", "scripts", "build.js"), path.join(out, "best-day-ever")]);

if (!process.argv.includes("--no-install")) {
  run("pnpm", ["install", "--frozen-lockfile", "--ignore-workspace"], { cwd: dither });
}
run("pnpm", ["run", "build"], {
  cwd: dither,
  env: { ...process.env, SITE_URL: DITHER_SITE_URL, BASE_PATH: "/" },
});
cpSync(path.join(dither, "dist"), path.join(out, "image-dithering"), { recursive: true });

console.log(`\nBuilt both sites into ${path.relative(root, out)}/`);
