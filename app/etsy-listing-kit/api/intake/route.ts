import { NextRequest, NextResponse } from 'next/server';
import { createAdminSupabaseClient } from '../../../../lib/etsy-listing-kit/supabase-admin';
import { readIntake, intakeModel, checkAllOn, PROMPT_VERSION } from '../../../../lib/etsy-listing-kit/intake';
import { checkPhotos, downscale, type UploadedPhoto } from '../../../../lib/etsy-listing-kit/intake-photos';
import {
  createIntake,
  ipHash,
  recentCalls,
  spentToday,
  storePhotos,
  updateIntake,
  DAILY_CAP_USD,
  THROTTLE_PER_HOUR,
} from '../../../../lib/etsy-listing-kit/intake-store';
import { FAILURE_MESSAGES, type FailureCode, type IntakeResponse } from '../../../../lib/etsy-listing-kit/intake-shared';

// sharp needs the Node.js runtime; the model gets 45s, plus upload and storage.
export const runtime = 'nodejs';
export const maxDuration = 60;

/** Vercel sets `x-real-ip` at its edge, so it isn't the caller's to choose there. */
function clientIp(request: NextRequest): string {
  return request.headers.get('x-real-ip')?.trim() || request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
}

function fail(intakeId: string | null, code: FailureCode, status = 200, message = FAILURE_MESSAGES[code], detail = '') {
  const line = `[elk copilot] ${code}${intakeId ? ` ${intakeId}` : ''}${detail ? `: ${detail}` : ''}`;
  if (code === 'throttled' || code === 'upload_invalid') console.warn(line);
  else console.error(line);
  return NextResponse.json({ intakeId, failure: { code, message } } satisfies IntakeResponse, { status });
}

/**
 * POST /etsy-listing-kit/api/intake
 * Photos in (multipart, field `photos`), a checked reading or a coded failure
 * out. Every attempt that gets past the upload check leaves an intake row.
 */
export async function POST(request: NextRequest) {
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return fail(null, 'upload_invalid', 400, 'Expected photos.');
  }
  const files = form.getAll('photos').filter((f): f is File => f instanceof File);
  const uploads: UploadedPhoto[] = [];
  for (const f of files) uploads.push({ type: f.type, size: f.size, bytes: Buffer.from(await f.arrayBuffer()) });
  const refused = checkPhotos(uploads);
  if (refused) return fail(null, 'upload_invalid', 400, refused);

  let photos: Buffer[];
  try {
    photos = await Promise.all(uploads.map((u) => downscale(u.bytes)));
  } catch (err) {
    return fail(null, 'upload_invalid', 400, 'One of those files isn’t a photo I can open.', String(err));
  }

  const db = createAdminSupabaseClient();
  const hash = ipHash(clientIp(request));
  const base = { source: 'web' as const, ip_hash: hash, prompt_version: PROMPT_VERSION, photo_count: photos.length };

  // Limits first: a throttled visitor or a spent day makes no model call (design decision 7).
  let intakeId: string | null = null;
  try {
    if (db) {
      if ((await recentCalls(db, hash)) >= THROTTLE_PER_HOUR) {
        intakeId = await createIntake(db, { ...base, status: 'failed', failure_code: 'throttled' });
        return fail(intakeId, 'throttled', 429);
      }
      if ((await spentToday(db)) >= DAILY_CAP_USD) {
        intakeId = await createIntake(db, { ...base, status: 'failed', failure_code: 'spend_cap' });
        return fail(intakeId, 'spend_cap', 503);
      }
      // The row exists before the call, so a call that never comes back is still counted.
      intakeId = await createIntake(db, { ...base, status: 'failed', failure_code: 'timeout', model: intakeModel() });
      const paths = await storePhotos(db, intakeId, photos);
      await updateIntake(db, intakeId, { photo_paths: paths });
    }
  } catch (err) {
    // Records are the measurement, but a seller shouldn't lose the reading over them.
    console.error('[elk copilot] could not record the intake', err);
  }

  const outcome = await readIntake({ photos });
  const record = async (patch: Parameters<typeof updateIntake>[2]) => {
    if (!db || !intakeId) return;
    try {
      await updateIntake(db, intakeId, patch);
    } catch (err) {
      console.error(`[elk copilot] could not update intake ${intakeId}`, err);
    }
  };

  if (outcome.ok) {
    await record({
      status: 'ok',
      failure_code: null,
      model: outcome.model,
      summary_sentence: outcome.reading.summary,
      unclear: outcome.reading.unclear,
      photo_issues: outcome.reading.photoIssues,
      reading: outcome.reply,
    });
    return NextResponse.json({ intakeId, reading: outcome.reading, checkAll: checkAllOn() } satisfies IntakeResponse);
  }

  await record({
    status: outcome.code === 'unusable_photo' ? 'needs_new_photo' : 'failed',
    failure_code: outcome.code,
    model: outcome.model ?? null,
    summary_sentence: outcome.reply?.summary_sentence ?? null,
    unclear: outcome.reply?.unclear ?? [],
    photo_issues: outcome.reply?.photo_issues ?? [],
    reading: outcome.reply ?? null,
  });
  const status = outcome.code === 'not_configured' ? 503 : 200;
  return fail(intakeId, outcome.code, status, outcome.reason ?? FAILURE_MESSAGES[outcome.code], outcome.detail);
}
