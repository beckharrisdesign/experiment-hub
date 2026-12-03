/**
 * Shrink a large design file in the browser before it is sent (elk-wall-art-pack
 * 3.12, Katy 2026-12-03: "shrink in browser").
 *
 * Vercel refuses any function request body over 4.5 MB with a plain-text 413,
 * so a file the page accepts (up to 20 MB) could never reach the preview or
 * checkout route. A file over SEND_MAX_BYTES is redrawn at a long side of at
 * most SHRINK_LONG_SIDE: still twice the 2000px the pack images need, so
 * nothing visible is lost. PNGs stay PNG so transparency survives; an opaque
 * PNG that is still too big goes to JPEG; anything still too big steps down,
 * never below the 2000px the images are made at.
 */

/** Largest file sent as is. Vercel's limit is 4.5 MB for the whole form; this leaves room. */
export const SEND_MAX_BYTES = 4 * 1024 * 1024;
/** Long side a large file is shrunk to. */
export const SHRINK_LONG_SIDE = 4000;
/** Never shrink below the pack's own image size. */
const MIN_LONG_SIDE = 2000;
/** iOS Safari refuses canvases over ~16.7 MP. */
const MAX_AREA = 16_000_000;

export const TOO_BIG_TO_SEND = 'That file is too detailed to send. Please try a JPG, or a version under 4 MB.';
export const COULD_NOT_READ = 'This browser couldn’t prepare that file. Please try a version under 4 MB.';

type SendType = 'image/png' | 'image/jpeg';

/** What prepareUpload needs from the browser; injected so the logic is testable. */
export interface ShrinkDeps {
  decode(file: Blob): Promise<{ width: number; height: number; source: unknown }>;
  encode(source: unknown, width: number, height: number, type: SendType): Promise<Blob>;
  hasAlpha(source: unknown, width: number, height: number): Promise<boolean>;
}

/** The size to draw at: long side at most `long`, area at most MAX_AREA, ratio kept, never enlarged. */
export function shrinkSize(width: number, height: number, long: number): { width: number; height: number } {
  const k = Math.min(1, long / Math.max(width, height), Math.sqrt(MAX_AREA / (width * height)));
  return { width: Math.max(1, Math.round(width * k)), height: Math.max(1, Math.round(height * k)) };
}

const rename = (name: string, type: SendType) => name.replace(/\.[^.]+$/, '') + (type === 'image/png' ? '.png' : '.jpg');

/** The file to send: the original if it's small enough, otherwise a shrunk copy. Throws a plain message if it can't be made small enough. */
export async function prepareUpload(file: File, deps: ShrinkDeps = browserShrink): Promise<File> {
  if (file.size <= SEND_MAX_BYTES) return file;
  if (file.type === 'image/svg+xml') throw new Error(TOO_BIG_TO_SEND);
  let img: Awaited<ReturnType<ShrinkDeps['decode']>>;
  try { img = await deps.decode(file); } catch { throw new Error(COULD_NOT_READ); }
  let type: SendType = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
  let alpha: boolean | null = type === 'image/png' ? null : false;
  let long = Math.min(SHRINK_LONG_SIDE, Math.max(img.width, img.height));
  for (;;) {
    const { width, height } = shrinkSize(img.width, img.height, long);
    const blob = await deps.encode(img.source, width, height, type);
    if (blob.size <= SEND_MAX_BYTES) return new File([blob], rename(file.name, type), { type });
    if (type === 'image/png') {
      if (alpha === null) alpha = await deps.hasAlpha(img.source, width, height);
      if (!alpha) { type = 'image/jpeg'; continue; }
    }
    if (Math.max(width, height) <= MIN_LONG_SIDE) throw new Error(TOO_BIG_TO_SEND);
    long = Math.max(MIN_LONG_SIDE, Math.round(Math.max(width, height) * 0.8));
  }
}

type AnyCanvas = OffscreenCanvas | HTMLCanvasElement;
function canvas(width: number, height: number): AnyCanvas {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(width, height);
  const c = document.createElement('canvas');
  c.width = width; c.height = height;
  return c;
}
function draw(source: unknown, width: number, height: number, background?: string): AnyCanvas {
  const c = canvas(width, height);
  const g = c.getContext('2d') as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
  if (background) { g.fillStyle = background; g.fillRect(0, 0, width, height); }
  g.imageSmoothingQuality = 'high';
  g.drawImage(source as CanvasImageSource, 0, 0, width, height);
  return c;
}

/** The real browser implementation. */
export const browserShrink: ShrinkDeps = {
  async decode(file) {
    const bitmap = await createImageBitmap(file);
    return { width: bitmap.width, height: bitmap.height, source: bitmap };
  },
  async encode(source, width, height, type) {
    // JPEG has no transparency; anything clear prints on white, as the generator does.
    const c = draw(source, width, height, type === 'image/jpeg' ? '#ffffff' : undefined);
    const quality = 0.92;
    if ('convertToBlob' in c) return c.convertToBlob({ type, quality });
    return new Promise((resolve, reject) => c.toBlob((b) => (b ? resolve(b) : reject(new Error(COULD_NOT_READ))), type, quality));
  },
  async hasAlpha(source, width, height) {
    // A small copy is enough: any clear area averages to alpha under 255.
    const s = shrinkSize(width, height, 1024);
    const c = draw(source, s.width, s.height);
    const g = c.getContext('2d') as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
    const d = g.getImageData(0, 0, s.width, s.height).data;
    for (let i = 3; i < d.length; i += 4) if (d[i] < 255) return true;
    return false;
  },
};
