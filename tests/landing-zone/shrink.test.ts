import { describe, it, expect, vi } from "vitest";
import type { ShrinkDeps } from "@/lib/etsy-listing-kit/shrink";
import { MIN_LONG_SIDE, prepareImages, SEND_BUDGET, shareFor, shrinkImage, START_LONG_SIDE, TOO_DETAILED } from "@/lib/landing-zone/shrink";

// 1.6 A large photo is shrunk to fit (design D3).

const MB = 1024 * 1024;

function fakeFile(name: string, size: number, type = "image/png"): File {
  const f = new File([new Uint8Array(1)], name, { type });
  Object.defineProperty(f, "size", { value: size });
  return f;
}

/** A fake browser whose encoded size is proportional to pixel count. */
function deps(width: number, height: number, bytesPerPixel: number): ShrinkDeps & { encode: ReturnType<typeof vi.fn> } {
  const encode = vi.fn(async (_src: unknown, w: number, h: number) => {
    const b = new Blob([new Uint8Array(1)], { type: "image/jpeg" });
    Object.defineProperty(b, "size", { value: Math.round(w * h * bytesPerPixel) });
    return b;
  });
  return {
    decode: vi.fn(async () => ({ width, height, source: "img" })),
    encode,
    hasAlpha: vi.fn(async () => false),
  };
}

describe("landing-zone image shrink", () => {
  it("splits the budget evenly and keeps room under 4 MB", () => {
    expect(SEND_BUDGET).toBeLessThan(4 * MB);
    expect(shareFor(1)).toBe(SEND_BUDGET);
    expect(shareFor(5)).toBe(Math.floor(SEND_BUDGET / 5));
  });

  it("sends an image within its share as it is", async () => {
    const file = fakeFile("shot.png", 600_000);
    const d = deps(1170, 2532, 1);
    expect(await shrinkImage(file, shareFor(5), d)).toBe(file);
    expect(d.decode).not.toHaveBeenCalled();
  });

  it("redraws an image over its share as a JPEG no longer than 2560 px", async () => {
    const d = deps(4032, 3024, 0.3);
    const out = await shrinkImage(fakeFile("IMG_1.png", 9 * MB), shareFor(1), d);
    expect(out.type).toBe("image/jpeg");
    expect(out.name).toBe("IMG_1.jpg");
    expect(out.size).toBeLessThanOrEqual(shareFor(1));
    const [, w, h, type] = d.encode.mock.calls[0];
    expect(Math.max(w, h)).toBe(START_LONG_SIDE);
    expect(type).toBe("image/jpeg");
  });

  it("steps down until the image fits its share, never below 1280 px", async () => {
    const d = deps(1170, 2532, 0.8);
    const out = await shrinkImage(fakeFile("shot.png", 2 * MB), shareFor(5), d);
    expect(out.size).toBeLessThanOrEqual(shareFor(5));
    const sizes = d.encode.mock.calls.map(([, w, h]) => Math.max(w, h));
    expect(sizes.length).toBeGreaterThan(1);
    expect(Math.min(...sizes)).toBeGreaterThanOrEqual(MIN_LONG_SIDE);
  });

  it("refuses an image that won't fit even at 1280 px", async () => {
    const d = deps(1170, 2532, 10);
    await expect(shrinkImage(fakeFile("noisy.png", 20 * MB), shareFor(5), d)).rejects.toThrow(TOO_DETAILED);
  });

  it("prepares 5 large screenshots to fit 4 MB together, in order", async () => {
    const files = [1, 2, 3, 4, 5].map((i) => fakeFile(`shot-${i}.png`, 3 * MB));
    const out = await prepareImages(files, deps(1170, 2532, 0.4));
    expect(out.map((f) => f.name)).toEqual(["shot-1.jpg", "shot-2.jpg", "shot-3.jpg", "shot-4.jpg", "shot-5.jpg"]);
    expect(out.reduce((sum, f) => sum + f.size, 0)).toBeLessThanOrEqual(SEND_BUDGET);
  });
});
