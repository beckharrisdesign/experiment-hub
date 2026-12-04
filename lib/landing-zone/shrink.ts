/**
 * Shrink chosen images to share the 4 MB request cap (landing-zone-screenshot-upload
 * design D3). Runs when the read starts, because each image's share depends on
 * how many there are.
 *
 * Reuses the Etsy Listing Kit's size maths and browser drawing
 * (lib/etsy-listing-kit/shrink.ts); what differs is the shared budget and that
 * everything shrunk goes as JPEG, since screenshots and photos have nothing
 * transparent the model needs.
 */
import { browserShrink, shrinkSize, type ShrinkDeps } from "../etsy-listing-kit/shrink";

/** The whole request's budget for images; the rest of 4 MB is room for the form. */
export const SEND_BUDGET = Math.floor(3.8 * 1024 * 1024);
/** First long side tried for an image over its share. */
export const START_LONG_SIDE = 2560;
/** Never below this: email text stays readable. */
export const MIN_LONG_SIDE = 1280;

export const TOO_DETAILED = "That image is too detailed to send. Try a smaller screenshot or crop it.";
export const COULD_NOT_PREPARE = "This browser couldn't prepare that image. Try a PNG or JPEG.";

export function shareFor(count: number): number {
  return Math.floor(SEND_BUDGET / Math.max(1, count));
}

const asJpegName = (name: string) => name.replace(/\.[^.]+$/, "") + ".jpg";

/** The image to send: as it is if within its share, otherwise a JPEG at the largest long side that fits. */
export async function shrinkImage(file: File, share: number, deps: ShrinkDeps = browserShrink): Promise<File> {
  if (file.size <= share) return file;
  const attempt = async <T,>(step: () => Promise<T>) => {
    try {
      return await step();
    } catch {
      throw new Error(COULD_NOT_PREPARE);
    }
  };
  const img = await attempt(() => deps.decode(file));
  let long = Math.min(START_LONG_SIDE, Math.max(img.width, img.height));
  for (;;) {
    const { width, height } = shrinkSize(img.width, img.height, long);
    const blob = await attempt(() => deps.encode(img.source, width, height, "image/jpeg"));
    if (blob.size <= share) return new File([blob], asJpegName(file.name), { type: "image/jpeg" });
    if (Math.max(width, height) <= MIN_LONG_SIDE) throw new Error(TOO_DETAILED);
    long = Math.max(MIN_LONG_SIDE, Math.round(Math.max(width, height) * 0.8));
  }
}

/** Every chosen image, each within an equal share of the budget, in order. */
export async function prepareImages(files: File[], deps: ShrinkDeps = browserShrink): Promise<File[]> {
  const share = shareFor(files.length);
  const out: File[] = [];
  for (const file of files) out.push(await shrinkImage(file, share, deps));
  return out;
}
