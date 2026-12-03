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
async function renderPrint(design: Buffer, width: number, height: number): Promise<Buffer> {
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
