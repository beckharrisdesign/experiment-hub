/**
 * List the Search Console properties the readout's Google account can read,
 * written exactly as lib/organic/registry.ts expects them (tasks 2.6):
 *
 *   op run --env-file=.env.local -- pnpm tsx scripts/organic/sites.ts
 */
import { describeSourceError } from "../../lib/organic/errors";
import { accessToken, googleJson, readoutCredentials } from "../../lib/organic/google";

interface SitesResponse {
  siteEntry?: { siteUrl: string; permissionLevel: string }[];
}

async function main(): Promise<void> {
  const token = await accessToken(readoutCredentials(), fetch);
  const res = await googleJson<SitesResponse>("https://searchconsole.googleapis.com/webmasters/v3/sites", token, fetch);
  const sites = (res.siteEntry ?? []).sort((a, b) => a.siteUrl.localeCompare(b.siteUrl));
  if (sites.length === 0) {
    console.log("This Google account can't read any Search Console properties.");
    return;
  }
  console.log("| Registry value (searchConsole.site) | Permission |");
  console.log("| --- | --- |");
  for (const s of sites) console.log(`| ${s.siteUrl} | ${s.permissionLevel} |`);
}

main().catch((err: unknown) => {
  console.error(describeSourceError(err, { source: "Search Console" }));
  process.exit(1);
});
