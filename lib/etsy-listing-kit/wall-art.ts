/**
 * Etsy Listing Kit — wall-art placement (change elk-wall-art-pack, spec
 * kit-product-types, design decisions 4 and 6).
 *
 * A print is placed whole. Unlike the embroidery path in generator.ts, there
 * is no trim, no background knockout and no multiply blend: the print is
 * fitted inside the template's mat opening with `contain` (never cropped or
 * stretched), the mat absorbs the leftover space, and it composites with a
 * normal blend so its colours stay true. A white border in the file stays
 * white because nothing here ever makes a pixel transparent; a transparent
 * area in the file is printed on white paper.
 *
 * Each placement reports the rectangle it put the print in, which is what the
 * ratio tests read (and check against the pixels).
 */
import sharp from 'sharp';

/** A rectangle in a template's 2000px space. */
export interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export type PrintOrientation = 'portrait' | 'landscape' | 'square';

/**
 * One photo template: the scene image and where its mat opening is. Scenes 1,
 * 2, 3 and 5 each come in portrait, landscape and square (decision 6).
 */
export interface PrintTemplate {
  /** The scene photo, at the size it is composited at (2000px square for most scenes). */
  image: Buffer;
  /** The mat opening, in the template image's pixels. */
  mat: Rect;
  /**
   * Optional reflection over the glass, the same size as `image`. It carries
   * its own (low) opacity in its alpha channel and is laid over with `screen`,
   * so it only ever lightens.
   */
  glare?: Buffer;
}

/** Within this much of 1:1, a print counts as square. */
const SQUARE_TOLERANCE = 0.03;

/** Which template orientation a print of this size uses. */
export function orientationOf(width: number, height: number): PrintOrientation {
  const ratio = width / height;
  if (Math.abs(ratio - 1) <= SQUARE_TOLERANCE) return 'square';
  return ratio > 1 ? 'landscape' : 'portrait';
}

/**
 * The largest rectangle with the print's ratio that fits inside the mat
 * opening, centred in it. Rounded to whole pixels, so the ratio holds to
 * within a pixel on each side.
 */
export function containRect(printWidth: number, printHeight: number, mat: Rect): Rect {
  const scale = Math.min(mat.width / printWidth, mat.height / printHeight);
  const width = Math.max(1, Math.round(printWidth * scale));
  const height = Math.max(1, Math.round(printHeight * scale));
  return {
    left: mat.left + Math.floor((mat.width - width) / 2),
    top: mat.top + Math.floor((mat.height - height) / 2),
    width,
    height,
  };
}

/** The print's width and height as it is displayed (EXIF rotation applied). */
export async function printSize(design: Buffer): Promise<{ width: number; height: number }> {
  const meta = await sharp(design).metadata();
  if (!meta.width || !meta.height) throw new Error('Could not read the print’s size.');
  const swapped = (meta.orientation ?? 1) >= 5; // EXIF 5–8 rotate a quarter turn
  return swapped ? { width: meta.height, height: meta.width } : { width: meta.width, height: meta.height };
}

/**
 * The print rendered at exactly `width` × `height`, opaque, on white. SVGs are
 * rasterised at a density high enough to reach that size, so they stay sharp.
 */
export async function renderPrint(design: Buffer, width: number, height: number): Promise<Buffer> {
  const meta = await sharp(design).metadata();
  let input = sharp(design);
  if (meta.format === 'svg' && meta.width && meta.height) {
    const density = Math.min(2400, Math.ceil(72 * Math.max(width / meta.width, height / meta.height)));
    input = sharp(design, { density: Math.max(72, density) });
  }
  return input
    .rotate() // apply EXIF orientation before sizing
    .resize(width, height, { fit: 'fill' }) // width × height already has the print's ratio
    .flatten({ background: '#ffffff' })
    .png()
    .toBuffer();
}

/**
 * Place a print inside a template's mat opening. Returns the composited scene
 * (PNG, the template's size) and the rectangle the print occupies.
 */
export async function placePrint(design: Buffer, template: PrintTemplate): Promise<{ image: Buffer; placed: Rect }> {
  const { width, height } = await printSize(design);
  const placed = containRect(width, height, template.mat);
  const print = await renderPrint(design, placed.width, placed.height);
  const layers: sharp.OverlayOptions[] = [{ input: print, left: placed.left, top: placed.top, blend: 'over' }];
  if (template.glare) layers.push({ input: template.glare, left: 0, top: 0, blend: 'screen' });
  const image = await sharp(template.image).composite(layers).png().toBuffer();
  return { image, placed };
}

