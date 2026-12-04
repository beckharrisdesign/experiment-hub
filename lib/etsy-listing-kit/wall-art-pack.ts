/**
 * Etsy Listing Kit — the six wall-art scenes (change elk-wall-art-pack, spec
 * kit-product-types; design decisions 6, 8 and 11).
 *
 *   1. Wall       a plain wall, one frame         ┐ photo templates, one per
 *   2. Room       a grouping of 3 or 5 frames     │ orientation, per vibe
 *   3. Close-up   the frame filling the photo     │ (assets/mockups/wall-art)
 *   5. On paper   the print on a desk, unframed   ┘
 *   4. Size guide frames drawn to scale on the vibe's empty wall
 *   6. Digital    the download card, drawn in code
 *
 * Every scene places the print whole (wall-art.ts), so its ratio and border
 * hold. Returns clean 2000px PNGs; generator.ts encodes and watermarks them.
 */
import fs from 'fs';
import path from 'path';
import sharp from 'sharp';
import { PACK_IMAGE_PX, PACK_ITEMS, type Vibe } from './config';
import { mountPrint, orientationOf, printSize, renderPrint, type PrintOrientation, type Rect } from './wall-art';

// Serverless runtimes ship no fonts (see generator.ts) — same bundled setup.
if (!process.env.FONTCONFIG_FILE) {
  process.env.FONTCONFIG_FILE = path.join(process.cwd(), 'assets', 'fonts', 'fonts.conf');
}

const S = PACK_IMAGE_PX;
const ROOT = () => path.join(process.cwd(), 'assets', 'mockups', 'wall-art');

export type PhotoSceneId = 'wall' | 'room' | 'close-up' | 'on-paper';
export type WallArtSceneId = (typeof PACK_ITEMS)['wall-art'][number]['id'];

export interface TemplateSpec {
  file: string;
  opening: Rect;
  mode: 'mat' | 'paper';
}
export interface SizeGuideSpec {
  file: string;
  pxPerInch: number;
  /** Empty wall the frames may use; their bottoms sit on `bottom`. */
  area: { left: number; right: number; top: number; bottom: number };
  /** Frame moulding colour. */
  frame: string;
  /** Label colour, chosen to read on that wall. */
  label: string;
}
export interface WallArtManifest {
  px: number;
  vibes: Record<Vibe, {
    templates: Record<`${PhotoSceneId}-${PrintOrientation}`, TemplateSpec>;
    sizeGuide: SizeGuideSpec;
  }>;
}

let manifestCache: WallArtManifest | null = null;
export function wallArtManifest(): WallArtManifest {
  if (!manifestCache) manifestCache = JSON.parse(fs.readFileSync(path.join(ROOT(), 'manifest.json'), 'utf8')) as WallArtManifest;
  return manifestCache;
}
const readAsset = (file: string) => fs.promises.readFile(path.join(ROOT(), file));

/** The prepared template a print of this size uses for a photo scene. */
export function templateFor(vibe: Vibe, scene: PhotoSceneId, width: number, height: number): TemplateSpec {
  return wallArtManifest().vibes[vibe].templates[`${scene}-${orientationOf(width, height)}`];
}

// ── size guide ───────────────────────────────────────────────────────────────

export interface PrintSize {
  /** Width × height in inches, as displayed (landscape already swapped). */
  w: number;
  h: number;
  label: string;
}

const fmt = (n: number) => (Math.round(n * 10) / 10).toString();
const inch = (a: number, b: number) => ({ w: a, h: b, label: `${fmt(a)} × ${fmt(b)} in` });
/** Standard print sizes, short side first. ISO sizes are labelled in cm, as sold. */
const SIZE_SETS: { ratio: number; sizes: PrintSize[] }[] = [
  { ratio: 2 / 3, sizes: [inch(4, 6), inch(8, 12), inch(12, 18), inch(16, 24), inch(20, 30), inch(24, 36)] },
  { ratio: 3 / 4, sizes: [inch(6, 8), inch(9, 12), inch(12, 16), inch(18, 24)] },
  { ratio: 4 / 5, sizes: [inch(4, 5), inch(8, 10), inch(16, 20), inch(24, 30)] },
  { ratio: 11 / 14, sizes: [inch(5.5, 7), inch(11, 14), inch(22, 28)] },
  { ratio: 1 / Math.SQRT2, sizes: [['A5', 14.8, 21], ['A4', 21, 29.7], ['A3', 29.7, 42], ['A2', 42, 59.4], ['A1', 59.4, 84.1]]
    .map(([n, a, b]) => ({ w: (a as number) / 2.54, h: (b as number) / 2.54, label: `${n} · ${a} × ${b} cm` })) },
  { ratio: 1, sizes: [inch(8, 8), inch(10, 10), inch(12, 12), inch(16, 16), inch(20, 20), inch(24, 24)] },
];

