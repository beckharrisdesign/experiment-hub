// The converter's sample logo, public/sample-logo.png, and the two files for the import test (dither-expand-dxf tasks 5.4 and 5.5): one logo with holes and
// blank margins, traced and written at 100 mm and at 4 in. CHROME_PATH overrides the browser.
// Run from prototype/:
//   ../../../node_modules/.bin/tsx scripts/make-dxf-samples.ts
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";
import { PNG } from "pngjs";
import { writeDxf } from "../src/engine/dxf";
import { toGray } from "../src/engine/pipeline";
import { boundsOf, trace } from "../src/engine/trace";

const OUT = new URL("../../docs/dxf-import-test/", import.meta.url).pathname;
const FONTS = new URL("../node_modules/@fontsource-variable/inter/files/", import.meta.url).pathname;
const font = readFileSync(FONTS + readdirSync(FONTS).find((f) => f.endsWith("inter-latin-wght-normal.woff2"))).toString("base64");

const W = 1200, H = 700; // the tag is 1000 × 500 inside it
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
const page = await browser.newPage({ viewport: { width: W, height: H } });
await page.setContent(`<style>@font-face{font-family:Inter;src:url(data:font/woff2;base64,${font});font-weight:100 900}body{margin:0}</style>
<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect width="100%" height="100%" fill="#fff"/>
<rect x="100" y="100" width="1000" height="500" rx="140"/><rect x="135" y="135" width="930" height="430" rx="105" fill="#fff"/>
<text x="600" y="405" font-family="Inter" font-weight="700" font-size="155" text-anchor="middle">GOOD DOG</text></svg>`);
await page.evaluate(() => document.fonts.ready);
const png = await page.screenshot({ path: OUT + "good-dog.png" });
await browser.close();

const outlines = trace(toGray(Uint8ClampedArray.from(PNG.sync.read(png).data), W, H), 50);
const gray = new PNG({ width: W, height: H });
gray.data = Buffer.from(PNG.sync.read(png).data);
writeFileSync(new URL("../public/sample-logo.png", import.meta.url), PNG.sync.write(gray, { colorType: 0 }));
writeFileSync(OUT + "good-dog-100mm.dxf", writeDxf(outlines, { width: 100, unit: "mm" }));
writeFileSync(OUT + "good-dog-4in.dxf", writeDxf(outlines, { width: 4, unit: "in" }));
console.log(outlines.length, "outlines,", outlines.reduce((n, o) => n + o.length, 0), "points", boundsOf(outlines));
