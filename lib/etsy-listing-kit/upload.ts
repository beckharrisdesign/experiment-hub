/**
 * Shared upload validation — one rule set for the client (friendly messages)
 * and the server routes (re-validate, never trust the client). Unit-tested.
 */
import { UPLOAD, AVAILABLE_PRODUCT_TYPES, parseProductType, orderVibe, type ProductType, type Vibe } from './config';

export interface UploadCandidate { type: string; size: number; }

/** Returns a human-readable error, or null if the file is acceptable. */
export function validateUpload(file: UploadCandidate): string | null {
  if (!(UPLOAD.acceptedMime as readonly string[]).includes(file.type)) {
    return 'That file type isn’t supported — please use a PNG, JPG, or SVG.';
  }
  if (file.size > UPLOAD.maxBytes) {
    const mb = Math.round(UPLOAD.maxBytes / (1024 * 1024));
    return `That file is a bit big — please keep it under ${mb} MB.`;
  }
  return null;
}

export const uploadMaxMb = Math.round(UPLOAD.maxBytes / (1024 * 1024));

/**
 * The product type a link asks for (`?type=`), kept only if the kit can build
 * it today. With none (or an unknown one) nothing is preselected: the seller
 * picks, and the upload waits for them (spec kit-product-types).
 */
export function landingProductType(search: string): ProductType | null {
  const asked = parseProductType(new URLSearchParams(search).get('type'));
  return asked && AVAILABLE_PRODUCT_TYPES.includes(asked) ? asked : null;
}

/**
 * The wall-art vibe a link asks for (`?vibe=`), or the first vibe (Japandi),
 * which the page preselects (design decision 11).
 */
export function landingVibe(search: string): Vibe {
  return orderVibe(new URLSearchParams(search).get('vibe'));
}

/** Shown when a file arrives before the seller has said what they're selling. */
export const CHOOSE_TYPE_FIRST = 'Choose what you’re selling first: wall art or embroidery.';

/** Design decision 5: a print under the pack's image size still works, but the page says so. */
export const SMALL_FILE_WARNING = 'This file is small, so the close-up may look soft.';
const SMALL_LONG_SIDE = 2000;

/** A raster print whose long side is under 2000px. SVGs scale, so they never are. */
export function isSmallPrint(mime: string, size: { width: number; height: number }): boolean {
  return mime !== 'image/svg+xml' && Math.max(size.width, size.height) < SMALL_LONG_SIDE;
}
