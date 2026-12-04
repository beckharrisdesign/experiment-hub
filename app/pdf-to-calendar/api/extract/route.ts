import { NextRequest, NextResponse } from "next/server";
import { PDFDocument } from "pdf-lib";
import { checkPageCount, looksLikePdf, MAX_BYTES, MAX_MB } from "@/lib/landing-zone/limits";
import { extractEvents, ExtractUnavailable } from "@/lib/landing-zone/extract";
import { createRateLimiter } from "@/lib/landing-zone/rate-limit";

/**
 * POST /pdf-to-calendar/api/extract — the PDF's bytes in, its events out
 * (openspec/changes/archive/2026-12-04-landing-zone-pdf-to-calendar, design D2, D3, D5).
 *
 * The body is the raw PDF (Content-Type: application/pdf), so the visitor's
 * filename is never sent. Nothing is stored: the bytes are read into memory,
 * sent to OpenAI with `store: false`, and dropped with the events once the
 * response is sent. Logs carry counts only.
 */
export const runtime = "nodejs";
export const maxDuration = 60;

const HOUR_MS = 60 * 60 * 1000;
// Module scope: per warm instance, so a soft limit. The OpenAI budget is the hard one.
const limiter = createRateLimiter(5, HOUR_MS);

function refuse(status: number, limit: string, message: string) {
  return NextResponse.json({ limit, message }, { status });
}

export async function POST(request: NextRequest) {
  const started = Date.now();
  // x-real-ip is set by Vercel's edge; x-forwarded-for can carry a client-supplied value.
  const ip =
    request.headers.get("x-real-ip")?.trim() ||
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "unknown";

  const declared = Number(request.headers.get("content-length") ?? "0");
  if (declared > MAX_BYTES) return refuse(413, "size", `That PDF is over ${MAX_MB} MB. The limit is ${MAX_MB} MB.`);

  let bytes: Uint8Array;
  try {
    bytes = new Uint8Array(await request.arrayBuffer());
  } catch {
    return NextResponse.json({ error: "The file couldn't be read." }, { status: 400 });
  }
  if (bytes.byteLength > MAX_BYTES) return refuse(413, "size", `That PDF is over ${MAX_MB} MB. The limit is ${MAX_MB} MB.`);
  if (!looksLikePdf(bytes)) return refuse(415, "type", "That file isn't a PDF. Choose a PDF file.");

  let pages: number;
  try {
    pages = (await PDFDocument.load(bytes, { ignoreEncryption: true, updateMetadata: false })).getPageCount();
  } catch {
    return refuse(415, "type", "That PDF couldn't be opened. Try another file.");
  }
  const tooLong = checkPageCount(pages);
  if (tooLong) return refuse(422, tooLong.limit, tooLong.message);

  // After the free checks, before the paid one: a refused file costs nothing.
  const rate = limiter.check(ip);
  if (!rate.ok) {
    return NextResponse.json(
      { limit: "rate", retryAt: rate.retryAt, message: "You've read 5 PDFs in the last hour." },
      { status: 429 },
    );
  }

  try {
    const { events, usage } = await extractEvents(bytes);
    console.log(
      `pdf-to-calendar extract: pages=${pages} events=${events.length} ms=${Date.now() - started}` +
        (usage ? ` tokens_in=${usage.inputTokens} tokens_out=${usage.outputTokens}` : ""),
    );
    return NextResponse.json({ events });
  } catch (error) {
    const unavailable = error instanceof ExtractUnavailable;
    // The error's own message only: never the bytes or anything the model said.
    console.error(`pdf-to-calendar extract failed: pages=${pages} ${error instanceof Error ? error.message : "unknown"}`);
    return NextResponse.json(
      { error: "We couldn't read that PDF just now. Try again in a minute." },
      { status: unavailable ? 503 : 502 },
    );
  }
}
