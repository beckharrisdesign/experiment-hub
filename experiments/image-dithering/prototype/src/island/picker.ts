/** The image picker both pages share (components/ImagePicker.astro): choose, drop or paste a file. */
export function wirePicker(onFile: (file: File) => void): void {
  const input = document.querySelector<HTMLInputElement>("#file")!;
  const dz = document.querySelector<HTMLElement>("#dropzone")!;
  input.addEventListener("change", () => { const f = input.files?.[0]; if (f) onFile(f); });
  dz.addEventListener("dragover", (e) => { e.preventDefault(); dz.classList.add("dragging"); });
  dz.addEventListener("dragleave", () => dz.classList.remove("dragging"));
  dz.addEventListener("drop", (e) => { e.preventDefault(); dz.classList.remove("dragging"); const f = e.dataTransfer?.files?.[0]; if (f) onFile(f); });
  document.addEventListener("paste", (e) => { const f = [...(e.clipboardData?.files ?? [])].find((x) => x.type.startsWith("image/")); if (f) onFile(f); });
}

/** A decoded image's pixels, shrunk to `maxSide` on the long side. */
export function pixelsOf(bmp: ImageBitmap, maxSide: number): { rgba: Uint8ClampedArray; w: number; h: number } {
  const f = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
  const w = Math.max(1, Math.round(bmp.width * f)), h = Math.max(1, Math.round(bmp.height * f));
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  const ctx = c.getContext("2d")!; ctx.drawImage(bmp, 0, 0, w, h);
  return { rgba: ctx.getImageData(0, 0, w, h).data, w, h };
}

/** The image, fitted on white in the step 1 thumbnail. */
export function drawThumb(bmp: ImageBitmap): void {
  const thumb = document.querySelector<HTMLCanvasElement>("#source-thumb")!;
  const ctx = thumb.getContext("2d")!;
  const f = Math.min(thumb.width / bmp.width, thumb.height / bmp.height), w = bmp.width * f, h = bmp.height * f;
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, thumb.width, thumb.height);
  ctx.drawImage(bmp, (thumb.width - w) / 2, (thumb.height - h) / 2, w, h);
}