/** A prepared photo template (wall-art-templates.ts): its window already filled. */
export interface MountTemplate {
  /** The 2000px scene, window filled with mat (or lit paper). */
  image: Buffer;
  /** Where the generated window was: the area a new window may be cut in. */
  opening: Rect;
  /** `mat`: cut a bevelled window in the mat. `paper`: lay the print on the sheet with a margin. */
  mode: 'mat' | 'paper';
}

/** Gap between a cut window and the old opening's edge, so the bevel sits on clean mat. */
const MAT_INSET = 6;
/** On paper, the print's margin: this share of the sheet's short side. */
const PAPER_MARGIN = 0.07;
/** Print paper reads a touch brighter than the mat beside it. */
const PAPER_LIFT = 1.1;
/** A mat's cut bevel catches more light than its face. */
const BEVEL_LIFT = 1.12;
const BEVEL = 5;

const inset = (r: Rect, d: number): Rect => ({ left: r.left + d, top: r.top + d, width: r.width - 2 * d, height: r.height - 2 * d });

/** Where a print of this size lands in a template: whole, centred, inside the opening. */
export function mountRect(printWidth: number, printHeight: number, t: Pick<MountTemplate, 'opening' | 'mode'>): Rect {
  const d = t.mode === 'paper' ? Math.round(PAPER_MARGIN * Math.min(t.opening.width, t.opening.height)) : MAT_INSET;
  return containRect(printWidth, printHeight, inset(t.opening, d));
}

/**
 * Mount a print in a prepared photo template (design decision 8): cut a
 * window to the print's own ratio, so the mat (or the sheet's margin) takes up
 * the difference, then let the scene's light fall across the print so it sits
 * in the room rather than on top of it. The print is never cropped or
 * stretched: it fills `placed` exactly, which the ratio tests read.
 */
export async function mountPrint(design: Buffer, t: MountTemplate): Promise<{ image: Buffer; placed: Rect }> {
  const { width, height } = await printSize(design);
  const placed = mountRect(width, height, t);
  // The scene's light under the print: the filled window, blurred to its light alone.
  const lightRaw = await sharp(t.image).removeAlpha().extract(placed).blur(12).raw().toBuffer();
  const light = await sharp(lightRaw, { raw: { width: placed.width, height: placed.height, channels: 3 } })
    .linear(PAPER_LIFT, 0).png().toBuffer();
  const print = await renderPrint(design, placed.width, placed.height);
  const lit = await sharp(print).composite([{ input: light, blend: 'multiply' }]).png().toBuffer();

  const layers: sharp.OverlayOptions[] = [];
  if (t.mode === 'mat') {
    const c = ((placed.height >> 1) * placed.width + (placed.width >> 1)) * 3;
    const bevel = [0, 1, 2].map((k) => Math.min(255, Math.round(BEVEL_LIFT * lightRaw[c + k])));
    layers.push({
      input: Buffer.from(`<svg width="${placed.width + 2 * BEVEL}" height="${placed.height + 2 * BEVEL}" xmlns="http://www.w3.org/2000/svg">
<rect width="100%" height="100%" fill="rgb(${bevel.join(',')})"/>
<rect width="100%" height="2" fill="#000" opacity="0.10"/><rect width="2" height="100%" fill="#000" opacity="0.06"/></svg>`),
      left: placed.left - BEVEL, top: placed.top - BEVEL,
    });
  }
  layers.push({ input: lit, left: placed.left, top: placed.top });
  if (t.mode === 'mat') {
    // The mat's cut edge shades the print's top and left a little.
    layers.push({
      input: Buffer.from(`<svg width="${placed.width}" height="${placed.height}" xmlns="http://www.w3.org/2000/svg"><defs>
<linearGradient id="t" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity="0.16"/><stop offset="1" stop-color="#000" stop-opacity="0"/></linearGradient>
<linearGradient id="l" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#000" stop-opacity="0.10"/><stop offset="1" stop-color="#000" stop-opacity="0"/></linearGradient></defs>
<rect width="${placed.width}" height="6" fill="url(#t)"/><rect width="5" height="${placed.height}" fill="url(#l)"/></svg>`),
      left: placed.left, top: placed.top, blend: 'multiply',
    });
  }
  const image = await sharp(t.image).removeAlpha().composite(layers).png().toBuffer();
  return { image, placed };
}
