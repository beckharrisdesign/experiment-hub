import { NextRequest, NextResponse } from 'next/server';
import { createAdminSupabaseClient } from '../../../../../../lib/etsy-listing-kit/supabase-admin';
import { isIntakeId, loadIntake, modelFields } from '../../../../../../lib/etsy-listing-kit/intake-store';
import { checkAllOn } from '../../../../../../lib/etsy-listing-kit/intake';
import type { SavedIntakeResponse } from '../../../../../../lib/etsy-listing-kit/intake-shared';

export const runtime = 'nodejs';

/**
 * GET /etsy-listing-kit/api/intake/id/<id>
 * A saved reading for `/etsy-listing-kit/copilot?intake=<id>` (spec: A saved
 * reading reopens). The id is the access (design decision 10).
 */
export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isIntakeId(id)) return NextResponse.json({ error: 'That reading wasn’t found.' }, { status: 404 });
  const db = createAdminSupabaseClient();
  if (!db) return NextResponse.json({ error: 'Saved readings aren’t switched on here.' }, { status: 503 });
  try {
    const saved = await loadIntake(db, id);
    if (!saved) return NextResponse.json({ error: 'That reading wasn’t found.' }, { status: 404 });
    const { intake, fields, photoUrls } = saved;
    const reading = intake.status === 'ok'
      ? {
          summary: intake.summary_sentence ?? '',
          fields: modelFields(intake.reading),
          unclear: intake.unclear ?? [],
          photoIssues: intake.photo_issues ?? [],
        }
      : null;
    const body: SavedIntakeResponse = {
      intakeId: intake.id,
      status: intake.status,
      failureCode: intake.failure_code,
      reading,
      checkAll: checkAllOn(),
      confirmed: intake.confirmed_at !== null,
      entry: intake.entry,
      finalValues: Object.fromEntries(fields.map((f) => [f.key, f.final_value])),
      photoCount: intake.photo_count,
      photoUrls,
    };
    return NextResponse.json(body);
  } catch (err) {
    console.error(`[elk copilot] could not load intake ${id}`, err);
    return NextResponse.json({ error: 'I couldn’t open that reading.' }, { status: 500 });
  }
}
