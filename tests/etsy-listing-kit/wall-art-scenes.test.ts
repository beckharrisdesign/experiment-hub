/**
 * elk-wall-art-pack, spec kit-product-types, against the real prepared
 * templates (task 3.9) rather than stand-ins:
 * - Every template the manifest names exists at 2000px, in every vibe.
 * - "A wall-art print is placed whole": for every ratio and every template,
 *   the window cut for the print keeps its ratio within 1% and stays inside
 *   the generated opening; mounted output keeps the print's white border
 *   visibly white (as bright as the mat or sheet beside it, in that room's
 *   light) and leaves the scene outside the window untouched.
 * - The size guide picks standard sizes that fit the wall at true scale.
 * - A full wall-art pack is six 2000px images in pack order, each under 1 MB,
 *   watermarked differently from clean.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
import sharp from 'sharp';
import { PACK_ITEMS, PACK_IMAGE_PX, VIBES } from '@/lib/etsy-listing-kit/config';
import { mountPrint, mountRect } from '@/lib/etsy-listing-kit/wall-art';
import { wallArtManifest, printSizes, sizesThatFit, type TemplateSpec } from '@/lib/etsy-listing-kit/wall-art-pack';
import { generatePack } from '@/lib/etsy-listing-kit/generator';

const ROOT = path.join(process.cwd(), 'assets', 'mockups', 'wall-art');
const manifest = wallArtManifest();
const templates: [string, string, TemplateSpec][] = VIBES.flatMap((v) =>
  Object.entries(manifest.vibes[v].templates).map(([k, t]) => [v, k, t] as [string, string, TemplateSpec]));

/** Portrait and landscape of each standard ratio, plus square and an odd one. */
const RATIOS: [string, number, number][] = [
  ['2:3', 1000, 1500], ['3:2', 1500, 1000], ['3:4', 1200, 1600], ['4:3', 1600, 1200],
  ['4:5', 1200, 1500], ['5:4', 1500, 1200], ['11:14', 1100, 1400], ['14:11', 1400, 1100],
  ['A', 1000, 1414], ['A landscape', 1414, 1000], ['1:1', 1400, 1400],
];

const INK = '#2f6b4f';
async function testPrint(width: number, height: number) {
  const border = Math.round(0.06 * Math.min(width, height));
  const file = await sharp(Buffer.from(
    `<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
      <rect width="${width}" height="${height}" fill="#ffffff"/>
      <rect x="${border}" y="${border}" width="${width - 2 * border}" height="${height - 2 * border}" fill="${INK}"/>
    </svg>`)).png().toBuffer();
  return { file, border };
}
const lum = (p: number[]) => (p[0] + p[1] + p[2]) / 3;

describe('prepared templates', () => {
  it('names 12 photo templates and a size-guide wall for each vibe', () => {
    for (const v of VIBES) {
      expect(Object.keys(manifest.vibes[v].templates)).toHaveLength(12);
      expect(manifest.vibes[v].sizeGuide.pxPerInch).toBeGreaterThan(0);
    }
  });

  it.each(templates)('%s %s exists at 2000px', async (_v, _k, t) => {
    const meta = await sharp(fs.readFileSync(path.join(ROOT, t.file))).metadata();
    expect([meta.width, meta.height]).toEqual([manifest.px, manifest.px]);
    expect(t.opening.left + t.opening.width).toBeLessThanOrEqual(manifest.px);
    expect(t.opening.top + t.opening.height).toBeLessThanOrEqual(manifest.px);
  });

  it.each(VIBES)('%s size-guide wall exists at 2000px', async (v) => {
    const meta = await sharp(fs.readFileSync(path.join(ROOT, manifest.vibes[v].sizeGuide.file))).metadata();
    expect([meta.width, meta.height]).toEqual([manifest.px, manifest.px]);
  });
});

