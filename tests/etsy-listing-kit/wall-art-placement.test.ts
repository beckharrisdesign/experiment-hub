/**
 * elk-wall-art-pack, spec kit-product-types, "A wall-art print is placed whole":
 * - Print keeps its shape: for 2:3, 3:4, 4:5, 11:14 and 1:√2 in portrait and
 *   landscape, plus 1:1, the placed print's ratio is within 1% of the file's
 *   and its whole area is visible.
 * - White border stays white: at its original relative width, not transparent.
 *
 * Templates here are stand-ins (a flat mat colour with a known opening) until
 * Katy's photos exist (task 3.9). The checks read the output pixels, not just
 * the rectangle placePrint reports.
 */
import { describe, it, expect } from 'vitest';
import sharp from 'sharp';
import {
  placePrint,
  containRect,
  orientationOf,
  type PrintTemplate,
  type PrintOrientation,
  type Rect,
} from '@/lib/etsy-listing-kit/wall-art';

const S = 2000;
const MAT = { r: 216, g: 210, b: 196 }; // cream mat, distinct from the print's white border
const INK = '#2f6b4f';

const MAT_OPENINGS: Record<PrintOrientation, Rect> = {
  portrait: { left: 560, top: 320, width: 880, height: 1240 },
  landscape: { left: 320, top: 560, width: 1240, height: 880 },
  square: { left: 520, top: 520, width: 960, height: 960 },
};

async function standInTemplate(o: PrintOrientation): Promise<PrintTemplate> {
  const image = await sharp({ create: { width: S, height: S, channels: 3, background: MAT } }).png().toBuffer();
  return { image, mat: MAT_OPENINGS[o] };
}

/** A print with a white border `borderFrac` of its short side, inked inside. */
async function testPrint(ratio: number, borderFrac = 0.06): Promise<{ file: Buffer; width: number; height: number; border: number }> {
  const long = 1400;
  const width = ratio >= 1 ? long : Math.round(long * ratio);
  const height = ratio >= 1 ? Math.round(long / ratio) : long;
  const border = Math.round(borderFrac * Math.min(width, height));
  const file = await sharp(Buffer.from(
    `<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
      <rect width="${width}" height="${height}" fill="#ffffff"/>
      <rect x="${border}" y="${border}" width="${width - 2 * border}" height="${height - 2 * border}" fill="${INK}"/>
    </svg>`)).png().toBuffer();
  return { file, width, height, border };
}

async function pixels(png: Buffer) {
  const { data, info } = await sharp(png).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data, width: info.width, at: (x: number, y: number) => {
    const i = (y * info.width + x) * 3;
    return [data[i], data[i + 1], data[i + 2]] as const;
  } };
}

/** Bounding box of every pixel that isn't the mat colour: where the print really is. */
async function printBounds(png: Buffer): Promise<Rect> {
  const { data, width } = await pixels(png);
  let minX = width, minY = width, maxX = -1, maxY = -1;
  for (let p = 0; p < data.length / 3; p++) {
    const d = Math.abs(data[p * 3] - MAT.r) + Math.abs(data[p * 3 + 1] - MAT.g) + Math.abs(data[p * 3 + 2] - MAT.b);
    if (d > 40) {
      const x = p % width, y = (p / width) | 0;
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (y < minY) minY = y; if (y > maxY) maxY = y;
    }
  }
  return { left: minX, top: minY, width: maxX - minX + 1, height: maxY - minY + 1 };
}

const isWhite = ([r, g, b]: readonly number[]) => r > 235 && g > 235 && b > 235;

const RATIOS: [string, number][] = [
  ['2:3', 2 / 3], ['3:4', 3 / 4], ['4:5', 4 / 5], ['11:14', 11 / 14], ['1:√2', 1 / Math.SQRT2],
];
const CASES: [string, number][] = [
  ...RATIOS.map(([n, r]) => [`${n} portrait`, r] as [string, number]),
  ...RATIOS.map(([n, r]) => [`${n} landscape`, 1 / r] as [string, number]),
  ['1:1', 1],
];

describe('orientationOf', () => {
  it('picks the template orientation from the ratio', () => {
    expect(orientationOf(1000, 1500)).toBe('portrait');
    expect(orientationOf(1500, 1000)).toBe('landscape');
    expect(orientationOf(1000, 1000)).toBe('square');
    expect(orientationOf(1000, 1020)).toBe('square');
  });
});

describe('containRect', () => {
  it('fits inside the opening, centred, without changing the ratio', () => {
    const r = containRect(2000, 3000, { left: 100, top: 100, width: 800, height: 800 });
    expect(r).toEqual({ left: 233, top: 100, width: 533, height: 800 });
  });
});

