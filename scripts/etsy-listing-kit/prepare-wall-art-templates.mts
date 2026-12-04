/**
 * Prepare the wall-art templates (change elk-wall-art-pack, task 3.9). Run once
 * per approved template set; the output is committed.
 *
 *   ./node_modules/.bin/tsx scripts/etsy-listing-kit/prepare-wall-art-templates.mts <source-dir>
 *
 * <source-dir> holds one folder per vibe (japandi/, dark-academia/,
 * woodsy-apothecary/), each with the 13 generated PNGs Katy approved on Figma
 * page 03 "Wall Art Templates — generated (review)" (file A0iegd8mnikPIb6q8XzY2V,
 * sections "<Vibe> set — for review"): wall-, room-, closeup- and paper- in
 * -portrait/-landscape/-square, plus size-guide-wall.
 *
 * Writes assets/mockups/wall-art/<vibe>/*.jpg and assets/mockups/wall-art/manifest.json.
 */
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { prepareTemplate, TEMPLATE_PX } from '../../lib/etsy-listing-kit/wall-art-templates.ts';
import { VIBES, type Vibe } from '../../lib/etsy-listing-kit/config.ts';
import type { WallArtManifest, PhotoSceneId, SizeGuideSpec } from '../../lib/etsy-listing-kit/wall-art-pack.ts';

const src = process.argv[2];
if (!src) throw new Error('Usage: prepare-wall-art-templates.mts <source-dir>');
const OUT = path.join(process.cwd(), 'assets', 'mockups', 'wall-art');

/** Source file prefix → scene id. */
const SCENES: { prefix: string; scene: PhotoSceneId; mode: 'mat' | 'paper'; realGrain?: boolean }[] = [
  { prefix: 'wall', scene: 'wall', mode: 'mat' },
  { prefix: 'room', scene: 'room', mode: 'mat' },
  { prefix: 'closeup', scene: 'close-up', mode: 'mat', realGrain: true },
  { prefix: 'paper', scene: 'on-paper', mode: 'paper' },
];
const ORIENTATIONS = ['portrait', 'landscape', 'square'] as const;

/**
 * Size-guide walls, measured by hand on the 2000px photos (2026-12-03):
 * `area` is the empty wall the frames may use (bottoms sit on `bottom`, labels
 * go just below it, clear of the furniture and anything standing on it), and `pxPerInch` comes from the
 * furniture in each photo (Japandi's ~71in sideboard, dark academia's
 * candlestick, the apothecary bottles).
 */
const SIZE_GUIDES: Record<Vibe, Omit<SizeGuideSpec, 'file'>> = {
  japandi: { pxPerInch: 25, area: { left: 620, right: 1900, top: 80, bottom: 1150 }, frame: '#a8865f', label: '#4f463e' },
  'dark-academia': { pxPerInch: 25, area: { left: 120, right: 1880, top: 80, bottom: 1200 }, frame: '#3a2416', label: '#eadfc8' },
  'woodsy-apothecary': { pxPerInch: 30, area: { left: 140, right: 1640, top: 80, bottom: 1150 }, frame: '#4a3526', label: '#4f4033' },
};

const manifest = { px: TEMPLATE_PX, vibes: {} } as WallArtManifest;
for (const vibe of VIBES) {
  const dir = path.join(OUT, vibe);
  fs.mkdirSync(dir, { recursive: true });
  const templates = {} as WallArtManifest['vibes'][Vibe]['templates'];
  for (const s of SCENES) {
    for (const o of ORIENTATIONS) {
      const file = `${s.prefix}-${o}.png`;
      const prepared = await prepareTemplate(fs.readFileSync(path.join(src, vibe, file)), { mode: s.mode, realGrain: s.realGrain });
      const name = `${s.scene}-${o}.jpg`;
      fs.writeFileSync(path.join(dir, name), await sharp(prepared.image).jpeg({ quality: 88, mozjpeg: true }).toBuffer());
      templates[`${s.scene}-${o}`] = { file: `${vibe}/${name}`, opening: prepared.opening, mode: s.mode };
      console.log(vibe, name, prepared.opening);
    }
  }
  const wall = await sharp(fs.readFileSync(path.join(src, vibe, 'size-guide-wall.png')))
    .resize(TEMPLATE_PX, TEMPLATE_PX, { kernel: 'lanczos3' }).removeAlpha().jpeg({ quality: 88, mozjpeg: true }).toBuffer();
  fs.writeFileSync(path.join(dir, 'size-guide.jpg'), wall);
  manifest.vibes[vibe] = { templates, sizeGuide: { file: `${vibe}/size-guide.jpg`, ...SIZE_GUIDES[vibe] } };
}
fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
console.log('wrote', path.join(OUT, 'manifest.json'));
