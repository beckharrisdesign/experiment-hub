/**
 * Landing Zone dogfood check (openspec/changes/archive/2026-12-04-landing-zone-pdf-to-calendar,
 * tasks 3.12 and 4.4): runs every PDF in a local folder through the same
 * checks and extraction the page's route uses, and prints each file's events
 * with its token usage and estimated cost (design D5).
 *
 * Pass is 4 of 5 PDFs with 2 fixes or fewer each. Nothing is stored; the
 * output goes to the terminal only.
 *
 * Run from Katy's own terminal (op resolves vault keys only there):
 *   bash scripts/landing-zone/run-dogfood.sh ~/Desktop/school-pdfs
 */
import { readdir, readFile, stat } from "node:fs/promises";
import { join } from "node:path";
import { PDFDocument } from "pdf-lib";
import { checkPageCount, looksLikePdf, MAX_BYTES, MAX_MB } from "../../lib/landing-zone/limits";
import { extractEvents, extractModel } from "../../lib/landing-zone/extract";
import { formatTime } from "../../lib/landing-zone/rows";

// The hub's recorded gpt-6.2-sol rates (design D5), US$ per million tokens.
const INPUT_PER_M = 2;
const OUTPUT_PER_M = 10;

async function main() {
  const folder = process.argv[2];
  if (!folder) {
    console.error("Give a folder of PDFs: npx tsx scripts/landing-zone/dogfood.ts <folder>");
    process.exit(1);
  }
  const files = (await readdir(folder)).filter((f) => /\.pdf$/i.test(f)).sort();
  if (files.length === 0) {
    console.error(`No PDFs in ${folder}`);
    process.exit(1);
  }
  console.log(`Model: ${extractModel()} · ${files.length} PDFs\n`);

  let totalCost = 0;
  for (const name of files) {
    const path = join(folder, name);
    const size = (await stat(path)).size;
    console.log(`── ${name}`);
    if (size > MAX_BYTES) {
      console.log(`   refused: ${(size / 1024 / 1024).toFixed(1)} MB is over ${MAX_MB} MB\n`);
      continue;
    }
    const bytes = new Uint8Array(await readFile(path));
    if (!looksLikePdf(bytes)) {
      console.log("   refused: not a PDF\n");
      continue;
    }
    let pages: number;
    try {
      pages = (await PDFDocument.load(bytes, { ignoreEncryption: true, updateMetadata: false })).getPageCount();
    } catch {
      console.log("   refused: couldn't read the PDF\n");
      continue;
    }
    const tooLong = checkPageCount(pages);
    if (tooLong) {
      console.log(`   refused: ${tooLong.message}\n`);
      continue;
    }
    const started = Date.now();
    try {
      const { events, usage } = await extractEvents(bytes);
      const seconds = ((Date.now() - started) / 1000).toFixed(1);
      const cost = usage ? (usage.inputTokens * INPUT_PER_M + usage.outputTokens * OUTPUT_PER_M) / 1_000_000 : 0;
      totalCost += cost;
      console.log(
        `   ${pages} pages · ${events.length} events · ${seconds}s` +
          (usage ? ` · ${usage.inputTokens} in / ${usage.outputTokens} out · ~$${cost.toFixed(3)}` : ""),
      );
      for (const e of events) {
        console.log(`   ${e.date}  ${formatTime(e.start).padEnd(8)}${e.end ? `–${formatTime(e.end)}` : ""}  ${e.title}`);
      }
      console.log("");
    } catch (error) {
      console.log(`   failed: ${error instanceof Error ? error.message : error}\n`);
    }
  }
  console.log(`Estimated total: ~$${totalCost.toFixed(3)}`);
}

main();
