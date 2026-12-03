/**
 * List the Search Console properties the readout's Google account can read,
 * each written exactly as a BHD Labs Assets row's Resource identifier expects
 * it, beside the Assets row that already uses it. Then list any Search Console
 * row in Notion the account can't read (organic-readout tasks 2.6;
 * notion-only-registry task 3.4):
 *
 *   op run --env-file=.env.local -- pnpm tsx scripts/organic/sites.ts
 *
 * Reads only. The registry is loaded first, so if Notion doesn't answer this
 * stops before calling Google.
 */
import { describeSourceError } from "../../lib/organic/errors";
import { accessToken, googleJson, readoutCredentials } from "../../lib/organic/google";
import { loadRegistry, RegistryFormatError, RegistryUnavailableError, type Registry } from "../../lib/registry/load";

interface SitesResponse {
  siteEntry?: { siteUrl: string; permissionLevel: string }[];
}

/** Every Search Console row in Notion, by property: "<slug> · <row>" (retired rows marked). */
function rowsByProperty(reg: Registry): Map<string, string[]> {
  const out = new Map<string, string[]>();
  for (const exp of Object.values(reg.experiments)) {
    for (const a of exp.assets) {
      if (a.hubUse !== "Search Console property" || !a.identifier) continue;
      const label = `${exp.slug} · "${a.row}"${a.retired ? " (retired)" : ""}`;
      out.set(a.identifier, [...(out.get(a.identifier) ?? []), label]);
    }
  }
  return out;
}

async function main(): Promise<void> {
  const used = rowsByProperty(await loadRegistry());

  const token = await accessToken(readoutCredentials(), fetch);
  const res = await googleJson<SitesResponse>("https://searchconsole.googleapis.com/webmasters/v3/sites", token, fetch);
  const sites = (res.siteEntry ?? []).sort((a, b) => a.siteUrl.localeCompare(b.siteUrl));
  if (sites.length === 0) {
    console.log("This Google account can't read any Search Console properties.");
  } else {
    console.log("| Resource identifier | Permission | BHD Labs Assets row |");
    console.log("| --- | --- | --- |");
    for (const s of sites) {
      console.log(`| ${s.siteUrl} | ${s.permissionLevel} | ${(used.get(s.siteUrl) ?? ["—"]).join("; ")} |`);
    }
  }

  const readable = new Set(sites.map((s) => s.siteUrl));
  const unreadable = [...used.entries()].filter(([site]) => !readable.has(site));
  if (unreadable.length > 0) {
    console.log("\nIn Notion, but this account can't read them (share the property, or fix the row):");
    for (const [site, rows] of unreadable) console.log(`- ${site}: ${rows.join("; ")}`);
  }
}

main().catch((err: unknown) => {
  if (err instanceof RegistryUnavailableError || err instanceof RegistryFormatError) {
    console.error(err.message);
  } else {
    console.error(describeSourceError(err, { source: "Search Console" }));
  }
  process.exit(1);
});
