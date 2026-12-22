import type { Unit } from "../engine/dxf";

/**
 * The converter's sizes (dither-expand-dxf design, decisions 3–6). The width is kept in mm,
 * unrounded, whichever unit is showing, so switching units can't change the real size.
 */
const MM: Record<Unit, number> = { mm: 1, in: 25.4 };
const OTHER: Record<Unit, Unit> = { mm: "in", in: "mm" };
const WORD: Record<Unit, string> = { mm: "mm", in: "inches" };

/** Width limits. Past the PNG export's 2,000 mm on purpose, so 100 in reaches the size check. */
export const MIN_WIDTH_MM = 1;
export const MAX_WIDTH_MM = 5000;
/** Longest side that passes without a question: about a hobby laser's bed. Starting points. */
export const CHECK_MIN_MM = 10;
export const CHECK_MAX_MM = 610;

/** The width as a number in `unit`, to a millionth. */
export const widthIn = (mm: number, unit: Unit): number => Number((mm / MM[unit]).toFixed(6));

/** A typed width → mm within the limits, or null if it isn't a number. */
export function clampDxfWidth(typed: number, unit: Unit): number | null {
  if (!Number.isFinite(typed)) return null;
  return Math.min(MAX_WIDTH_MM, Math.max(MIN_WIDTH_MM, typed * MM[unit]));
}

/** Two decimals, or two significant figures when that would lose a very small number. */
export function show(n: number, grouping = true): string {
  return n.toLocaleString("en", { useGrouping: grouping, ...(n > 0 && n < 0.05 ? { maximumSignificantDigits: 2 } : { maximumFractionDigits: 2 }) });
}

export function finishedSize(widthMm: number, heightMm: number, unit: Unit): string {
  const pair = (u: Unit) => `${show(widthMm / MM[u])} × ${show(heightMm / MM[u])} ${u}`;
  return `${pair(unit)} (${pair(OTHER[unit])})`;
}

export type SizeCheck = { title: string; body: string; fix: { unit: Unit; widthMm: number; label: string } | null };

/** Asks whether the other unit was meant when the longest side is an unlikely size. Null when it's fine. */
export function sizeCheck(widthMm: number, heightMm: number, unit: Unit): SizeCheck | null {
  const longest = Math.max(widthMm, heightMm);
  if (longest >= CHECK_MIN_MM && longest <= CHECK_MAX_MM) return null;

  const other = OTHER[unit];
  const swap = MM[other] / MM[unit]; // same number, other unit
  const width = show(widthMm / MM[unit]);
  const fits = longest * swap >= CHECK_MIN_MM && longest * swap <= CHECK_MAX_MM;
  const side = `${heightMm > widthMm ? "A height of " : ""}${show(longest / MM[unit])} ${WORD[unit]}`;
  const size = `${side} is ${show(longest / MM[other])} ${WORD[other]}, ${longest > CHECK_MAX_MM ? "bigger than most hobby lasers" : "smaller than most laser projects"}.`;
  return fits
    ? { title: `Did you mean ${width} ${other}?`, body: size, fix: { unit: other, widthMm: widthMm * swap, label: `Use ${width} ${other}` } }
    : { title: `Is ${width} ${unit} right?`, body: `${size} Check that you meant ${unit === "mm" ? "millimetres, not inches" : "inches, not millimetres"}.`, fix: null };
}

/** `<image name>.dxf`, or "converted image.dxf" with no name of its own: browsers call a pasted image "image.png". The name stays on the device. */
export function dxfName(image: string): string {
  const name = image.replace(/\.[^.]*$/, "");
  return `${name === "" || name === "image" ? "converted image" : name}.dxf`;
}