describe('placePrint: print keeps its shape', () => {
  it.each(CASES)('%s: whole print visible, ratio within 1%%', async (_name, ratio) => {
    const print = await testPrint(ratio);
    const o = orientationOf(print.width, print.height);
    const template = await standInTemplate(o);
    const { image, placed } = await placePrint(print.file, template);

    const seen = await printBounds(image);
    // The pixels agree with the reported rectangle…
    expect(Math.abs(seen.left - placed.left)).toBeLessThanOrEqual(1);
    expect(Math.abs(seen.top - placed.top)).toBeLessThanOrEqual(1);
    expect(Math.abs(seen.width - placed.width)).toBeLessThanOrEqual(1);
    expect(Math.abs(seen.height - placed.height)).toBeLessThanOrEqual(1);
    // …the ratio holds within 1%…
    const fileRatio = print.width / print.height;
    expect(Math.abs(seen.width / seen.height - fileRatio) / fileRatio).toBeLessThanOrEqual(0.01);
    // …and the whole print sits inside the mat opening, filling it on one axis.
    const mat = template.mat;
    expect(seen.left).toBeGreaterThanOrEqual(mat.left);
    expect(seen.top).toBeGreaterThanOrEqual(mat.top);
    expect(seen.left + seen.width).toBeLessThanOrEqual(mat.left + mat.width);
    expect(seen.top + seen.height).toBeLessThanOrEqual(mat.top + mat.height);
    expect(Math.max(seen.width / mat.width, seen.height / mat.height)).toBeGreaterThan(0.99);
  }, 30_000);
});

describe('placePrint: white border stays white', () => {
  it.each([['2:3 portrait', 2 / 3], ['4:5 landscape', 5 / 4], ['1:1', 1]])(
    '%s: border keeps its relative width and is not made transparent',
    async (_name, ratio) => {
      const print = await testPrint(ratio, 0.08);
      const template = await standInTemplate(orientationOf(print.width, print.height));
      const { image, placed } = await placePrint(print.file, template);
      const { at } = await pixels(image);

      const y = placed.top + Math.floor(placed.height / 2);
      let run = 0;
      while (run < placed.width && isWhite(at(placed.left + run, y))) run++;
      // Expected border in output pixels, from its width relative to the print.
      const expected = (print.border / print.width) * placed.width;
      expect(Math.abs(run - expected)).toBeLessThanOrEqual(2);
      expect(run).toBeGreaterThan(5);
      // White, not the mat showing through.
      expect(isWhite(at(placed.left + 1, y))).toBe(true);
    },
    30_000,
  );

  it('prints a transparent area on white paper, never letting the mat show through', async () => {
    const file = await sharp(Buffer.from(
      `<svg width="800" height="1200" xmlns="http://www.w3.org/2000/svg">
        <rect x="100" y="100" width="600" height="1000" fill="${INK}"/>
      </svg>`)).png().toBuffer(); // transparent 100px margin
    const { image, placed } = await placePrint(file, await standInTemplate('portrait'));
    const { at } = await pixels(image);
    const y = placed.top + Math.floor(placed.height / 2);
    expect(isWhite(at(placed.left + 2, y))).toBe(true);
    const seen = await printBounds(image);
    expect(Math.abs(seen.width - placed.width)).toBeLessThanOrEqual(1);
  }, 30_000);
});

describe('placePrint: inputs', () => {
  it('renders a small SVG sharp at the placed size, keeping its ratio', async () => {
    const file = Buffer.from(
      `<svg width="200" height="300" viewBox="0 0 200 300" xmlns="http://www.w3.org/2000/svg">
        <rect width="200" height="300" fill="#ffffff"/><rect x="20" y="20" width="160" height="260" fill="${INK}"/>
      </svg>`);
    const { image, placed } = await placePrint(file, await standInTemplate('portrait'));
    expect(placed.height).toBe(1240);
    expect(Math.abs(placed.width / placed.height - 2 / 3) / (2 / 3)).toBeLessThanOrEqual(0.01);
    const seen = await printBounds(image);
    expect(Math.abs(seen.height - placed.height)).toBeLessThanOrEqual(1);
  }, 30_000);

  it('honours EXIF rotation: a sideways-stored portrait photo is placed upright', async () => {
    const stored = await sharp({ create: { width: 900, height: 600, channels: 3, background: INK } })
      .jpeg().withMetadata({ orientation: 6 }).toBuffer(); // displays as 600 × 900
    const { placed } = await placePrint(stored, await standInTemplate('portrait'));
    expect(Math.abs(placed.width / placed.height - 2 / 3) / (2 / 3)).toBeLessThanOrEqual(0.01);
  }, 30_000);

  it('lays the glare over with screen, so it only ever lightens', async () => {
    const print = await testPrint(2 / 3);
    const template = await standInTemplate('portrait');
    const glare = await sharp({ create: { width: S, height: S, channels: 4, background: { r: 255, g: 255, b: 255, alpha: 0.15 } } })
      .png().toBuffer();
    const plain = await placePrint(print.file, template);
    const glazed = await placePrint(print.file, { ...template, glare });
    const a = await pixels(plain.image);
    const b = await pixels(glazed.image);
    const x = plain.placed.left + Math.floor(plain.placed.width / 2);
    const y = plain.placed.top + Math.floor(plain.placed.height / 2);
    const [r0, g0, b0] = a.at(x, y);
    const [r1, g1, b1] = b.at(x, y);
    expect(r1 + g1 + b1).toBeGreaterThan(r0 + g0 + b0);
    expect(r1).toBeGreaterThanOrEqual(r0);
  }, 30_000);
});
