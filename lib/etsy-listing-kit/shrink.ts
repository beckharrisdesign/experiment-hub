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
 * never below the 2000px the images are made at. A large SVG is drawn at
 * SHRINK_LONG_SIDE and sent as a PNG, as the generator would rasterise it anyway.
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
  // The browser can refuse at any step (a canvas it won't read back, out of memory): say so plainly.
  const attempt = async <T,>(step: () => Promise<T>) => {
    try { return await step(); } catch { throw new Error(COULD_NOT_READ); }
  };
  const img = await attempt(() => deps.decode(file));
  // An SVG may be transparent, so it goes as PNG until shown to be opaque.
  let type: SendType = file.type === 'image/jpeg' ? 'image/jpeg' : 'image/png';
  let alpha: boolean | null = type === 'image/png' ? null : false;
  let long = Math.min(SHRINK_LONG_SIDE, Math.max(img.width, img.height));
  for (;;) {
    const { width, height } = shrinkSize(img.width, img.height, long);
    const blob = await attempt(() => deps.encode(img.source, width, height, type));
    if (blob.size <= SEND_MAX_BYTES) return new File([blob], rename(file.name, type), { type });
    if (type === 'image/png') {
      // Checked at the size just drawn, so it describes exactly the pixels that would be sent.
      if (alpha === null) alpha = await attempt(() => deps.hasAlpha(img.source, width, height));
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

/** An SVG's own size: its width/height, else its viewBox, else square. */
async function svgSize(file: Blob, img: HTMLImageElement): Promise<{ width: number; height: number }> {
  if (img.naturalWidth > 0 && img.naturalHeight > 0) return { width: img.naturalWidth, height: img.naturalHeight };
  const head = await file.slice(0, 64 * 1024).text();
  const box = /viewBox\s*=\s*["']\s*[-\d.eE]+[\s,]+[-\d.eE]+[\s,]+([\d.eE]+)[\s,]+([\d.eE]+)/.exec(head);
  const width = box ? Number(box[1]) : 0;
  const height = box ? Number(box[2]) : 0;
  return width > 0 && height > 0 ? { width, height } : { width: 1, height: 1 };
}

/** The real browser implementation. */
export const browserShrink: ShrinkDeps = {
  async decode(file) {
    if (file.type === 'image/svg+xml') {
      // createImageBitmap won't take an SVG; an <img> will. The object URL stays
      // live because the image is redrawn from it at each size tried.
      const img = new Image();
      img.src = URL.createObjectURL(file);
      await img.decode();
      const own = await svgSize(file, img);
      // A vector has no pixel size of its own: draw it at the long side a raster would be shrunk to.
      const k = SHRINK_LONG_SIDE / Math.max(own.width, own.height);
      return { width: Math.round(own.width * k), height: Math.round(own.height * k), source: img };
    }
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
    // Every pixel at the size being sent: a smaller copy can blend a fine
    // transparent cutout into opaque pixels. Read in strips of ~4 MB to keep
    // memory down on phones.
    const c = draw(source, width, height);
    const g = c.getContext('2d') as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
    const rows = Math.max(1, Math.floor(1_000_000 / width));
    for (let y = 0; y < height; y += rows) {
      const d = g.getImageData(0, y, width, Math.min(rows, height - y)).data;
      for (let i = 3; i < d.length; i += 4) if (d[i] < 255) return true;
    }
    return false;
  },
};
