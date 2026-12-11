import { NextRequest, NextResponse } from 'next/server';
import { createAdminSupabaseClient } from '../../../../../lib/etsy-listing-kit/supabase-admin';
import { confirmIntake, ipHash, isIntakeId } from '../../../../../lib/etsy-listing-kit/intake-store';
import { FIELD_KEYS, type FieldKey } from '../../../../../lib/etsy-listing-kit/intake-shared';

export const runtime = 'nodejs';

/**
 * POST /etsy-listing-kit/api/intake/confirm
 * Looks right (`entry: "reading"`) or Save details (`entry: "manual"`): the
 * final value of each field. Writes the seven field rows and sets
 * `confirmed_at` (spec: Looks right saves every field).
 */
export async function POST(request: NextRequest) {
  let body: { intakeId?: unknown; entry?: unknown; values?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Expected JSON.' }, { status: 400 });
  }
  const entry = body?.entry === 'reading' || body?.entry === 'manual' ? body.entry : null;
  if (!entry) return NextResponse.json({ error: 'Expected entry: reading or manual.' }, { status: 400 });
  const intakeId = body.intakeId == null ? null : isIntakeId(body.intakeId) ? body.intakeId : undefined;
  if (intakeId === undefined) return NextResponse.json({ error: 'That reading wasn’t found.' }, { status: 404 });

  const raw = body.values && typeof body.values === 'object' && !Array.isArray(body.values) ? (body.values as Record<string, unknown>) : {};
  const values: Partial<Record<FieldKey, string | null>> = {};
  for (const key of FIELD_KEYS) {
    const v = raw[key];
    if (v === null || typeof v === 'string') values[key] = typeof v === 'string' ? v.slice(0, 200) : null;
  }

  const db = createAdminSupabaseClient();
  if (!db) return NextResponse.json({ error: 'Saving isn’t switched on here.' }, { status: 503 });
  try {
    const ip = request.headers.get('x-real-ip')?.trim() || request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
    const result = await confirmIntake(db, { intakeId, entry, values, ipHash: ipHash(ip) });
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
    return NextResponse.json({ intakeId: result.id });
  } catch (err) {
    console.error('[elk copilot] could not save the details', err);
    return NextResponse.json({ error: 'I couldn’t save that. Please try again.' }, { status: 500 });
  }
}
