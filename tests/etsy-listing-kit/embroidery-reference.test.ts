/**
 * Embroidery output is frozen (change elk-wall-art-pack, spec kit-product-types,
 * "Embroidery images match their references"; design decision 10).
 *
 * References were rendered from the generator BEFORE it learned product types.
 * Each clean image is compared at REF_PX against its saved PNG, and must match
 * within a mean per-channel difference of MAX_MEAN_DIFF, with at most
 * MAX_CHANGED_SHARE of pixels changed. Comparing at a reduced
 * size keeps the 18 references small in the repo.
 *
 * To re-render on purpose (a deliberate embroidery change, reviewed in Figma):
 *   UPDATE_EMBROIDERY_REFERENCES=1 ./node_modules/.bin/vitest run tests/etsy-listing-kit/embroidery-reference.test.ts
 */
import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import sharp from 'sharp';
import { generatePack } from '@/lib/etsy-listing-kit/generator';

const REF_DIR = path.join(__dirname, 'fixtures', 'reference');
const REF_PX = 256;
const MAX_MEAN_DIFF = 1;
/**
 * The mean alone is too loose: the design covers a small part of each scene, so
 * a 43% larger inner circle moved the mean by only 0.91 (measured 2026-12-03).
 * So we also count pixels where any channel moved by more than CHANGED_LEVELS.
 * An unchanged generator changes 0 pixels; a 2px radius change changes 0.26%.
 */
const CHANGED_LEVELS = 8;
const MAX_CHANGED_SHARE = 0.001;
const UPDATE = process.env.UPDATE_EMBROIDERY_REFERENCES === '1';

/** Three designs that exercise the embroidery path's three input handlings. */
const DESIGNS: Record<string, () => Promise<Buffer>> = {
  // Line art on a solid white canvas: the knockout path.
  'line-art-on-white': () =>
    sharp(Buffer.from(
      `<svg width="900" height="900" xmlns="http://www.w3.org/2000/svg">
        <rect width="900" height="900" fill="#ffffff"/>
        <path d="M150 650 C 250 250, 650 250, 750 650" stroke="#222" stroke-width="18" fill="none"/>
        <circle cx="450" cy="380" r="90" stroke="#222" stroke-width="14" fill="none"/>
        <path d="M300 700 L600 700" stroke="#222" stroke-width="14"/>
      </svg>`)).png().toBuffer(),
  // Transparent PNG: no canvas to knock out, trim only.
  'transparent-png': () =>
    sharp(Buffer.from(
      `<svg width="800" height="600" xmlns="http://www.w3.org/2000/svg">
        <ellipse cx="400" cy="300" rx="260" ry="170" stroke="#2f6b4f" stroke-width="16" fill="none"/>
        <path d="M250 300 Q 400 120 550 300 T 700 300" stroke="#c0623f" stroke-width="12" fill="none"/>
      </svg>`)).png().toBuffer(),
  // A filled colour design: large inked areas through the multiply blend.
  'filled-colour': () =>
    sharp(Buffer.from(
      `<svg width="700" height="700" xmlns="http://www.w3.org/2000/svg">
        <circle cx="350" cy="350" r="240" fill="#b24a2e"/>
        <rect x="230" y="230" width="240" height="240" fill="#d99a2b"/>
        <circle cx="350" cy="350" r="70" fill="#2b2320"/>
      </svg>`)).png().toBuffer(),
};

async function small(img: Buffer): Promise<Buffer> {
  return sharp(img).resize(REF_PX, REF_PX).removeAlpha().raw().toBuffer();
}

function compare(a: Buffer, b: Buffer): { mean: number; changedShare: number } {
  expect(a.length).toBe(b.length);
  let sum = 0;
  let changed = 0;
  for (let i = 0; i < a.length; i += 3) {
    let worst = 0;
    for (let c = 0; c < 3; c++) {
      const d = Math.abs(a[i + c] - b[i + c]);
      sum += d;
      if (d > worst) worst = d;
    }
    if (worst > CHANGED_LEVELS) changed++;
  }
  return { mean: sum / a.length, changedShare: changed / (a.length / 3) };
}

describe('embroidery pack matches its saved references', () => {
  for (const [name, make] of Object.entries(DESIGNS)) {
    it(`${name}: all six hoop images match`, async () => {
      const pack = await generatePack(await make(), 'embroidery');
      expect(pack).toHaveLength(6);
      for (const img of pack) {
        const file = path.join(REF_DIR, `${name}--${img.id}.png`);
        const now = await small(img.clean);
        if (UPDATE) {
          fs.mkdirSync(REF_DIR, { recursive: true });
          await sharp(now, { raw: { width: REF_PX, height: REF_PX, channels: 3 } }).png().toFile(file);
          continue;
        }
        expect(fs.existsSync(file), `missing reference ${path.basename(file)}`).toBe(true);
        const ref = await sharp(file).removeAlpha().raw().toBuffer();
        const { mean, changedShare } = compare(now, ref);
        expect(mean, `${name} / ${img.id} mean`).toBeLessThanOrEqual(MAX_MEAN_DIFF);
        expect(changedShare, `${name} / ${img.id} changed pixels`).toBeLessThanOrEqual(MAX_CHANGED_SHARE);
      }
    }, 120_000);
  }
});
