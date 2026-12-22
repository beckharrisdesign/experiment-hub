// The JPG to DXF converter (dither-expand-dxf). The preview and the file use the same outlines.
import { writeDxf, type Unit } from "../engine/dxf";
import { boundsOf, type Outline } from "../engine/trace";
import { startAnalytics, trackDxfDownload } from "../lib/analytics";
import { clampDxfWidth, dxfName, finishedSize, show, sizeCheck, widthIn } from "../lib/dxf-size";
import { createLatest } from "../lib/latest";
import { Engine } from "./engine-client";
import { drawThumb, pixelsOf, wirePicker } from "./picker";

const $ = <T extends Element = HTMLElement>(sel: string) => document.querySelector(sel) as T;
const MAX_SOURCE = 4000; // px on the long side, as on the main page; tracing shrinks further

const engine = new Engine();
const loads = createLatest(); // latest image wins

const state = {
  name: "",
  unit: "mm" as Unit,
  widthMm: 100, // unrounded, whichever unit is showing
  outlines: [] as Outline[],
  aspect: null as number | null, // height ÷ width of the outlines; kept while the cut-off finds nothing
  ready: false, // the outlines belong to the image and cut-off on screen
};

const cutoff = $<HTMLInputElement>("#cutoff");
const widthInput = $<HTMLInputElement>("#width");
const download = $<HTMLButtonElement>("#download");

// ── Tracing ──────────────────────────────────────────────────────────────────

let running = false, again = false;

/** Trace the current image at the current cut-off. While one trace runs, later calls collapse into one more. */
async function retrace(): Promise<void> {
  state.ready = false;
  download.disabled = true;
  if (running) { again = true; return; }
  running = true;
  try {
    do {
      again = false;
      const outlines = await engine.trace(Number(cutoff.value));
      if (!again) showOutlines(outlines);
    } while (again);
  } catch (err) {
    $("#outline-count").textContent = `Couldn't trace this image (${err instanceof Error ? err.message : "unknown error"}). Try another one.`;
  } finally {
    running = false;
  }
}

function showOutlines(outlines: Outline[]) {
  const b = boundsOf(outlines);
  state.outlines = outlines;
  state.ready = b !== null;
  $("#no-shapes").hidden = b !== null;
  const svg = $<SVGSVGElement>("#outlines");
  svg.toggleAttribute("hidden", b === null);
  if (b) {
    state.aspect = (b.maxY - b.minY) / (b.maxX - b.minX);
    svg.setAttribute("viewBox", `${b.minX} ${b.minY} ${b.maxX - b.minX} ${b.maxY - b.minY}`);
    $("#outlines path").setAttribute("d", outlines.map((o) => `M${o.map(([x, y]) => `${+x.toFixed(2)} ${+y.toFixed(2)}`).join("L")}Z`).join(""));
  }
  const n = outlines.length;
  $("#outline-count").textContent = n === 0 ? "0 outlines" : `${n.toLocaleString("en")} outline${n === 1 ? "" : "s"}. The file will hold exactly these lines.`;
  showSize();
}

// ── Size ─────────────────────────────────────────────────────────────────────

function showSize() {
  const { unit, widthMm, aspect, ready } = state;
  const heightMm = aspect === null ? null : widthMm * aspect;
  for (const b of document.querySelectorAll<HTMLElement>("[data-unit]")) b.setAttribute("aria-pressed", String(b.dataset.unit === unit));
  widthInput.value = show(widthIn(widthMm, unit), false);
  $<HTMLInputElement>("#height").value = heightMm === null ? "" : show(widthIn(heightMm, unit), false);
  $("#unit").textContent = unit;
  $("#finished-size").textContent = heightMm === null ? "" : `Finished size: ${finishedSize(widthMm, heightMm, unit)}`;

  const check = ready && heightMm !== null ? sizeCheck(widthMm, heightMm, unit) : null;
  $("#size-check").hidden = check === null;
  $("#size-check-title").textContent = check?.title ?? "";
  $("#size-check-body").textContent = check?.body ?? "";
  const fix = $<HTMLButtonElement>("#size-check-fix");
  fix.hidden = !check?.fix;
  fix.textContent = check?.fix?.label ?? "";
  fix.onclick = () => {
    state.unit = check!.fix!.unit;
    state.widthMm = check!.fix!.widthMm;
    showSize();
    widthInput.focus(); // the button is gone; land on the number it changed
  };

  download.disabled = !ready;
  const file = $("#file-unit");
  file.hidden = !ready;
  file.textContent = unit === "mm" ? "This file is in millimetres. If your laser software asks, choose mm." : "This file is in inches. If your laser software asks, choose inches.";
}

// ── Image ────────────────────────────────────────────────────────────────────

const imageError = (text: string) => { $("#image-error").textContent = text; };

async function load(file: Blob, name: string, label = name) {
  if (file.type !== "image/jpeg" && file.type !== "image/png") return imageError("Use a JPG or PNG.");
  const token = loads.next();
  let bmp: ImageBitmap;
  try {
    bmp = await createImageBitmap(file);
  } catch {
    if (loads.isCurrent(token)) imageError("That image didn't open. Try another JPG or PNG.");
    return;
  }
  try {
    if (!loads.isCurrent(token)) return;
    const { rgba, w, h } = pixelsOf(bmp, MAX_SOURCE);
    // The worker answers in order, so a trace asked for after this one sees the new image.
    const sent = engine.setSource(rgba, w, h);
    drawThumb(bmp);
    imageError("");
    $("#source-name").textContent = label;
    state.name = name;
    state.aspect = null;
    await Promise.all([sent, retrace()]);
  } catch (err) {
    imageError(`Couldn't read that image (${err instanceof Error ? err.message : "unknown error"}).`);
  } finally {
    bmp.close();
  }
}

// ── Download ─────────────────────────────────────────────────────────────────

function save() {
  if (!state.ready) return;
  const dxf = writeDxf(state.outlines, { width: widthIn(state.widthMm, state.unit), unit: state.unit });
  const url = URL.createObjectURL(new Blob([dxf], { type: "image/vnd.dxf" }));
  const a = document.createElement("a");
  a.href = url; a.download = dxfName(state.name);
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  trackDxfDownload(state.unit);
}

// ── Start ────────────────────────────────────────────────────────────────────

startAnalytics();
wirePicker((f) => load(f, f.name));
cutoff.addEventListener("input", () => { $("#cutoff-value").textContent = `${cutoff.value}%`; retrace(); });
for (const b of document.querySelectorAll<HTMLElement>("[data-unit]")) b.addEventListener("click", () => { state.unit = b.dataset.unit as Unit; showSize(); });
widthInput.addEventListener("change", () => { state.widthMm = clampDxfWidth(widthInput.valueAsNumber, state.unit) ?? state.widthMm; showSize(); });
download.addEventListener("click", save);

$("#cutoff-value").textContent = `${cutoff.value}%`; // browsers restore a slider on reload
const sample = $("#app").dataset.sample!;
fetch(sample)
  .then((r) => r.blob())
  .then((b) => { if (!state.name) return load(b, "sample-logo.png", "Sample logo"); })
  .catch(() => {}); // offline: the page still works with the person's own image
