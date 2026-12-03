/**
 * Etsy Listing Kit — wall-art template preparation (change elk-wall-art-pack,
 * design decision 8). Runs once, offline, from
 * scripts/etsy-listing-kit/prepare-wall-art-templates.mts; nothing here runs
 * per order.
 *
 * Each template was generated with its mat window (or its sheet of paper)
 * filled flat magenta. Preparing it:
 *   1. upscales the 1024px original to 2000px;
 *   2. finds the magenta to within a pixel and records it as the opening;
 *   3. fills it in: with mat, its light carried across from the mat around it
 *      plus that mat's grain, or (paper scenes) with lit paper white and a soft
 *      contact shadow. At render time code cuts a new window in that mat to
 *      the print's own ratio (wall-art.ts mountPrint), so any print shape
 *      looks mounted rather than padded.
 *
 * The fill is deterministic (seeded noise), so re-running the script gives the
 * same files.
 */
import sharp from 'sharp';
import type { Rect } from './wall-art';

export const TEMPLATE_PX = 2000;

/** A pixel is key colour if it reads as the generated magenta. */
export function isKey(r: number, g: number, b: number): boolean {
  return r > 180 && g < 110 && b > 170 && r - g > 120;
}

/** Bounding box of the key-coloured pixels, or null if there are none. */
export function findKeyBox(data: Uint8Array | Buffer, width: number, height: number, channels = 3): { minX: number; minY: number; maxX: number; maxY: number } | null {
  let minX = width, minY = height, maxX = -1, maxY = -1;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const i = (y * width + x) * channels;
    if (isKey(data[i], data[i + 1], data[i + 2])) {
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (y < minY) minY = y; if (y > maxY) maxY = y;
    }
  }
  return maxX < 0 ? null : { minX, minY, maxX, maxY };
}

/** Small seeded PRNG (mulberry32), so prepared templates are reproducible. */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type FillMode = 'mat' | 'paper';

export interface PrepareOptions {
  mode: FillMode;
  /**
   * Carry the mat's real grain into the fill (mirror-tiled from real mat beside
   * the nearest edge) instead of synthetic noise. For close-ups, where paper
   * fibre is visible and noise reads as a flat patch.
   */
  realGrain?: boolean;
  /** Pixels past the magenta to repaint (covers its soft edge and any cut line). */
  halo?: number;
  /** How far past the halo the real mat is sampled. */
  ring?: number;
}

export interface PreparedTemplate {
  /** 2000px RGB image with the window filled. */
  image: Buffer;
  /** Where the magenta was: the area later code may cut into. */
  opening: Rect;
}

/**
 * Prepare one generated template. Throws if it has no magenta window, so a
 * bad export can't ship.
 */
