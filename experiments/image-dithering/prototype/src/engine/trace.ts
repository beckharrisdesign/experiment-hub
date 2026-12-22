import { resample } from "./pipeline";
import type { Gray } from "./types";

/**
 * One closed outline, in pixels of the traced image: x right, y down, (0, 0) the top-left corner.
 * The last point joins the first and is not repeated. Outsides and holes wind opposite ways.
 */
export type Outline = [number, number][];
export type Bounds = { minX: number; minY: number; maxX: number; maxY: number };

/** Longest side that is traced; larger images are shrunk first (dither-expand-dxf design, decision 10). */
export const MAX_TRACE_PX = 2000;
/** Shapes with less area than this, in pixels, are specks. */
export const MIN_AREA_PX = 4;
/** A point is dropped when leaving it out moves the line by less than this, in pixels. */
const TOLERANCE_PX = 0.35;

/**
 * Trace the parts darker than the cut-off (0–100, higher picks up lighter parts) into outlines.
 * Marching squares: each edge is placed between two pixel centres in proportion to their gray, so
 * an anti-aliased curve comes out smooth instead of stepped. An evenly coloured image has no
 * shapes, so it gives none, however dark it is.
 */
export function trace(src: Gray, cutoff: number): Outline[] {
  const scale = MAX_TRACE_PX / Math.max(src.width, src.height);
  const g = scale < 1
    ? resample(src, Math.max(1, Math.round(src.width * scale)), Math.max(1, Math.round(src.height * scale)))
    : src;
  // Half way between two gray values, so no pixel ever sits exactly on the level.
  const level = Math.round((255 * cutoff) / 100) - 0.5;
  let dark = 0;
  for (const v of g.data) if (v < level) dark++;
  if (dark === 0 || dark === g.data.length) return [];

  return follow(g, level)
    .filter((o) => Math.abs(signedArea(o)) >= MIN_AREA_PX)
    .map(simplify)
    .filter((o) => o.length >= 3);
}

export function boundsOf(outlines: Outline[]): Bounds | null {
  if (outlines.length === 0) return null;
  const b: Bounds = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
  for (const o of outlines) for (const [x, y] of o) {
    if (x < b.minX) b.minX = x;
    if (x > b.maxX) b.maxX = x;
    if (y < b.minY) b.minY = y;
    if (y > b.maxY) b.maxY = y;
  }
  return b;
}

/** Positive for an outside, negative for a hole. */
export function signedArea(o: Outline): number {
  let sum = 0;
  for (let i = 0, j = o.length - 1; i < o.length; j = i++) sum += o[j][0] * o[i][1] - o[i][0] * o[j][1];
  return sum / 2;
}

/** Walk every boundary between dark and light. The image gets a white border, so all of them close. */
function follow(g: Gray, level: number): Outline[] {
  const W = g.width + 2, H = g.height + 2;
  const at = (x: number, y: number) =>
    x === 0 || y === 0 || x === W - 1 || y === H - 1 ? 255 : g.data[(y - 1) * g.width + (x - 1)];

  // A crossing sits on the grid line right of (even id) or below (odd id) sample (x, y).
  // Each has one way in and one way out, so `next` holds every outline as a loop.
  const next = new Int32Array(2 * W * H).fill(-1);
  for (let y = 0; y < H - 1; y++) for (let x = 0; x < W - 1; x++) {
    const v = [at(x, y), at(x + 1, y), at(x + 1, y + 1), at(x, y + 1)]; // clockwise from top left
    const d = v.map((n) => n < level);
    if (d[0] === d[1] && d[1] === d[2] && d[2] === d[3]) continue;
    const i = y * W + x;
    const edge = [2 * i, 2 * (i + 1) + 1, 2 * (i + W), 2 * i + 1]; // top, right, bottom, left
    const outs: number[] = [], ins: number[] = [];
    for (let k = 0; k < 4; k++) if (d[k] !== d[(k + 1) % 4]) (d[k] ? outs : ins).push(k);
    if (outs.length === 1) { next[edge[outs[0]]] = edge[ins[0]]; continue; }
    // Two dark corners facing each other: joined if the middle is dark, apart if it's light.
    const joined = (v[0] + v[1] + v[2] + v[3]) / 4 < level;
    for (const k of outs) next[edge[k]] = edge[(k + (joined ? 1 : 3)) % 4];
  }

  const point = (id: number): [number, number] => {
    const i = id >> 1, x = i % W, y = (i - x) / W, down = id & 1;
    const a = at(x, y), b = down ? at(x, y + 1) : at(x + 1, y);
    const t = (level - a) / (b - a);
    return down ? [x - 0.5, y - 0.5 + t] : [x - 0.5 + t, y - 0.5];
  };

  const outlines: Outline[] = [];
  for (let start = 0; start < next.length; start++) {
    if (next[start] < 0) continue;
    const o: Outline = [];
    for (let id = start; next[id] >= 0;) {
      o.push(point(id));
      const to = next[id];
      next[id] = -1;
      id = to;
    }
    outlines.push(o);
  }
  return outlines;
}

/** Ramer–Douglas–Peucker on a loop, split at two far-apart points so both are real corners. */
function simplify(o: Outline): Outline {
  const farthest = (from: number) => {
    let best = 0, max = -1;
    for (let i = 0; i < o.length; i++) {
      const dist = (o[i][0] - o[from][0]) ** 2 + (o[i][1] - o[from][1]) ** 2;
      if (dist > max) { max = dist; best = i; }
    }
    return best;
  };
  const a = farthest(0), b = farthest(a);
  const loop = [...o.slice(a), ...o.slice(0, a), o[a]];
  const mid = (b - a + o.length) % o.length;
  const keep = new Uint8Array(loop.length);
  keep[0] = keep[mid] = 1;
  const stack: [number, number][] = [[0, mid], [mid, loop.length - 1]];
  while (stack.length) {
    const [i, j] = stack.pop()!;
    const [x0, y0] = loop[i], dx = loop[j][0] - x0, dy = loop[j][1] - y0, len2 = dx * dx + dy * dy;
    let max = TOLERANCE_PX ** 2, split = -1;
    for (let k = i + 1; k < j; k++) {
      const px = loop[k][0] - x0, py = loop[k][1] - y0;
      const t = len2 === 0 ? 0 : Math.min(1, Math.max(0, (px * dx + py * dy) / len2));
      const dist = (px - t * dx) ** 2 + (py - t * dy) ** 2;
      if (dist >= max) { max = dist; split = k; }
    }
    if (split < 0) continue;
    keep[split] = 1;
    stack.push([i, split], [split, j]);
  }
  return loop.filter((_, i) => keep[i] === 1);
}
