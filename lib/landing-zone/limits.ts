/**
 * Upload limits (landing-zone-screenshot-upload design D2, D6; first change's
 * D5). The browser checks them before sending and the extraction route checks
 * them again, with the same messages.
 *
 * One read holds one PDF, up to 5 images, or pasted text, never a mix.
 */
/**
 * 4 MB: Vercel refuses any function request body over 4.5 MB with its own
 * plain 413, and a PDF can't be shrunk in the browser without losing the text
 * the model reads (Katy, 2026-12-04: lower the limit to start). Images are
 * shrunk to fit instead of refused (lib/landing-zone/shrink.ts).
 */
export const MAX_MB = 4;
export const MAX_BYTES = MAX_MB * 1024 * 1024;
export const MAX_PAGES = 10;
export const MAX_IMAGES = 5;
export const MAX_TEXT_CHARS = 20_000;

/** What a read held, for analytics (D8). */
export type UploadKind = "pdf" | "image" | "paste_image" | "paste_text";

export type LimitName = "type" | "size" | "pages" | "count" | "mix" | "length";

export interface Refusal {
  limit: LimitName;
  message: string;
}

/** The `accept` list for the upload area. HEIC is listed so it reaches the refusal that explains it. */
export const ACCEPT = "application/pdf,.pdf,image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp,image/heic,image/heif,.heic,.heif";

const IMAGE_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);

export type FileClass = "pdf" | "image" | "heic" | "other";

export function isPdfName(name: string): boolean {
  return /\.pdf$/i.test(name);
}

/** What a picked, dropped or pasted file is, from its type, or its name when the browser gives no type. */
export function classifyFile(file: { name: string; type: string }): FileClass {
  const type = file.type.toLowerCase();
  if (type === "image/heic" || type === "image/heif" || /\.hei[cf]$/i.test(file.name)) return "heic";
  if (type === "application/pdf" || (type === "" && isPdfName(file.name))) return "pdf";
  if (IMAGE_TYPES.has(type) || (type === "" && /\.(png|jpe?g|webp)$/i.test(file.name))) return "image";
  return "other";
}

export const TYPE_MESSAGE = "That file isn't a PDF, PNG, JPEG or WebP. Choose a screenshot, photo or PDF.";
export const HEIC_MESSAGE =
  "We can't read HEIC photos. On a Mac, open it in Preview and choose File › Export as JPEG. On an iPhone, pick the photo here from your library instead.";
export const COUNT_MESSAGE = `A read holds up to ${MAX_IMAGES} images. Remove one to add another, or find the dates in these first.`;
export const MIX_MESSAGE = "A PDF goes on its own. Find the dates in these images first, or remove them to use the PDF.";

function pdfTooBig(size: number): Refusal {
  const mb = (size / (1024 * 1024)).toFixed(1);
  return { limit: "size", message: `That PDF is ${mb} MB. The limit is ${MAX_MB} MB.` };
}

/** Type, and size for a PDF: what's known before the file is opened. Images have no size limit here; they're shrunk. */
export function checkFileBeforeUpload(file: { name: string; type: string; size: number }): Refusal | null {
  const kind = classifyFile(file);
  if (kind === "heic") return { limit: "type", message: HEIC_MESSAGE };
  if (kind === "other") return { limit: "type", message: TYPE_MESSAGE };
  if (kind === "pdf" && file.size > MAX_BYTES) return pdfTooBig(file.size);
  return null;
}

/** Page count, once the PDF has been opened. */
export function checkPageCount(pages: number): Refusal | null {
  if (pages > MAX_PAGES) {
    return { limit: "pages", message: `That PDF has ${pages} pages. The limit is ${MAX_PAGES}.` };
  }
  return null;
}

/** Pasted text: something to read, and not more than one long email. */
export function checkText(text: string): Refusal | null {
  if (!text.trim()) return { limit: "length", message: "There's no text to read in that paste." };
  if (text.length > MAX_TEXT_CHARS) {
    return {
      limit: "length",
      message: `That paste is ${text.length.toLocaleString("en-US")} characters. Paste up to ${MAX_TEXT_CHARS.toLocaleString("en-US")}, about one long email, or screenshot it instead.`,
    };
  }
  return null;
}

/** What a file's first bytes say it is. */
export function sniff(bytes: Uint8Array): "pdf" | "png" | "jpeg" | "webp" | null {
  const ascii = (from: number, to: number) => String.fromCharCode(...bytes.slice(from, to));
  if (bytes.length >= 5 && ascii(0, 5) === "%PDF-") return "pdf";
  if (bytes.length >= 8 && bytes[0] === 0x89 && ascii(1, 4) === "PNG" && bytes[4] === 0x0d && bytes[5] === 0x0a) return "png";
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "jpeg";
  if (bytes.length >= 12 && ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "webp";
  return null;
}

/** The first bytes of every PDF. */
export function looksLikePdf(bytes: Uint8Array): boolean {
  return sniff(bytes) === "pdf";
}

export const IMAGE_MIME = { png: "image/png", jpeg: "image/jpeg", webp: "image/webp" } as const;