export async function prepareTemplate(source: Buffer, o: PrepareOptions): Promise<PreparedTemplate> {
  const S = TEMPLATE_PX, W = S;
  const base = await sharp(source).resize(S, S, { kernel: 'lanczos3' }).removeAlpha().raw().toBuffer();
  const px = Buffer.from(base);
  const box = findKeyBox(base, S, S);
  if (!box) throw new Error('No magenta window found in this template.');
  const { minX, minY, maxX, maxY } = box;
  const D = o.halo ?? (o.realGrain ? 22 : 12);
  const R = o.ring ?? (o.realGrain ? 30 : 18);
  const x0 = minX - D, x1 = maxX + D, y0 = minY - D, y1 = maxY + D;
  const clamp = (v: number) => Math.min(W - 1, Math.max(0, v));
  const random = rng(minX * 7919 + minY * 104729 + maxX);

  // Edge samples averaged along the edge (±24px) so the fill carries the
  // light, not the grain.
  const avg = (x: number, y: number, k: number, rx: number, ry: number) => {
    let s = 0, n = 0;
    for (let dy = -ry; dy <= ry; dy += 2) for (let dx = -rx; dx <= rx; dx += 2) {
      s += base[(clamp(y + dy) * W + clamp(x + dx)) * 3 + k]; n++;
    }
    return s / n;
  };
  const cache = new Map<number, number>();
  const edge = (x: number, y: number, k: number, vertical: boolean) => {
    const key = (x * S + y) * 3 + k;
    let v = cache.get(key);
    if (v === undefined) { v = vertical ? avg(x, y, k, 3, 24) : avg(x, y, k, 24, 3); cache.set(key, v); }
    return v;
  };

  // Mat grain: standard deviation of a patch of real mat beside the window.
  const g: number[] = [];
  for (let y = minY + 100; y < minY + 140; y++) for (let x = minX - 40; x < minX - 20; x++) g.push(base[(clamp(y) * W + clamp(x)) * 3]);
  const mean = g.reduce((a, b) => a + b, 0) / g.length;
  const sd = Math.sqrt(g.reduce((a, b) => a + (b - mean) ** 2, 0) / g.length);

  let hp: Float32Array | null = null;
  if (o.realGrain) {
    const bl = await sharp(base, { raw: { width: S, height: S, channels: 3 } }).blur(5).raw().toBuffer();
    hp = new Float32Array(S * S);
    for (let i = 0; i < S * S; i++) hp[i] = ((base[i * 3] - bl[i * 3]) + (base[i * 3 + 1] - bl[i * 3 + 1]) + (base[i * 3 + 2] - bl[i * 3 + 2])) / 3;
  }
  const P = 36;
  const mirror = (d: number) => { const t = d % (2 * P); return t < P ? t : 2 * P - 1 - t; };
  const grain = (x: number, y: number) => {
    const dl = x - x0, dr = x1 - x, dt = y - y0, db = y1 - y, m = Math.min(dl, dr, dt, db);
    let sx = x, sy = y;
    if (m === dl) sx = x0 - R - mirror(dl); else if (m === dr) sx = x1 + R + mirror(dr);
    else if (m === dt) sy = y0 - R - mirror(dt); else sy = y1 + R + mirror(db);
    return hp![clamp(sy) * W + clamp(sx)];
  };

  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const u = (x - x0) / (x1 - x0), v = (y - y0) / (y1 - y0);
    const n = hp ? grain(x, y) : (random() + random() + random() - 1.5) * sd * 1.2;
    for (let k = 0; k < 3; k++) {
      const L = edge(x0 - R, y, k, true), Rr = edge(x1 + R, y, k, true), T = edge(x, y0 - R, k, false), B = edge(x, y1 + R, k, false);
      const h = (1 - u) * L + u * Rr, vv = (1 - v) * T + v * B;
      const wh = Math.min(u, 1 - u), wv = Math.min(v, 1 - v); // trust the nearer edge pair more
      const c = (h * (wv + 1e-3) + vv * (wh + 1e-3)) / (wh + wv + 2e-3);
      px[(y * W + x) * 3 + k] = Math.max(0, Math.min(255, Math.round(c + n)));
    }
  }

  if (o.mode === 'paper') {
    // The sheet takes the table's light as a smooth plane (a fit to a ring of
    // table around it, so wood grain doesn't streak it), brought up to paper
    // white, plus a soft contact shadow.
    const pts: number[][] = [];
    for (let y = y0 - 40; y <= y1 + 40; y += 4) for (let x = x0 - 40; x <= x1 + 40; x += 4) {
      const inside = x >= x0 - 12 && x <= x1 + 12 && y >= y0 - 12 && y <= y1 + 12;
      if (!inside && x >= 0 && y >= 0 && x < W && y < W) pts.push([x, y, base[(y * W + x) * 3], base[(y * W + x) * 3 + 1], base[(y * W + x) * 3 + 2]]);
    }
    const det = (m: number[][]) => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
    const fit = [0, 1, 2].map((k) => { // least squares c = a + b·x + d·y
      let n = 0, sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0, sc = 0, sxc = 0, syc = 0;
      for (const p of pts) { const x = p[0] / W, y = p[1] / W, c = p[2 + k]; n++; sx += x; sy += y; sxx += x * x; syy += y * y; sxy += x * y; sc += c; sxc += x * c; syc += y * c; }
      const M = [[n, sx, sy], [sx, sxx, sxy], [sy, sxy, syy]], v = [sc, sxc, syc];
      const Dm = det(M);
      return [0, 1, 2].map((c) => det(M.map((r, ri) => r.map((e, ci) => (ci === c ? v[ri] : e)))) / Dm);
    });
    const plane = (x: number, y: number, k: number) => fit[k][0] + fit[k][1] * x / W + fit[k][2] * y / W;
    const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
    // Paper reads near white in a bright room and a dimmer, warmer cream in a
    // dark one: scale with the table's brightness and borrow a little of its hue.
    const tab = [0, 1, 2].map((k) => plane(cx, cy, k)), lum = (tab[0] + tab[1] + tab[2]) / 3;
    const level = 0.72 + 0.28 * Math.min(1, lum / 170);
    const target = [0, 1, 2].map((k) => Math.min(250, 244 * level * Math.pow(tab[k] / lum, 0.18)));
    const f = [0, 1, 2].map((k) => target[k] / tab[k]);
    // Contact shadow, offset down-right, only outside the sheet.
    for (let y = minY - 20; y <= maxY + 24; y++) for (let x = minX - 20; x <= maxX + 24; x++) {
      if (x >= minX && x <= maxX && y >= minY && y <= maxY) continue;
      const dx = Math.max(minX + 3 - x, 0, x - (maxX + 3)), dy = Math.max(minY + 5 - y, 0, y - (maxY + 5));
      const a = 0.18 * Math.exp(-Math.hypot(dx, dy) / 6);
      for (let k = 0; k < 3; k++) { const i = (clamp(y) * W + clamp(x)) * 3 + k; px[i] = Math.round(px[i] * (1 - a)); }
    }
    // Half the table's falloff: paper scatters light more evenly than a lit desk reads.
    for (let y = minY; y <= maxY; y++) for (let x = minX; x <= maxX; x++) for (let k = 0; k < 3; k++) {
      const i = (y * W + x) * 3 + k;
      px[i] = Math.min(255, Math.round((0.5 * plane(x, y, k) + 0.5 * tab[k]) * f[k] + (random() - 0.5) * 1.5));
    }
  }

  const opening: Rect = { left: minX + 2, top: minY + 2, width: maxX - minX - 3, height: maxY - minY - 3 };
  const image = await sharp(px, { raw: { width: S, height: S, channels: 3 } }).png().toBuffer();
  return { image, opening };
}