/**
 * The print sizes a file of this shape comes in, smallest first. A standard
 * ratio (within 1.5%) gets its standard sizes; any other shape gets its own
 * ratio at a long side of 12, 18, 24 and 36 in.
 */
export function printSizes(width: number, height: number): PrintSize[] {
  const short = Math.min(width, height), long = Math.max(width, height), r = short / long;
  const set = SIZE_SETS.find((s) => Math.abs(s.ratio - r) / s.ratio <= 0.015);
  const sizes = set ? set.sizes : [12, 18, 24, 36].map((l) => inch(Math.round(l * r * 10) / 10, l));
  return width > height ? sizes.map((s) => ({ ...s, w: s.h, h: s.w, label: s.label.replace(/([\d.]+) × ([\d.]+)/, '$2 × $1') })) : sizes;
}

const GAP_IN = 4;
/**
 * Up to three consecutive sizes, the largest set that fits the wall at true
 * scale. Smallest first, left to right.
 */
export function sizesThatFit(sizes: PrintSize[], spec: Pick<SizeGuideSpec, 'pxPerInch' | 'area'>): PrintSize[] {
  const maxW = spec.area.right - spec.area.left, maxH = spec.area.bottom - spec.area.top;
  const px = (inches: number) => inches * spec.pxPerInch;
  for (const n of [3, 2, 1]) {
    for (let end = sizes.length; end >= n; end--) {
      const set = sizes.slice(end - n, end);
      const frameIn = 2 * FRAME_IN;
      const width = set.reduce((a, s) => a + px(s.w + frameIn), 0) + px(GAP_IN) * (set.length - 1);
      const height = Math.max(...set.map((s) => px(s.h + frameIn)));
      if (width <= maxW && height <= maxH) return set;
    }
  }
  return sizes.slice(0, 1);
}

const FRAME_IN = 0.8;
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

/**
 * The colour of the room's light on paper: the mat in the vibe's plain-wall
 * photo, lifted as print paper is (wall-art.ts mountPrint). Drawn frames take
 * it so they sit in the photo's light instead of glowing white.
 */
const toneCache = new Map<Vibe, { r: number; g: number; b: number }>();
async function roomTone(vibe: Vibe): Promise<{ r: number; g: number; b: number }> {
  const hit = toneCache.get(vibe);
  if (hit) return hit;
  const spec = wallArtManifest().vibes[vibe].templates['wall-portrait'];
  const o = spec.opening;
  const patch = await sharp(await readAsset(spec.file))
    .extract({ left: o.left + (o.width >> 2), top: o.top + (o.height >> 2), width: o.width >> 1, height: o.height >> 1 })
    .toBuffer();
  const { channels } = await sharp(patch).stats();
  const lift = (v: number) => Math.min(255, Math.round(1.1 * v));
  const tone = { r: lift(channels[0].mean), g: lift(channels[1].mean), b: lift(channels[2].mean) };
  toneCache.set(vibe, tone);
  return tone;
}

async function sizeGuide(design: Buffer, vibe: Vibe): Promise<Buffer> {
  const spec = wallArtManifest().vibes[vibe].sizeGuide;
  const { width, height } = await printSize(design);
  const sizes = sizesThatFit(printSizes(width, height), spec);
  const ppi = spec.pxPerInch, m = Math.max(14, Math.round(FRAME_IN * ppi));
  const boxes = sizes.map((s) => ({ s, w: Math.round(s.w * ppi), h: Math.round(s.h * ppi) }));
  const total = boxes.reduce((a, b) => a + b.w + 2 * m, 0) + Math.round(GAP_IN * ppi) * (boxes.length - 1);
  let x = Math.round((spec.area.left + spec.area.right - total) / 2);
  const shadows: string[] = [], frames: string[] = [], labels: string[] = [];
  const prints: sharp.OverlayOptions[] = [];
  const tone = await roomTone(vibe);
  for (const b of boxes) {
    const fx = x, fy = spec.area.bottom - b.h - 2 * m, fw = b.w + 2 * m, fh = b.h + 2 * m;
    shadows.push(`<rect x="${fx + 6}" y="${fy + 12}" width="${fw}" height="${fh}" fill="#000" opacity="0.32"/>`);
    frames.push(`<rect x="${fx}" y="${fy}" width="${fw}" height="${fh}" fill="${spec.frame}"/>`,
      `<rect x="${fx + 0.5}" y="${fy + 0.5}" width="${fw - 1}" height="${fh - 1}" fill="none" stroke="#000" stroke-opacity="0.25"/>`,
      `<rect x="${fx + m - 2}" y="${fy + m - 2}" width="${b.w + 4}" height="${b.h + 4}" fill="#000" opacity="0.18"/>`);
    // Lit like the room: the prints take the same light as the mats in the wall photo.
    const lit = await sharp(await renderPrint(design, b.w, b.h))
      .composite([{ input: { create: { width: b.w, height: b.h, channels: 3, background: tone } }, blend: 'multiply' }])
      .png().toBuffer();
    prints.push({ input: lit, left: fx + m, top: fy + m });
    labels.push(`<text x="${fx + fw / 2}" y="${spec.area.bottom + 62}" font-family="Inter" font-size="38" font-weight="600" fill="${spec.label}" text-anchor="middle">${esc(b.s.label)}</text>`);
    x += fw + Math.round(GAP_IN * ppi);
  }
  const shadow = await sharp(Buffer.from(`<svg width="${S}" height="${S}" xmlns="http://www.w3.org/2000/svg">${shadows.join('')}</svg>`)).blur(14).png().toBuffer();
  return sharp(await readAsset(spec.file)).resize(S, S).composite([
    { input: shadow, blend: 'multiply' },
    { input: Buffer.from(`<svg width="${S}" height="${S}" xmlns="http://www.w3.org/2000/svg">${frames.join('')}</svg>`) },
    ...prints,
    { input: Buffer.from(`<svg width="${S}" height="${S}" xmlns="http://www.w3.org/2000/svg">${labels.join('')}</svg>`) },
  ]).png().toBuffer();
}

