import { describe, expect, it } from "vitest";
import { MAX_TRACE_PX, boundsOf, signedArea, trace, type Outline } from "../../src/engine/trace";
import type { Gray } from "../../src/engine/types";
import { flat, photoLike } from "./fixtures";

/** White canvas with filled rectangles [x, y, w, h, value], painted in order. */
function rects(width: number, height: number, list: [number, number, number, number, number][]): Gray {
  const g = flat(width, height, 255);
  for (const [x0, y0, w, h, v] of list) {
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) g.data[y * width + x] = v;
  }
  return g;
}

/** Anti-aliased disc: each pixel's darkness is its (sampled) cover. */
function disc(size: number, r: number): Gray {
  const g = flat(size, size, 255), c = size / 2, n = 8;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let inside = 0;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      if (Math.hypot(x + (i + 0.5) / n - c, y + (j + 0.5) / n - c) <= r) inside++;
    }
    g.data[y * size + x] = Math.round(255 * (1 - inside / (n * n)));
  }
  return g;
}

const points = (o: Outline[]) => o.reduce((n, l) => n + l.length, 0);

// ---------------------------------------------------------------------------
// Shapes and holes
// ---------------------------------------------------------------------------
describe("trace: shapes and holes", () => {
  it("traces a solid rectangle as one outline on its pixel edges", () => {
    const o = trace(rects(40, 30, [[10, 5, 20, 12, 0]]), 50);
    expect(o).toHaveLength(1);
    expect(boundsOf(o)).toEqual({ minX: 10, minY: 5, maxX: 30, maxY: 17 });
    expect(Math.abs(signedArea(o[0]))).toBeCloseTo(240, -0.5);
  });

  it("keeps the hole in an O, wound the other way from the outside", () => {
    const o = trace(rects(40, 40, [[5, 5, 30, 30, 0], [15, 15, 10, 10, 255]]), 50);
    expect(o).toHaveLength(2);
    const areas = o.map(signedArea).sort((a, b) => b - a);
    expect(areas[0]).toBeGreaterThan(890);
    expect(areas[1]).toBeLessThan(-95);
  });

  it("closes a shape that runs off the image at the image's edge", () => {
    const o = trace(rects(20, 20, [[0, 0, 8, 20, 0]]), 50);
    expect(o).toHaveLength(1);
    expect(boundsOf(o)).toEqual({ minX: 0, minY: 0, maxX: 8, maxY: 20 });
  });

  it("follows a smooth circle to within half a pixel, with far fewer points than edge pixels", () => {
    const [o] = trace(disc(200, 80), 50);
    for (const [x, y] of o) expect(Math.abs(Math.hypot(x - 100, y - 100) - 80)).toBeLessThan(0.5);
    expect(o.length).toBeGreaterThan(12);
    expect(o.length).toBeLessThan(120);
  });

  it("never drops a point that moves the line half a pixel or more", () => {
    // A 1 px step half way along a long edge must survive.
    const o = trace(rects(100, 30, [[10, 10, 80, 10, 0], [50, 9, 40, 1, 0]]), 50);
    const ys = o[0].filter(([x, y]) => x > 20 && x < 80 && y < 12).map(([, y]) => y);
    expect(Math.min(...ys)).toBe(9);
    expect(Math.max(...ys)).toBe(10);
  });

  it("gives finite, closed-ready outlines on a noisy photo: 3+ points, no repeated end point", () => {
    const o = trace(photoLike(160, 120), 50);
    expect(o.length).toBeGreaterThan(0);
    for (const l of o) {
      expect(l.length).toBeGreaterThanOrEqual(3);
      expect(l[0]).not.toEqual(l[l.length - 1]);
      expect(l.flat().every(Number.isFinite)).toBe(true);
    }
  });
});

// ---------------------------------------------------------------------------
// Darkness cut-off
// ---------------------------------------------------------------------------
describe("trace: darkness cut-off", () => {
  const twoTone = rects(60, 30, [[5, 5, 15, 15, 0], [35, 5, 15, 15, 180]]);

  it("a higher cut-off picks up lighter parts", () => {
    expect(trace(twoTone, 50)).toHaveLength(1);
    expect(trace(twoTone, 80)).toHaveLength(2);
  });

  it("0% finds nothing and 100% finds everything that isn't pure white", () => {
    expect(trace(twoTone, 0)).toEqual([]);
    expect(trace(rects(30, 30, [[5, 5, 15, 15, 254]]), 100)).toHaveLength(1);
  });
});

// ---------------------------------------------------------------------------
// Nothing to trace, specks, size limit
// ---------------------------------------------------------------------------
describe("trace: nothing to trace, specks and large images", () => {
  it.each([255, 128, 0])("an evenly coloured image (%i) gives no outlines", (v) => {
    expect(trace(flat(50, 50, v), 60)).toEqual([]);
  });

  it("drops shapes smaller than 4 pixels and keeps larger ones", () => {
    const o = trace(rects(40, 40, [[3, 3, 1, 1, 0], [10, 3, 2, 1, 0], [20, 20, 10, 10, 0]]), 50);
    expect(o).toHaveLength(1);
    expect(boundsOf(o)).toEqual({ minX: 20, minY: 20, maxX: 30, maxY: 30 });
  });

  it("traces a large image at the limit, in proportion", () => {
    const o = trace(rects(3000, 1500, [[300, 300, 2400, 900, 0]]), 50);
    const b = boundsOf(o)!;
    expect(b.maxX).toBeLessThanOrEqual(MAX_TRACE_PX);
    expect((b.maxX - b.minX) / (b.maxY - b.minY)).toBeCloseTo(2400 / 900, 2);
  });

  it("has no bounds when there are no outlines", () => {
    expect(boundsOf([])).toBeNull();
    expect(points([])).toBe(0);
  });
});
