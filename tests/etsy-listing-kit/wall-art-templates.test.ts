/**
 * elk-wall-art-pack, task 3.9 (design decision 8): preparing a generated
 * template finds its magenta window to within a pixel and fills it so no
 * magenta survives, with mat that matches the mat around it.
 */
import { describe, it, expect } from 'vitest';
import sharp from 'sharp';
import { findKeyBox, isKey, prepareTemplate, TEMPLATE_PX } from '@/lib/etsy-listing-kit/wall-art-templates';

const MAT = { r: 222, g: 214, b: 198 };
const TABLE = { r: 120, g: 84, b: 52 };

/** A 1024px stand-in template: flat ground with a magenta window at a known place. */
async function keyed(ground: { r: number; g: number; b: number }, win: { x: number; y: number; w: number; h: number }) {
  return sharp({ create: { width: 1024, height: 1024, channels: 3, background: ground } })
    .composite([{ input: { create: { width: win.w, height: win.h, channels: 3, background: { r: 255, g: 0, b: 255 } } }, left: win.x, top: win.y }])
    .png().toBuffer();
}

async function raw(png: Buffer) {
  return sharp(png).removeAlpha().raw().toBuffer({ resolveWithObject: true });
}

describe('isKey / findKeyBox', () => {
  it('reads generated magenta, not pinks or reds', () => {
    expect(isKey(255, 0, 255)).toBe(true);
    expect(isKey(236, 40, 230)).toBe(true);
    expect(isKey(230, 150, 200)).toBe(false); // pink mat
    expect(isKey(220, 40, 40)).toBe(false); // red
  });

  it('finds the window’s exact bounds', async () => {
    const { data, info } = await raw(await keyed(MAT, { x: 300, y: 200, w: 400, h: 560 }));
    expect(findKeyBox(data, info.width, info.height)).toEqual({ minX: 300, minY: 200, maxX: 699, maxY: 759 });
  });
});

describe('prepareTemplate', () => {
  it('records the window in 2000px space, within a pixel of where it was', async () => {
    const { opening } = await prepareTemplate(await keyed(MAT, { x: 300, y: 200, w: 400, h: 560 }), { mode: 'mat' });
    const k = TEMPLATE_PX / 1024;
    expect(Math.abs(opening.left - 300 * k)).toBeLessThanOrEqual(4);
    expect(Math.abs(opening.top - 200 * k)).toBeLessThanOrEqual(4);
    expect(Math.abs(opening.width - 400 * k)).toBeLessThanOrEqual(6);
    expect(Math.abs(opening.height - 560 * k)).toBeLessThanOrEqual(6);
  }, 30_000);

  it.each([[false], [true]])('fills the window with matching mat and leaves no magenta (real grain: %s)', async (realGrain) => {
    const { image, opening } = await prepareTemplate(await keyed(MAT, { x: 300, y: 200, w: 400, h: 560 }), { mode: 'mat', realGrain });
    const { data, info } = await raw(image);
    expect(info.width).toBe(TEMPLATE_PX);
    expect(findKeyBox(data, info.width, info.height)).toBeNull();
    const at = (x: number, y: number) => [0, 1, 2].map((c) => data[(y * info.width + x) * 3 + c]);
    for (const [x, y] of [[opening.left + 10, opening.top + 10], [opening.left + (opening.width >> 1), opening.top + (opening.height >> 1)]]) {
      const [r, g, b] = at(x, y);
      expect(Math.abs(r - MAT.r) + Math.abs(g - MAT.g) + Math.abs(b - MAT.b)).toBeLessThan(15);
    }
  }, 30_000);

  it('fills a paper sheet brighter than the table it lies on', async () => {
    const { image, opening } = await prepareTemplate(await keyed(TABLE, { x: 280, y: 220, w: 460, h: 580 }), { mode: 'paper' });
    const { data, info } = await raw(image);
    expect(findKeyBox(data, info.width, info.height)).toBeNull();
    const i = ((opening.top + (opening.height >> 1)) * info.width + opening.left + (opening.width >> 1)) * 3;
    const sheet = (data[i] + data[i + 1] + data[i + 2]) / 3;
    expect(sheet).toBeGreaterThan((TABLE.r + TABLE.g + TABLE.b) / 3 + 60);
  }, 30_000);

  it('refuses a template with no magenta window', async () => {
    const plain = await sharp({ create: { width: 256, height: 256, channels: 3, background: MAT } }).png().toBuffer();
    await expect(prepareTemplate(plain, { mode: 'mat' })).rejects.toThrow(/magenta/);
  });
});