// ── digital download card ────────────────────────────────────────────────────

const CREAM = '#fdf3ee', INK = '#2b2320', TERRACOTTA = '#b24a2e';
/** Statements that hold for any digital-download listing; nothing seller-specific. */
export const DIGITAL_CARD_LINES = [
  'Instant download after purchase',
  'Print at home or at a print shop',
  'No physical item is shipped',
  'Frame not included',
] as const;

async function digitalCard(design: Buffer): Promise<Buffer> {
  const { width, height } = await printSize(design);
  // The print, whole, in the top of the card.
  const box = { left: 300, top: 140, width: 1400, height: 860 };
  const scale = Math.min(box.width / width, box.height / height);
  const w = Math.round(width * scale), h = Math.round(height * scale);
  const left = box.left + Math.round((box.width - w) / 2), top = box.top + Math.round((box.height - h) / 2);
  const print = await renderPrint(design, w, h);
  const shadow = await sharp(Buffer.from(`<svg width="${S}" height="${S}" xmlns="http://www.w3.org/2000/svg"><rect x="${left + 8}" y="${top + 18}" width="${w}" height="${h}" fill="#5a3a2a" opacity="0.28"/></svg>`)).blur(18).png().toBuffer();
  const lines = DIGITAL_CARD_LINES.map((l, i) => {
    const y = 1450 + i * 104;
    return `<circle cx="560" cy="${y - 17}" r="11" fill="${TERRACOTTA}"/><text x="600" y="${y}" font-family="Inter" font-size="58" fill="${INK}">${esc(l)}</text>`;
  }).join('');
  const text = Buffer.from(`<svg width="${S}" height="${S}" xmlns="http://www.w3.org/2000/svg">
<text x="${S / 2}" y="1145" font-family="Inter" font-size="42" font-weight="600" letter-spacing="12" fill="${TERRACOTTA}" text-anchor="middle">DIGITAL DOWNLOAD</text>
<text x="${S / 2}" y="1290" font-family="PT Serif" font-size="112" font-weight="700" fill="${INK}" text-anchor="middle">Print it your way</text>
${lines}</svg>`);
  return sharp({ create: { width: S, height: S, channels: 3, background: CREAM } }).composite([
    { input: shadow, blend: 'multiply' },
    { input: print, left, top },
    { input: text },
  ]).png().toBuffer();
}

// ── the pack ─────────────────────────────────────────────────────────────────

async function photoScene(design: Buffer, vibe: Vibe, scene: PhotoSceneId): Promise<Buffer> {
  const { width, height } = await printSize(design);
  const spec = templateFor(vibe, scene, width, height);
  const { image } = await mountPrint(design, { image: await readAsset(spec.file), opening: spec.opening, mode: spec.mode });
  return image;
}

const RENDER: Record<WallArtSceneId, (design: Buffer, vibe: Vibe) => Promise<Buffer>> = {
  wall: (d, v) => photoScene(d, v, 'wall'),
  room: (d, v) => photoScene(d, v, 'room'),
  'close-up': (d, v) => photoScene(d, v, 'close-up'),
  'size-guide': sizeGuide,
  'on-paper': (d, v) => photoScene(d, v, 'on-paper'),
  digital: (d) => digitalCard(d),
};

/** The six clean wall-art images for a print, in pack order, as 2000px PNGs. */
export async function wallArtImages(design: Buffer, vibe: Vibe): Promise<{ id: WallArtSceneId; label: string; image: Buffer }[]> {
  const out = [];
  for (const item of PACK_ITEMS['wall-art']) out.push({ id: item.id, label: item.label, image: await RENDER[item.id](design, vibe) });
  return out;
}
