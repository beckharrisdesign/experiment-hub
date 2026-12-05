/**
 * Landing Zone dogfood check (openspec/changes/landing-zone-screenshot-upload,
 * design D10, tasks 3.11 and 4.4): runs your own items through the same checks,
 * image shrinking and extraction the page uses, and prints each read's events
 * with its token usage and estimated cost.
 *
 * In the folder you give it:
 *   - each PDF, PNG, JPEG or WebP file is one read
 *   - each subfolder is one read of the images in it (up to 5), the way the
 *     page sends several screenshots of one email
 *
 * Pass is 4 of 5 items, at least 2 of them screenshots, with 2 fixes or fewer
 * each. Nothing is stored; the output goes to the terminal only.
 *
 * Run from Katy's own terminal (op resolves vault keys only there):
 *   bash scripts/landing-zone/run-dogfood.sh ~/Desktop/school-dates
 */
import { readdir, readFile, stat } from "node:fs/promises";
import { join } from "node:path";
import { PDFDocument } from "pdf-lib";
import sharp from "sharp";
import type { ShrinkDeps } from "../../lib/etsy-listing-kit/shrink";
import { checkPageCount, classifyFile, IMAGE_MIME, MAX_BYTES, MAX_IMAGES, MAX_MB, sniff } from "../../lib/landing-zone/limits";
import { prepareImages } from "../../lib/landing-zone/shrink";
import { extractEvents, extractModel, extractProvider, type ExtractInput } from "../../lib/landing-zone/extract";
import { formatTime } from "../../lib/landing-zone/rows";

// US$ per million tokens: the hub's recorded gpt-6.2-sol rates, and Claude Opus 5.5's.
const RATES = { openai: { input: 2, output: 10 }, anthropic: { input: 4, output: 20 } };

/** The browser's canvas shrink, done with sharp. */
const sharpShrink: ShrinkDeps = {
  async decode(file) {
    const buffer = Buffer.from(await file.arrayBuffer());
    const meta = await sharp(buffer).rotate().metadata();
    const turned = (meta.orientation ?? 1) >= 5;
    const width = turned ? meta.height! : meta.width!;
    const height = turned ? meta.width! : meta.height!;
    return { width, height, source: buffer };
  },
  async encode(source, width, height) {
    const out = await sharp(source as Buffer).rotate().resize(width, height).flatten({ background: "#ffffff" }).jpeg({ quality: 92 }).toBuffer();
    return new Blob([new Uint8Array(out)], { type: "image/jpeg" });
  },
  async hasAlpha() {
    return false;
  },
};

const MIME_FOR_NAME = (name: string) =>
  /\.png$/i.test(name) ? "image/png" : /\.webp$/i.test(name) ? "image/webp" : /\.jpe?g$/i.test(name) ? "image/jpeg" : /\.pdf$/i.test(name) ? "application/pdf" : "";

type Read = { label: string; files: string[] };

async function reads(folder: string): Promise<Read[]> {
  const out: Read[] = [];
  for (const name of (await readdir(folder)).sort()) {
    if (name.startsWith(".")) continue;
    const path = join(folder, name);
    if ((await stat(path)).isDirectory()) {
      const inner = (await readdir(path)).filter((f) => classifyFile({ name: f, type: "" }) === "image").sort();
      if (inner.length > 0) out.push({ label: `${name}/ (${inner.length} images)`, files: inner.map((f) => join(path, f)) });
    } else if (["pdf", "image"].includes(classifyFile({ name, type: "" }))) {
      out.push({ label: name, files: [path] });
    }
  }
  return out;
}

async function toInput(read: Read): Promise<{ input: ExtractInput; note: string } | { refused: string }> {
  if (read.files.length === 1 && /\.pdf$/i.test(read.files[0])) {
    const size = (await stat(read.files[0])).size;
    if (size > MAX_BYTES) return { refused: `${(size / 1024 / 1024).toFixed(1)} MB is over ${MAX_MB} MB` };
    const bytes = new Uint8Array(await readFile(read.files[0]));
    if (sniff(bytes) !== "pdf") return { refused: "not a PDF" };
    const pages = (await PDFDocument.load(bytes, { ignoreEncryption: true, updateMetadata: false })).getPageCount();
    const tooLong = checkPageCount(pages);
    if (tooLong) return { refused: tooLong.message };
    return { input: { kind: "pdf", bytes }, note: `${pages} pages` };
  }
  if (read.files.length > MAX_IMAGES) return { refused: `${read.files.length} images; a read holds up to ${MAX_IMAGES}` };
  const files = await Promise.all(
    read.files.map(async (path) => new File([await readFile(path)], path, { type: MIME_FOR_NAME(path) })),
  );
  const prepared = await prepareImages(files, sharpShrink);
  const images = [];
  let total = 0;
  for (const file of prepared) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    total += bytes.byteLength;
    const kind = sniff(bytes);
    if (kind !== "png" && kind !== "jpeg" && kind !== "webp") return { refused: "not a PNG, JPEG or WebP" };
    images.push({ bytes, mime: IMAGE_MIME[kind] });
  }
  return { input: { kind: "images", images }, note: `${images.length} images, ${(total / 1024 / 1024).toFixed(1)} MB sent` };
}

async function main() {
  const folder = process.argv[2];
  if (!folder) {
    console.error("Give a folder: bash scripts/landing-zone/run-dogfood.sh <folder>");
    process.exit(1);
  }
  const exists = await stat(folder).catch(() => null);
  if (!exists?.isDirectory()) {
    console.error(`No folder at ${folder}. Give the path to a real folder of PDFs and screenshots.`);
    process.exit(1);
  }
  const all = await reads(folder);
  if (all.length === 0) {
    console.error(`No PDFs, images or image subfolders in ${folder}`);
    process.exit(1);
  }
  console.log(`Model: ${extractProvider()} ${extractModel()} · ${all.length} reads\n`);

  let totalCost = 0;
  for (const read of all) {
    console.log(`── ${read.label}`);
    let prepared;
    try {
      prepared = await toInput(read);
    } catch (error) {
      console.log(`   refused: ${error instanceof Error ? error.message : error}\n`);
      continue;
    }
    if ("refused" in prepared) {
      console.log(`   refused: ${prepared.refused}\n`);
      continue;
    }
    const started = Date.now();
    try {
      const { events, usage } = await extractEvents(prepared.input);
      const seconds = ((Date.now() - started) / 1000).toFixed(1);
      const cost = usage ? (usage.inputTokens * RATES[extractProvider()].input + usage.outputTokens * RATES[extractProvider()].output) / 1_000_000 : 0;
      totalCost += cost;
      console.log(
        `   ${prepared.note} · ${events.length} events · ${seconds}s` +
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
