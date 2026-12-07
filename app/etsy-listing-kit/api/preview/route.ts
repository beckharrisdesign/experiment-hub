import { NextRequest, NextResponse } from 'next/server';
import { generatePack } from '../../../../lib/etsy-listing-kit/generator';
import { UPLOAD, requireProductType, requireVibe } from '../../../../lib/etsy-listing-kit/config';

// sharp requires the Node.js runtime (not edge).
export const runtime = 'nodejs';
export const maxDuration = 60;

/**
 * POST /etsy-listing-kit/api/preview
 * Accepts one design file and its product `type` (multipart; wall art also
 * needs a `vibe`), returns 6 WATERMARKED preview images for that type as data
 * URLs. Clean (un-watermarked) images are never returned here — they
 * are gated behind payment + webhook fulfillment (later task).
 */
/** What a failure log line says about the request: never the file's name or bytes. */
interface Attempt { type?: string | null; vibe?: string | null; file_type?: string; file_size_mb?: number }

/**
 * Refuse the request and say so in the runtime log. A failed preview used to
 * leave no trace on the server, so one burst-3 visitor's failure (2026-12-05)
 * could not be explained.
 */
function refuse(status: number, error: string, attempt: Attempt, cause?: unknown) {
  const line = `[elk preview] ${status} ${error}`;
  if (status >= 422) console.error(line, attempt, cause ?? '');
  else console.warn(line, attempt);
  return NextResponse.json({ error }, { status });
}

const sizeMb = (bytes: number) => Math.round((bytes / (1024 * 1024)) * 10) / 10;

export async function POST(request: NextRequest) {
  let form: FormData;
  try {
    form = await request.formData();
  } catch (err) {
    return refuse(400, 'Expected a file upload.', {}, err);
  }
  const attempt: Attempt = { type: String(form.get('type') ?? '') || null, vibe: String(form.get('vibe') ?? '') || null };
  const product = requireProductType(form.get('type'));
  if ('error' in product) return refuse(400, product.error, attempt);
  const style = requireVibe(product.type, form.get('vibe'));
  if ('error' in style) return refuse(400, style.error, attempt);
  const file = form.get('design');
  if (!(file instanceof File)) return refuse(400, 'No design file provided.', attempt);
  attempt.file_type = file.type || 'unknown';
  attempt.file_size_mb = sizeMb(file.size);
  // Server-side re-validation (never trust the client).
  if (!(UPLOAD.acceptedMime as readonly string[]).includes(file.type)) {
    return refuse(415, 'Unsupported file type — use PNG, JPG, or SVG.', attempt);
  }
  if (file.size > UPLOAD.maxBytes) return refuse(413, 'File too large.', attempt);

  try {
    const input = Buffer.from(await file.arrayBuffer());
    const pack = await generatePack(input, product.type, { vibe: style.vibe });
    const previews = pack.map((p) => ({
      id: p.id,
      label: p.label,
      dataUrl: `data:image/jpeg;base64,${p.watermarked.toString('base64')}`,
    }));
    return NextResponse.json({ previews });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Could not process that image.';
    return refuse(422, `We couldn’t read that design — try a different file. (${message})`, attempt, err);
  }
}