describe('a print is placed whole in every template', () => {
  it.each(templates)('%s %s: every ratio keeps its shape inside the opening', (_v, key, t) => {
    const orientation = key.split('-').pop();
    for (const [, w, h] of RATIOS) {
      const actual = w === h ? 'square' : w > h ? 'landscape' : 'portrait';
      if (actual !== orientation) continue;
      const r = mountRect(w, h, t);
      expect(Math.abs(r.width / r.height - w / h) / (w / h)).toBeLessThan(0.01);
      expect(r.left).toBeGreaterThanOrEqual(t.opening.left);
      expect(r.top).toBeGreaterThanOrEqual(t.opening.top);
      expect(r.left + r.width).toBeLessThanOrEqual(t.opening.left + t.opening.width);
      expect(r.top + r.height).toBeLessThanOrEqual(t.opening.top + t.opening.height);
      // A real mount, not a postage stamp: the print uses most of the opening's limiting side.
      expect(Math.max(r.width / t.opening.width, r.height / t.opening.height)).toBeGreaterThan(0.8);
    }
  });

  it.each(templates)('%s %s: white border stays white, scene outside is untouched', async (_v, key, t) => {
    const [w, h] = key.endsWith('square') ? [1400, 1400] : key.endsWith('landscape') ? [1500, 1000] : [1000, 1500];
    const { file, border } = await testPrint(w, h);
    const image = fs.readFileSync(path.join(ROOT, t.file));
    const { image: out, placed } = await mountPrint(file, { image, opening: t.opening, mode: t.mode });
    const raw = await sharp(out).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    const src = await sharp(image).removeAlpha().raw().toBuffer();
    const at = (buf: Buffer, x: number, y: number) => { const i = (y * raw.info.width + x) * 3; return [buf[i], buf[i + 1], buf[i + 2]]; };
    expect([raw.info.width, raw.info.height]).toEqual([manifest.px, manifest.px]);

    const s = placed.width / w; // output px per print px
    const cy = placed.top + (placed.height >> 1), cx = placed.left + (placed.width >> 1);
    const ink = at(raw.data, cx, cy);
    const right = at(raw.data, placed.left + placed.width - Math.max(1, Math.round((border * s) / 2)), cy);
    expect(ink[1]).toBeGreaterThan(ink[0]); // green ink reads green
    expect(lum(right) - lum(ink)).toBeGreaterThan(60); // the border is visibly white, not ink or a hole
    // White paper in that room's light: as bright as the mat (or sheet) beside it.
    // Not neutral by rule: candlelit dark-academia paper is meant to read warm.
    expect(lum(right)).toBeGreaterThanOrEqual(lum(at(src, placed.left + placed.width + 20, cy)) - 8);

    // 20px clear of the window (past the 5px bevel), the scene is byte-identical.
    for (const [x, y] of [[placed.left - 20, cy], [placed.left + placed.width + 20, cy], [cx, placed.top - 20], [cx, placed.top + placed.height + 20]]) {
      expect(at(raw.data, x, y)).toEqual(at(src, x, y));
    }
  }, 30_000);
});

describe('size guide sizes', () => {
  it('gives standard sizes for a standard ratio, in either orientation', () => {
    expect(printSizes(1000, 1500).map((s) => s.label)).toContain('8 × 12 in');
    expect(printSizes(1500, 1000).map((s) => s.label)).toContain('12 × 8 in');
    expect(printSizes(1000, 1414).map((s) => s.label)).toContain('A4 · 21 × 29.7 cm');
    expect(printSizes(1200, 1200).map((s) => s.label)).toContain('12 × 12 in');
  });

  it('keeps an odd ratio at its own shape', () => {
    const sizes = printSizes(1000, 1900);
    for (const s of sizes) expect(Math.abs(s.w / s.h - 1000 / 1900)).toBeLessThan(0.01);
  });

  it.each(VIBES)('%s: up to three sizes fit the wall at true scale, smallest first', (v) => {
    const spec = manifest.vibes[v].sizeGuide;
    for (const [, w, h] of RATIOS) {
      const set = sizesThatFit(printSizes(w, h), spec);
      expect(set.length).toBeGreaterThanOrEqual(1);
      expect(set.length).toBeLessThanOrEqual(3);
      for (let i = 1; i < set.length; i++) expect(set[i].w * set[i].h).toBeGreaterThan(set[i - 1].w * set[i - 1].h);
      const width = set.reduce((a, s) => a + (s.w + 1.6) * spec.pxPerInch, 0) + 4 * spec.pxPerInch * (set.length - 1);
      expect(width).toBeLessThanOrEqual(spec.area.right - spec.area.left);
    }
  });
});

describe('generatePack: wall art', () => {
  it.each(VIBES)('%s: six 2000px images in pack order, each under 1 MB, watermarked', async (vibe) => {
    const { file } = await testPrint(1000, 1500);
    const pack = await generatePack(file, 'wall-art', { vibe });
    expect(pack.map((p) => p.id)).toEqual(PACK_ITEMS['wall-art'].map((i) => i.id));
    for (const img of pack) {
      for (const buf of [img.clean, img.watermarked]) {
        const meta = await sharp(buf).metadata();
        expect([meta.width, meta.height]).toEqual([PACK_IMAGE_PX, PACK_IMAGE_PX]);
        expect(buf.length).toBeLessThan(1024 * 1024);
      }
      expect(img.watermarked.equals(img.clean)).toBe(false);
    }
  }, 60_000);
});
