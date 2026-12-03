/**
 * Assemble one experiment's organic readout (design Decision 9). Each source
 * is read on its own: a failure becomes a line naming the fix, and the other
 * sources still print.
 */
import { access, mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { describeSourceError } from "./errors";
import { readGa4, type Ga4Result } from "./ga4";
import { accessToken, readoutCredentials, type Fetcher } from "./google";
import { loadRegistry, type Registry } from "../registry/load";
import { checkpointRange, organicExperiment, type Checkpoint, type OrganicExperiment } from "./registry";
import {
  SEARCH_CONSOLE_TIME_ZONE,
  combineSearchConsole,
  dateIn,
  inspectUrls,
  propertyWindows,
  readSearchConsole,
  type IndexRow,
  type SearchConsoleResult,
} from "./search-console";
import { readVercel, type VercelResult } from "./vercel";

export type Source<T> = { ok: true; value: T } | { ok: false; error: string };

export interface Readout {
  slug: string;
  exp: OrganicExperiment;
  from: string;
  to: string;
  /** YYYY-MM-DD, Pacific Time. */
  readOn: string;
  checkpoint: Checkpoint | null;
  /** null when the experiment has no such source registered. */
  search: Source<SearchConsoleResult> | null;
  index: Source<IndexRow[]> | null;
  ga4: Source<Ga4Result> | null;
  vercel: VercelResult | null;
}

export interface ReadoutDeps {
  fetcher?: Fetcher;
  env?: Record<string, string | undefined>;
  now?: Date;
  /** The experiment registry; loaded from Notion when not given. Tests pass the snapshot. */
  registry?: Registry;
}

export type ReadoutInput =
  | { slug: string; from: string; to: string; checkpoint?: undefined }
  | { slug: string; checkpoint: string; from?: undefined; to?: undefined };

async function attempt<T>(
  read: () => Promise<T>,
  context: { source: string; property?: string },
): Promise<Source<T>> {
  try {
    return { ok: true, value: await read() };
  } catch (err) {
    return { ok: false, error: describeSourceError(err, context) };
  }
}

export async function buildReadout(input: ReadoutInput, deps: ReadoutDeps = {}): Promise<Readout> {
  const fetcher = deps.fetcher ?? fetch;
  const env = deps.env ?? process.env;
  const now = deps.now ?? new Date();
  // Loaded once, before any Google or Vercel call: if Notion doesn't answer,
  // RegistryUnavailableError stops the run here (notion-only-registry spec).
  const exp = organicExperiment(input.slug, deps.registry ?? (await loadRegistry()));

  let from: string;
  let to: string;
  let checkpoint: Checkpoint | null = null;
  if (input.checkpoint !== undefined) {
    ({ from, to, checkpoint } = checkpointRange(exp, input.checkpoint, input.slug));
  } else {
    ({ from, to } = input);
  }

  // One Google token for Search Console and GA4, fetched only if needed.
  let token: Promise<string> | null = null;
  const google = () => (token ??= accessToken(readoutCredentials(env), fetcher));

  const sc = exp.searchConsole;
  // A site that moved has its history in a previous property: read each window, then combine.
  const windows = sc ? propertyWindows(sc, from, to) : [];
  const search = sc
    ? await attempt(
        async () => {
          const parts = [];
          for (const w of windows) {
            parts.push(
              await readSearchConsole({ ...w, family: exp.keywordFamily ?? [] }, await google(), fetcher, now),
            );
          }
          return combineSearchConsole(parts);
        },
        { source: "Search Console", property: windows.map((w) => w.site).join(" and ") },
      )
    : null;
  const index =
    sc && (exp.keyUrls?.length ?? 0) > 0
      ? await attempt(async () => inspectUrls(sc.site, exp.keyUrls ?? [], await google(), fetcher), {
          source: "URL Inspection",
          property: sc.site,
        })
      : null;
  const ga4Source = exp.ga4;
  const ga4 = ga4Source
    ? await attempt(async () => readGa4({ propertyId: ga4Source.propertyId, from, to }, await google(), fetcher), {
        source: "GA4",
        property: `GA4 property ${ga4Source.propertyId}`,
      })
    : null;
  const vercel = exp.vercel ? await readVercel({ ...exp.vercel, from, to }, env.VERCEL_TOKEN, fetcher) : null;

  return {
    slug: input.slug,
    exp,
    from,
    to,
    readOn: dateIn(SEARCH_CONSOLE_TIME_ZONE, now),
    checkpoint,
    search,
    index,
    ga4,
    vercel,
  };
}

/**
 * Write the readout to `experiments/<slug>/readouts/<from>_<to>.md`. Refuses
 * when `experiments/<slug>/` doesn't exist: some registered sites (a WordPress
 * blog, a linked repo's site) aren't hub experiment directories, and saving
 * must not invent one for them.
 */
export async function saveReadout(
  markdown: string,
  slug: string,
  from: string,
  to: string,
  root = process.cwd(),
): Promise<string> {
  const dir = join(root, "experiments", slug);
  try {
    await access(dir);
  } catch {
    throw new Error(
      `--save writes into experiments/${slug}/, which doesn't exist: ${slug} isn't a hub experiment directory. ` +
        "Copy the printed readout where it belongs instead.",
    );
  }
  const path = join(dir, "readouts", `${from}_${to}.md`);
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, markdown);
  return path;
}
