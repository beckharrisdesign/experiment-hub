/**
 * The copilot's photos in the browser: checked against the limits as chosen,
 * then redrawn at 1024px before they're sent. Vercel refuses a request body
 * over 4.5 MB, so ten phone photos can only reach the route this way; the
 * route downscales them again with sharp, so what is stored never depends on
 * the browser (design decision 7).
 */
import { browserShrink, shrinkSize, type ShrinkDeps } from './shrink';
import { INTAKE_LIMITS } from './intake-shared';

export const COULD_NOT_PREPARE = 'This browser couldn’t open one of those photos. Try a JPG.';

/** One photo as a JPEG at most 1024px on its long edge. */
export async function preparePhoto(file: File, deps: ShrinkDeps = browserShrink): Promise<File> {
  try {
    const img = await deps.decode(file);
    const { width, height } = shrinkSize(img.width, img.height, INTAKE_LIMITS.longEdge);
    const blob = await deps.encode(img.source, width, height, 'image/jpeg');
    return new File([blob], file.name.replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' });
  } catch {
    throw new Error(COULD_NOT_PREPARE);
  }
}
