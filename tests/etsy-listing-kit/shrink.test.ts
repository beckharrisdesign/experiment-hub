/**
 * elk-wall-art-pack 3.12: a file over Vercel's request limit is shrunk in the
 * browser before it is sent, never below the 2000px the pack images need.
 * The browser calls (decode, encode, alpha check) are faked: the encoder's
 * output size is a function of the pixels drawn, so each branch is reachable.
 */
import { describe, it, expect, vi } from 'vitest';
import { prepareUpload, shrinkSize, SEND_MAX_BYTES, SHRINK_LONG_SIDE, TOO_BIG_TO_SEND, COULD_NOT_READ, type ShrinkDeps } from '@/lib/etsy-listing-kit/shrink';

const MB = 1024 * 1024;
const fileOf = (bytes: number, type: string, name = 'print.' + type.split('/')[1]) =>
  new File([new Uint8Array(bytes)], name, { type });

/** Fake browser: an image of the given size; encoded bytes per pixel by type. */
function fake(width: number, height: number, bpp: { png: number; jpeg: number }, alpha = false) {
  const deps: ShrinkDeps = {
    decode: vi.fn(async () => ({ width, height, source: 'bitmap' })),
    encode: vi.fn(async (_s, w, h, type) => new Blob([new Uint8Array(Math.round(w * h * (type === 'image/png' ? bpp.png : bpp.jpeg)))], { type })),
    hasAlpha: vi.fn(async () => alpha),
  };
  return deps;
}

describe('shrinkSize', () => {
  it('caps the long side, keeps the ratio, never enlarges', () => {
    expect(shrinkSize(6000, 4000, 4000)).toEqual({ width: 4000, height: 2667 });
    expect(shrinkSize(1000, 1500, 4000)).toEqual({ width: 1000, height: 1500 });
  });
  it('keeps a tall print under iOS Safari’s canvas area', () => {
    const s = shrinkSize(7200, 10800, 4000);
    expect(s.width * s.height).toBeLessThanOrEqual(16_000_000);
    expect(Math.abs(s.width / s.height - 2 / 3)).toBeLessThan(0.001);
  });
});

describe('prepareUpload', () => {
  it('sends a file under the limit untouched', async () => {
    const f = fileOf(SEND_MAX_BYTES, 'image/jpeg');
    const deps = fake(7200, 10800, { png: 1, jpeg: 0.1 });
    expect(await prepareUpload(f, deps)).toBe(f);
    expect(deps.decode).not.toHaveBeenCalled();
  });

  it('shrinks a large JPEG to a 4000px long side (or the canvas cap)', async () => {
    const deps = fake(7200, 10800, { png: 1, jpeg: 0.15 });
    const out = await prepareUpload(fileOf(18 * MB, 'image/jpeg'), deps);
    expect(out.type).toBe('image/jpeg');
    expect(out.size).toBeLessThanOrEqual(SEND_MAX_BYTES);
    const [, w, h] = (deps.encode as ReturnType<typeof vi.fn>).mock.calls[0];
    expect(Math.max(w, h)).toBeLessThanOrEqual(SHRINK_LONG_SIDE);
    expect(Math.max(w, h)).toBeGreaterThan(3000);
  });

  it('keeps a transparent PNG as PNG, stepping down in size until it fits', async () => {
    const deps = fake(6000, 6000, { png: 0.5, jpeg: 0.1 }, true);
    const out = await prepareUpload(fileOf(15 * MB, 'image/png'), deps);
    expect(out.type).toBe('image/png');
    expect(out.name).toBe('print.png');
    expect(out.size).toBeLessThanOrEqual(SEND_MAX_BYTES);
    const sides = (deps.encode as ReturnType<typeof vi.fn>).mock.calls.map(([, w, h]) => Math.max(w, h));
    expect(Math.min(...sides)).toBeGreaterThanOrEqual(2000);
  });

  it('turns an opaque PNG that stays too big into a JPEG', async () => {
    const deps = fake(5000, 7500, { png: 3, jpeg: 0.2 }, false);
    const out = await prepareUpload(fileOf(19 * MB, 'image/png'), deps);
    expect(out.type).toBe('image/jpeg');
    expect(out.name).toBe('print.jpg');
  });

  it('refuses plainly when it can’t get under the limit at 2000px', async () => {
    const deps = fake(5000, 5000, { png: 3, jpeg: 3 }, true);
    await expect(prepareUpload(fileOf(19 * MB, 'image/png'), deps)).rejects.toThrow(TOO_BIG_TO_SEND);
  });

  it('refuses a large SVG rather than rasterising it', async () => {
    await expect(prepareUpload(fileOf(5 * MB, 'image/svg+xml'), fake(1, 1, { png: 1, jpeg: 1 }))).rejects.toThrow(TOO_BIG_TO_SEND);
  });

  it('says so when the browser can’t read the file', async () => {
    const deps = fake(1, 1, { png: 1, jpeg: 1 });
    deps.decode = vi.fn(async () => { throw new Error('decode'); });
    await expect(prepareUpload(fileOf(10 * MB, 'image/jpeg'), deps)).rejects.toThrow(COULD_NOT_READ);
  });
});
