import { NextRequest, NextResponse } from "next/server";
import { PDFDocument } from "pdf-lib";
import {
  checkPageCount,
  checkText,
  COUNT_MESSAGE,
  IMAGE_MIME,
  MAX_BYTES,
  MAX_IMAGES,
  MAX_MB,
  sniff,
} from "@/lib/landing-zone/limits";
import { extractEvents, ExtractUnavailable, type ExtractInput } from "@/lib/landing-zone/extract";
import { createRateLimiter } from "@/lib/landing-zone/rate-limit";

/**
 * POST /pdf-to-calendar/api/extract — a PDF, up to 5 images, or pasted text
 * in; its events out (first change's design D2, D3, D5;
 * landing-zone-screenshot-upload D1, D2, D7).
 *
 * The body is `multipart/form-data` with one `pdf` file, up to 5 `image`
 * files, or one `text` field, never a mix. The page names the files itself, so
 * the visitor's filenames are never sent. Nothing is stored: the content is
 * read into memory, sent to OpenAI with `store: false`, and dropped with the
 * events once the response is sent. Logs carry counts only.
 */
export const runtime = "nodejs";
export const maxDuration = 60;

/** Room for multipart boundaries, part headers and a 20,000-character paste. */
const ENVELOPE_ALLOWANCE = 256 * 1024;
const HOUR_MS = 60 * 60 * 1000;
const PER_HOUR = 5;
// Module scope: per warm instance, so a soft limit. The OpenAI budget is the hard one.
const limiter = createRateLimiter(PER_HOUR, HOUR_MS);

function refuse(status: number, limit: string, message: string) {
  return NextResponse.json({ limit, message }, { status });
}

const TOO_BIG = `That's over ${MAX_MB} MB. The limit is ${MAX_MB} MB.`;

type Checked = { input: ExtractInput; pages?: number } | { refusal: NextResponse };

async function checkForm(form: FormData): Promise<Checked> {
  const pdf = form.get("pdf");
  const images = form.getAll("image");
  const text = form.get("text");
  const kinds = [pdf !== null, images.length > 0, text !== null].filter(Boolean).length;
  if (kinds !== 1) {
    return { refusal: refuse(422, "mix", "Send one PDF, up to 5 images, or pasted text.") };
  }

  if (pdf !== null) {
    if (typeof pdf === "string") return { refusal: refuse(415, "type", "That file isn't a PDF. Choose a PDF file.") };
    const bytes = new Uint8Array(await pdf.arrayBuffer());
    if (bytes.byteLength > MAX_BYTES) return { refusal: refuse(413, "size", `That PDF is over ${MAX_MB} MB. The limit is ${MAX_MB} MB.`) };
    if (sniff(bytes) !== "pdf") return { refusal: refuse(415, "type", "That file isn't a PDF. Choose a PDF file.") };
    let pages: number;
    try {
      pages = (await PDFDocument.load(bytes, { ignoreEncryption: true, updateMetadata: false })).getPageCount();
    } catch {
      return { refusal: refuse(415, "type", "That PDF couldn't be opened. Try another file.") };
    }
    const tooLong = checkPageCount(pages);
    if (tooLong) return { refusal: refuse(422, tooLong.limit, tooLong.message) };
    return { input: { kind: "pdf", bytes }, pages };
  }

  if (images.length > 0) {
    if (images.length > MAX_IMAGES) return { refusal: refuse(422, "count", COUNT_MESSAGE) };
    const parts: Array<{ bytes: Uint8Array; mime: (typeof IMAGE_MIME)[keyof typeof IMAGE_MIME] }> = [];
    let total = 0;
    for (const image of images) {
      if (typeof image === "string") return { refusal: refuse(415, "type", "That isn't an image we can read.") };
      const bytes = new Uint8Array(await image.arrayBuffer());
      total += bytes.byteLength;
      if (total > MAX_BYTES) return { refusal: refuse(413, "size", TOO_BIG) };
      const kind = sniff(bytes);
      if (kind !== "png" && kind !== "jpeg" && kind !== "webp") {
        return { refusal: refuse(415, "type", "That isn't a PNG, JPEG or WebP image. Choose a screenshot or photo.") };
      }
      parts.push({ bytes, mime: IMAGE_MIME[kind] });
    }
    return { input: { kind: "images", images: parts } };
  }

  if (typeof text !== "string") return { refusal: refuse(415, "type", "Send the pasted text as text.") };
  const bad = checkText(text);
  if (bad) return { refusal: refuse(422, bad.limit, bad.message) };
  return { input: { kind: "text", text } };
}

function describe(input: ExtractInput, pages?: number): string {
  if (input.kind === "pdf") return `kind=pdf pages=${pages}`;
  if (input.kind === "images") return `kind=images images=${input.images.length}`;
  return `kind=text chars=${input.text.length}`;
}

export async function POST(request: NextRequest) {
  const started = Date.now();
  // x-real-ip is set by Vercel's edge; x-forwarded-for can carry a client-supplied value.
  const ip =
    request.headers.get("x-real-ip")?.trim() ||
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "unknown";

  // A cheap early refusal for bodies far over the limit. The envelope carries
  // multipart boundaries and headers on top of the files, so allow for them;
  // checkForm enforces the real 4 MB on the files themselves.
  const declared = Number(request.headers.get("content-length") ?? "0");
  if (declared > MAX_BYTES + ENVELOPE_ALLOWANCE) return refuse(413, "size", TOO_BIG);

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "The upload couldn't be read." }, { status: 400 });
  }

  const checked = await checkForm(form);
  if ("refusal" in checked) return checked.refusal;
  const { input, pages } = checked;

  // After the free checks, before the paid one: a refused upload costs nothing.
  // One read counts once, however many images it holds (D7).
  const rate = limiter.check(ip);
  if (!rate.ok) {
    return NextResponse.json(
      { limit: "rate", retryAt: rate.retryAt, message: `You've done ${PER_HOUR} reads in the last hour.` },
      { status: 429 },
    );
  }

  try {
    const { events, usage } = await extractEvents(input);
    console.log(
      `pdf-to-calendar extract: ${describe(input, pages)} events=${events.length} ms=${Date.now() - started}` +
        (usage ? ` tokens_in=${usage.inputTokens} tokens_out=${usage.outputTokens}` : ""),
    );
    return NextResponse.json({ events });
  } catch (error) {
    const unavailable = error instanceof ExtractUnavailable;
    // The error's own message only: never the content or anything the model said.
    console.error(`pdf-to-calendar extract failed: ${describe(input, pages)} ${error instanceof Error ? error.message : "unknown"}`);
    return NextResponse.json(
      { error: "We couldn't read that just now. Try again in a minute." },
      { status: unavailable ? 503 : 502 },
    );
  }
}
