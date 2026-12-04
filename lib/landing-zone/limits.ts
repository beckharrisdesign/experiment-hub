/**
 * The three upload limits (design D5). The browser checks them before sending
 * and the extraction route checks them again, with the same messages.
 */
/**
 * 4 MB: Vercel refuses any function request body over 4.5 MB with its own
 * plain 413, and a PDF can't be shrunk in the browser without losing the text
 * the model reads (Katy, 2026-12-04: lower the limit to start).
 */
export const MAX_MB = 4;
export const MAX_BYTES = MAX_MB * 1024 * 1024;
export const MAX_PAGES = 10;

export type LimitName = "type" | "size" | "pages";

export interface Refusal {
  limit: LimitName;
  message: string;
}

export function isPdfName(name: string): boolean {
  return /\.pdf$/i.test(name);
}

/** Type and size: what's known before the file is opened. */
export function checkFileBeforeUpload(file: { name: string; type: string; size: number }): Refusal | null {
  const typeOk = file.type === "application/pdf" || (file.type === "" && isPdfName(file.name));
  if (!typeOk) {
    return { limit: "type", message: "That file isn't a PDF. Choose a PDF file." };
  }
  if (file.size > MAX_BYTES) {
    const mb = (file.size / (1024 * 1024)).toFixed(1);
    return { limit: "size", message: `That PDF is ${mb} MB. The limit is ${MAX_MB} MB.` };
  }
  return null;
}

/** Page count, once the PDF has been opened. */
export function checkPageCount(pages: number): Refusal | null {
  if (pages > MAX_PAGES) {
    return { limit: "pages", message: `That PDF has ${pages} pages. The limit is ${MAX_PAGES}.` };
  }
  return null;
}

/** The first bytes of every PDF. */
export function looksLikePdf(bytes: Uint8Array): boolean {
  return bytes.length >= 5 && String.fromCharCode(...bytes.slice(0, 5)) === "%PDF-";
}
