/**
 * An experiment's organic search and site analytics for a date range or a
 * checkpoint. Read-only (openspec/changes/archive/2026-12-10-organic-readout; docs/ORGANIC_READOUT.md):
 *
 *   op run --env-file=.env.local -- pnpm tsx scripts/organic/readout.ts <slug> <from> <to> [--save]
 *   op run --env-file=.env.local -- pnpm tsx scripts/organic/readout.ts <slug> --checkpoint "<name>" [--save]
 *
 * --checkpoint runs from the experiment's day 0 to the checkpoint's date and
 * ends with the row to paste. --save also writes
 * experiments/<slug>/readouts/<from>_<to>.md.
 */
import { formatReadout } from "../../lib/organic/format";
import { buildReadout, saveReadout, type ReadoutInput } from "../../lib/organic/readout";

const USAGE =
  'Usage: scripts/organic/readout.ts <slug> <from YYYY-MM-DD> <to YYYY-MM-DD> [--save]\n' +
  '       scripts/organic/readout.ts <slug> --checkpoint "<name>" [--save]';

function parse(args: string[]): { input: ReadoutInput; save: boolean } {
  const save = args.includes("--save");
  const rest = args.filter((a) => a !== "--save");
  const at = rest.indexOf("--checkpoint");
  if (at !== -1) {
    const name = rest[at + 1];
    const slug = rest.filter((_, i) => i !== at && i !== at + 1)[0];
    if (!slug || !name) throw new Error(USAGE);
    return { input: { slug, checkpoint: name }, save };
  }
  const [slug, from, to] = rest;
  const date = /^\d{4}-\d{2}-\d{2}$/;
  if (!slug || !from || !to || !date.test(from) || !date.test(to)) throw new Error(USAGE);
  return { input: { slug, from, to }, save };
}

async function main(): Promise<void> {
  const { input, save } = parse(process.argv.slice(2));
  const readout = await buildReadout(input);
  const markdown = formatReadout(readout);
  console.log(markdown);
  if (save) console.log(`Saved ${await saveReadout(markdown, readout.slug, readout.from, readout.to)}`);
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
