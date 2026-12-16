/**
 * Crop check for the photo-size page (change elk-photo-size-page, task 3.8,
 * design decision 4). Etsy's help article says to avoid square crops because
 * thumbnails are cropped to square, portrait and landscape depending on where
 * they show; the kit makes 2000 × 2000 squares. This runs one real kit image
 * through those crops and says whether the print survives them.
 *
 *   ./node_modules/.bin/tsx scripts/etsy-listing-kit/photo-size-crops.mts
 *
 * The scene is the kit's real first wall-art image ("Framed on a wall",
 * Japandi, the preselected vibe), made by the same code the generator runs.
 * The print is a 2:3 portrait test design drawn here: the most common print
 * ratio, and the tallest one the kit's portrait templates hold.
 *
 * Writes experiments/etsy-listing-kit/photo-size/{test-print-2x3,crop-square,
 * crop-landscape-4x3,crop-portrait-3x4}.jpg (the wall scene, halved) and
 * prints, for 2:3, 3:2 and 1:1 prints in each vibe's four photo scenes,
 * whether each centre crop keeps the whole print.
 */
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { PACK_IMAGE_PX, VIBES } from '../../lib/etsy-listing-kit/config.ts';
import { mountRect, type Rect } from '../../lib/etsy-listing-kit/wall-art.ts';
import { templateFor, wallArtImages, type PhotoSceneId } from '../../lib/etsy-listing-kit/wall-art-pack.ts';

const OUT = path.join(process.cwd(), 'experiments', 'etsy-listing-kit', 'photo-size');
const S = PACK_IMAGE_PX;
const PRINT = { width: 1200, height: 1800 };
const VIBE = 'japandi' as const;

/** A 2:3 print with a white border, a sage field, a sun and three stems. */
function testPrintSvg({ width: w, height: h }: typeof PRINT): string {
  const b = Math.round(0.06 * w);
  const stems = [0.3, 0.5, 0.7].map((x, i) => {
    const cx = Math.round(x * w);
    const top = Math.round(h * (0.42 + 0.06 * (i % 2)));
    return `<path d="M${cx} ${h - b - 40} C ${cx - 60} ${h * 0.7}, ${cx + 60} ${h * 0.55}, ${cx} ${top}" stroke="#2f4a3a" stroke-width="14" fill="none"/>
      <ellipse cx="${cx - 40}" cy="${top + 120}" rx="46" ry="20" fill="#2f4a3a" transform="rotate(-30 ${cx - 40} ${top + 120})"/>
      <ellipse cx="${cx + 40}" cy="${top + 220}" rx="46" ry="20" fill="#2f4a3a" transform="rotate(30 ${cx + 40} ${top + 220})"/>`;
  }).join('\n');
  return `<svg width="${w}" height="${h}" xmlns="http://www.w3.org/2000/svg">
    <rect width="${w}" height="${h}" fill="#ffffff"/>
    <rect x="${b}" y="${b}" width="${w - 2 * b}" height="${h - 2 * b}" fill="#c9d3c0"/>
    <circle cx="${w / 2}" cy="${Math.round(h * 0.28)}" r="${Math.round(w * 0.16)}" fill="#b24a2e"/>
    ${stems}
  </svg>`;
}

interface Crop { name: string; rect: Rect }
const CROPS: Crop[] = [
  { name: 'square', rect: { left: 0, top: 0, width: S, height: S } },
  { name: 'landscape-4x3', rect: { left: 0, top: (S - (S * 3) / 4) / 2, width: S, height: (S * 3) / 4 } },
  { name: 'portrait-3x4', rect: { left: (S - (S * 3) / 4) / 2, top: 0, width: (S * 3) / 4, height: S } },
];

/** How many px of the print a crop cuts off, on each side (0 = kept whole). */
function cut(print: Rect, crop: Rect) {
  return {
    top: Math.max(0, crop.top - print.top),
    bottom: Math.max(0, print.top + print.height - (crop.top + crop.height)),
    left: Math.max(0, crop.left - print.left),
    right: Math.max(0, print.left + print.width - (crop.left + crop.width)),
  };
}

fs.mkdirSync(OUT, { recursive: true });
const design = await sharp(Buffer.from(testPrintSvg(PRINT))).png().toBuffer();
const images = await wallArtImages(design, VIBE);
const wall = images.find((i) => i.id === 'wall');
if (!wall) throw new Error('The kit made no wall scene.');

await sharp(design).jpeg({ quality: 85 }).toFile(path.join(OUT, 'test-print-2x3.jpg'));
for (const c of CROPS) {
  await sharp(wall.image).extract(c.rect).resize({ width: c.rect.width / 2 }).jpeg({ quality: 85 })
    .toFile(path.join(OUT, `crop-${c.name}.jpg`));
}

// The numbers cover the landscape and square ratios too, whose templates differ.
const RATIOS: [string, number, number][] = [['2:3', 1200, 1800], ['3:2', 1800, 1200], ['1:1', 1500, 1500]];
const rows: string[] = [];
let checked = 0;
let cutCount = 0;
for (const vibe of VIBES) {
  for (const [ratio, w, h] of RATIOS) {
    for (const scene of ['wall', 'room', 'close-up', 'on-paper'] as PhotoSceneId[]) {
      const print = mountRect(w, h, templateFor(vibe, scene, w, h));
      for (const c of CROPS) {
        const k = cut(print, c.rect);
        const total = k.top + k.bottom + k.left + k.right;
        checked += 1;
        if (total) cutCount += 1;
        rows.push(`${vibe.padEnd(18)} ${ratio.padEnd(4)} ${scene.padEnd(9)} ${c.name.padEnd(14)} print ${print.left},${print.top} ${print.width}×${print.height}  ${total ? `CUT top ${k.top} bottom ${k.bottom} left ${k.left} right ${k.right}` : 'whole'}`);
      }
    }
  }
}
console.log(rows.join('\n'));
console.log(`\n${checked} crops checked, ${cutCount} cut the print.`);
console.log(`\nWrote ${OUT}`);
