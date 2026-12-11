/**
 * Photos for the copilot's intake (design decision 7): check the upload, then
 * keep only a 1024px JPEG copy of each. Originals are never stored or sent.
 */
import 'server-only';
import sharp from 'sharp';
import { INTAKE_LIMITS } from './intake-shared';

export { checkPhotos } from './intake-shared';

export interface UploadedPhoto {
  type: string;
  size: number;
  bytes: Buffer;
}

/** One photo at 1024px on its long edge, upright, JPEG quality 80, with no metadata kept. */
export async function downscale(bytes: Buffer): Promise<Buffer> {
  return sharp(bytes, { failOn: 'error' })
    .rotate() // apply the EXIF orientation, then drop it with the rest of the metadata
    .resize({ width: INTAKE_LIMITS.longEdge, height: INTAKE_LIMITS.longEdge, fit: 'inside', withoutEnlargement: true })
    .flatten({ background: '#ffffff' })
    .jpeg({ quality: 80 })
    .toBuffer();
}
