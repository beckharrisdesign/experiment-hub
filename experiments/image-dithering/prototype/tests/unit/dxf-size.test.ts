import { describe, expect, it } from "vitest";
import { clampDxfWidth, dxfName, finishedSize, sizeCheck, widthIn } from "../../src/lib/dxf-size";

describe("DXF width", () => {
  it("switching units keeps the real size: 25.4 mm reads 1 in", () => {
    expect(widthIn(25.4, "in")).toBe(1);
    expect(widthIn(clampDxfWidth(4, "in")!, "in")).toBe(4);
    expect(widthIn(100, "in")).toBeCloseTo(3.937008, 6); // exact, not the 3.94 shown
    expect(widthIn(100, "mm")).toBe(100);
  });

  it("allows 1 to 5,000 mm in either unit, so 100 in reaches the size check", () => {
    expect(clampDxfWidth(100, "in")).toBeCloseTo(2540, 9);
    expect(clampDxfWidth(0.2, "mm")).toBe(1);
    expect(clampDxfWidth(9999, "mm")).toBe(5000);
    expect(clampDxfWidth(9999, "in")).toBe(5000);
    expect(clampDxfWidth(NaN, "mm")).toBeNull();
  });

  it("shows both units, the chosen one first", () => {
    expect(finishedSize(100, 50, "mm")).toBe("100 × 50 mm (3.94 × 1.97 in)");
    expect(finishedSize(2540, 1270, "in")).toBe("100 × 50 in (2,540 × 1,270 mm)");
  });

  it("never shows a thin shape as 0", () => {
    expect(finishedSize(100, 0.05, "mm")).toBe("100 × 0.05 mm (3.94 × 0.002 in)");
  });
});

describe("size check", () => {
  it("is quiet from 10 to 610 mm on the longest side, limits included", () => {
    for (const mm of [10, 100, 610]) expect(sizeCheck(mm, 5, "mm")).toBeNull();
    expect(sizeCheck(4, 10, "mm")).toBeNull(); // the height is the longest side
  });

  it("too big in inches: offers the same number in mm", () => {
    expect(sizeCheck(2540, 1270, "in")).toEqual({
      title: "Did you mean 100 mm?",
      body: "100 inches is 2,540 mm, bigger than most hobby lasers.",
      fix: { unit: "mm", widthMm: 100, label: "Use 100 mm" },
    });
  });

  it("too small in mm: offers the same number in inches", () => {
    const c = sizeCheck(4, 2, "mm")!;
    expect(c.title).toBe("Did you mean 4 in?");
    expect(c.body).toBe("4 mm is 0.16 inches, smaller than most laser projects.");
    expect(c.fix).toMatchObject({ unit: "in", label: "Use 4 in" });
    expect(c.fix!.widthMm).toBeCloseTo(101.6, 9);
  });

  it("still asks, with no one-click fix, when the other unit is no better", () => {
    const c = sizeCheck(700, 350, "mm")!;
    expect(c.fix).toBeNull();
    expect(c.title).toBe("Is 700 mm right?");
    expect(c.body).toBe("700 mm is 27.56 inches, bigger than most hobby lasers. Check that you meant millimetres, not inches.");
  });

  it("names the height when that's the side out of range", () => {
    expect(sizeCheck(254, 2540, "in")!.body).toBe("A height of 100 inches is 2,540 mm, bigger than most hobby lasers.");
  });
});

describe("file name", () => {
  it("is the image's name with .dxf", () => {
    expect(dxfName("my logo.final.PNG")).toBe("my logo.final.dxf");
    expect(dxfName("logo")).toBe("logo.dxf");
    expect(dxfName(".png")).toBe("converted image.dxf");
    expect(dxfName("image.png")).toBe("converted image.dxf"); // what browsers call a pasted image
  });
});
