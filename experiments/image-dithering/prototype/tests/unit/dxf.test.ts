import { describe, expect, it } from "vitest";
import { writeDxf } from "../../src/engine/dxf";
import { trace, type Outline } from "../../src/engine/trace";
import { flat } from "./fixtures";

/** A DXF is pairs of lines: a group code, then its value. */
function pairs(dxf: string): [number, string][] {
  const lines = dxf.split("\r\n");
  expect(lines.pop()).toBe("");
  expect(lines.length % 2).toBe(0);
  return Array.from({ length: lines.length / 2 }, (_, i) => [Number(lines[2 * i]), lines[2 * i + 1]]);
}

function header(dxf: string, name: string): string {
  const p = pairs(dxf), i = p.findIndex(([c, v]) => c === 9 && v === name);
  return p[i + 1][1];
}

function polylines(dxf: string): { closed: boolean; count: number; pts: Outline }[] {
  const out: { closed: boolean; count: number; pts: Outline }[] = [];
  let on = false;
  for (const [c, v] of pairs(dxf)) {
    if (c === 0) { on = v === "LWPOLYLINE"; if (on) out.push({ closed: false, count: 0, pts: [] }); continue; }
    if (!on) continue;
    const l = out[out.length - 1];
    if (c === 90) l.count = Number(v);
    if (c === 70) l.closed = (Number(v) & 1) === 1;
    if (c === 10) l.pts.push([Number(v), 0]);
    if (c === 20) l.pts[l.pts.length - 1][1] = Number(v);
  }
  return out;
}

const span = (dxf: string) => {
  const all = polylines(dxf).flatMap((l) => l.pts), xs = all.map((p) => p[0]), ys = all.map((p) => p[1]);
  return { minX: Math.min(...xs), minY: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
};

// Off-centre on purpose: blank margins must not count towards the width.
const L_SHAPE: Outline = [[30, 20], [70, 20], [70, 30], [40, 30], [40, 40], [30, 40]];

describe("DXF writer: size and units", () => {
  it.each([
    ["mm", 100, "4", "1"],
    ["in", 4, "1", "0"],
  ] as const)("%s: spans exactly the width set, in proportion, and labels the unit", (unit, width, insunits, measurement) => {
    const dxf = writeDxf([L_SHAPE], { width, unit });
    expect(span(dxf)).toEqual({ minX: 0, minY: 0, w: width, h: width / 2 });
    expect(header(dxf, "$INSUNITS")).toBe(insunits);
    expect(header(dxf, "$MEASUREMENT")).toBe(measurement);
  });

  it("holds the exact width for awkward ratios too", () => {
    const o: Outline = [[1 / 3, 0], [7.77, 0.1], [5, 9.13]];
    expect(span(writeDxf([o], { width: 100, unit: "mm" })).w).toBe(100);
  });
});

describe("DXF writer: shapes", () => {
  it("is the right way up: the top of the image has the largest Y", () => {
    const [l] = polylines(writeDxf([L_SHAPE], { width: 40, unit: "mm" }));
    expect(l.pts[0]).toEqual([0, 20]);
    expect(l.pts[5]).toEqual([0, 0]);
    expect(l.pts[1]).toEqual([40, 20]); // not mirrored
  });

  it("writes every outline once, closed, with its point count", () => {
    const g = flat(40, 40, 255);
    for (let y = 5; y < 35; y++) for (let x = 5; x < 35; x++) if (x < 15 || x > 24 || y < 15 || y > 24) g.data[y * 40 + x] = 0;
    const o = trace(g, 50);
    const p = polylines(writeDxf(o, { width: 50, unit: "mm" }));
    expect(p).toHaveLength(2);
    p.forEach((l, i) => { expect(l.closed).toBe(true); expect(l.count).toBe(o[i].length); expect(l.pts).toHaveLength(o[i].length); });
  });

  it("is AutoCAD 2000 with unique handles and an end marker", () => {
    const dxf = writeDxf([L_SHAPE, L_SHAPE], { width: 40, unit: "mm" });
    expect(header(dxf, "$ACADVER")).toBe("AC1015");
    const p = pairs(dxf);
    expect(p[p.length - 1]).toEqual([0, "EOF"]);
    const handles = p.filter(([c, v], i) => (c === 5 && p[i - 1]?.[1] !== "$HANDSEED") || (c === 105 && v)).map(([, v]) => v);
    expect(new Set(handles).size).toBe(handles.length);
    const seed = parseInt(header(dxf, "$HANDSEED"), 16);
    expect(Math.max(...handles.map((h) => parseInt(h, 16)))).toBeLessThan(seed);
  });

  it("refuses to write a file with nothing in it", () => {
    expect(() => writeDxf([], { width: 100, unit: "mm" })).toThrow(/no outlines/i);
  });
});
