/**
 * The copilot's records (design decisions 7–9): intake rows, field rows,
 * photos, the throttle and the daily spend cap. Every function takes the
 * service-role client, so the tests hand in a fake.
 */
import 'server-only';
import { createHmac } from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import { EXPERIMENT_ID } from './config';
import { FIELD_KEYS, cleanValue, type Confidence, type FailureCode, type FieldKey, type Reading } from './intake-shared';
import { parseReply } from './intake';

export const PHOTO_BUCKET = 'elk-copilot-photos';
/** Intakes that reached the model, per visitor per hour. */
export const THROTTLE_PER_HOUR = 5;
/** USD of model cost per UTC day before the page switches to manual entry. */
export const DAILY_CAP_USD = 1;
export const PHOTO_RETENTION_DAYS = 30;

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

/**
 * The visitor's IP as a keyed hash, so the throttle holds across serverless
 * instances without storing an address. Keyed with the service-role secret:
 * no second secret to keep, and the hash can't be reversed without it.
 */
export function ipHash(ip: string, secret = process.env.SUPABASE_SERVICE_ROLE_KEY ?? ''): string {
  return createHmac('sha256', `elk-copilot:${secret}`).update(ip).digest('hex').slice(0, 32);
}

/** Model calls this visitor made in the last hour. */
export async function recentCalls(db: SupabaseClient, hash: string, now = new Date()): Promise<number> {
  const { count, error } = await db
    .from('elk_intakes')
    .select('id', { count: 'exact', head: true })
    .eq('ip_hash', hash)
    .not('model', 'is', null)
    .gte('created_at', new Date(now.getTime() - HOUR_MS).toISOString());
  if (error) throw error;
  return count ?? 0;
}

/** The kit's model cost so far today (UTC), from the OpenRouter ledger. */
export async function spentToday(db: SupabaseClient, now = new Date()): Promise<number> {
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const { data, error } = await db
    .from('openrouter_calls')
    .select('cost_usd')
    .eq('experiment', EXPERIMENT_ID)
    .gte('created_at', start.toISOString());
  if (error) throw error;
  return (data ?? []).reduce((sum, row) => sum + (Number((row as { cost_usd: unknown }).cost_usd) || 0), 0);
}

export interface IntakeRow {
  id: string;
  created_at: string;
  source: 'web' | 'honesty_run';
  status: 'ok' | 'needs_new_photo' | 'failed' | 'manual';
  failure_code: FailureCode | null;
  summary_sentence: string | null;
  unclear: string[];
  photo_issues: string[];
  reading: unknown;
  photo_count: number;
  photo_paths: string[];
  confirmed_at: string | null;
  entry: 'reading' | 'manual' | null;
  model: string | null;
  prompt_version: string | null;
}

export async function createIntake(db: SupabaseClient, row: Partial<Omit<IntakeRow, 'id' | 'created_at'>> & { ip_hash?: string | null }): Promise<string> {
  const { data, error } = await db.from('elk_intakes').insert(row).select('id').single();
  if (error) throw error;
  return (data as { id: string }).id;
}

export async function updateIntake(db: SupabaseClient, id: string, patch: Partial<IntakeRow>): Promise<void> {
  const { error } = await db.from('elk_intakes').update(patch).eq('id', id);
  if (error) throw error;
}

/** Store the downscaled copies at <intake_id>/<n>.jpg; returns their paths. */
export async function storePhotos(db: SupabaseClient, id: string, photos: Buffer[]): Promise<string[]> {
  const paths: string[] = [];
  for (const [i, photo] of photos.entries()) {
    const path = `${id}/${i + 1}.jpg`;
    const { error } = await db.storage.from(PHOTO_BUCKET).upload(path, photo, { contentType: 'image/jpeg', upsert: true });
    if (error) throw error;
    paths.push(path);
  }
  return paths;
}

export interface FieldRow {
  intake_id: string;
  key: FieldKey;
  model_value: string | null;
  confidence: Confidence | null;
  evidence: string | null;
  final_value: string | null;
  changed: boolean;
}

/** The model's fields from a stored reply; empty when it gave none usable. */
export function modelFields(reading: unknown): Reading['fields'] {
  if (!reading) return [];
  const parsed = parseReply(JSON.stringify(reading));
  return parsed.ok ? parsed.reading.fields : [];
}

/**
 * The seven field rows for a confirmed intake (spec: Looks right saves every
 * field). On a reading, each row keeps the model's value next to the
 * seller's; on manual entry there is no model value.
 */
export function fieldRows(intakeId: string, entry: 'reading' | 'manual', reading: unknown, values: Partial<Record<FieldKey, string | null>>): FieldRow[] {
  const model = entry === 'reading' ? modelFields(reading) : [];
  return FIELD_KEYS.map((key) => {
    const m = model.find((f) => f.key === key);
    const final = key in values ? cleanValue(values[key]) : (m?.value ?? null);
    const modelValue = m?.value ?? null;
    return {
      intake_id: intakeId,
      key,
      model_value: modelValue,
      confidence: m?.confidence ?? null,
      evidence: m?.evidence ?? null,
      final_value: final,
      changed: entry === 'manual' ? final !== null : final !== modelValue,
    };
  });
}

export type ConfirmResult = { ok: true; id: string } | { ok: false; status: number; error: string };

/** Save Looks right or Save details. An intake is confirmed once. */
export async function confirmIntake(
  db: SupabaseClient,
  input: { intakeId: string | null; entry: 'reading' | 'manual'; values: Partial<Record<FieldKey, string | null>>; ipHash?: string | null },
  now = new Date(),
): Promise<ConfirmResult> {
  let id = input.intakeId;
  let reading: unknown = null;
  if (id) {
    const { data, error } = await db.from('elk_intakes').select('id, status, reading, confirmed_at').eq('id', id).maybeSingle();
    if (error) throw error;
    if (!data) return { ok: false, status: 404, error: 'That reading wasn’t found.' };
    const row = data as Pick<IntakeRow, 'status' | 'reading' | 'confirmed_at'>;
    if (row.confirmed_at) return { ok: false, status: 409, error: 'These details are already saved.' };
    if (input.entry === 'reading' && row.status !== 'ok') return { ok: false, status: 409, error: 'There’s no reading to confirm.' };
    reading = row.reading;
  } else {
    if (input.entry === 'reading') return { ok: false, status: 400, error: 'There’s no reading to confirm.' };
    id = await createIntake(db, { source: 'web', status: 'manual', ip_hash: input.ipHash ?? null });
  }

  const rows = fieldRows(id, input.entry, reading, input.values);
  if (input.entry === 'manual' && rows.every((r) => r.final_value === null)) {
    return { ok: false, status: 400, error: 'Fill in at least one detail.' };
  }
  const { error } = await db.from('elk_intake_fields').upsert(rows, { onConflict: 'intake_id,key' });
  if (error) throw error;
  await updateIntake(db, id, { confirmed_at: now.toISOString(), entry: input.entry });
  return { ok: true, id };
}

export interface SavedIntake {
  intake: IntakeRow;
  fields: FieldRow[];
  photoUrls: string[];
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isIntakeId = (v: unknown): v is string => typeof v === 'string' && UUID.test(v);

/** A saved intake for `?intake=<id>`, with short-lived links to its photos while they exist. */
export async function loadIntake(db: SupabaseClient, id: string): Promise<SavedIntake | null> {
  const { data, error } = await db.from('elk_intakes').select('*').eq('id', id).maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const intake = data as IntakeRow;
  const { data: fieldData, error: fieldError } = await db.from('elk_intake_fields').select('*').eq('intake_id', id);
  if (fieldError) throw fieldError;
  const photoUrls: string[] = [];
  for (const path of intake.photo_paths ?? []) {
    const { data: signed } = await db.storage.from(PHOTO_BUCKET).createSignedUrl(path, 60 * 60);
    if (signed?.signedUrl) photoUrls.push(signed.signedUrl);
  }
  return { intake, fields: (fieldData ?? []) as FieldRow[], photoUrls };
}

/**
 * Delete copilot photos older than 30 days and empty their `photo_paths`
 * (spec: Old photos are deleted). The intake and field rows stay.
 */
export async function deleteOldPhotos(db: SupabaseClient, now = new Date()): Promise<{ intakes: number; photos: number }> {
  const cutoff = new Date(now.getTime() - PHOTO_RETENTION_DAYS * DAY_MS).toISOString();
  const { data, error } = await db
    .from('elk_intakes')
    .select('id, photo_paths')
    .lt('created_at', cutoff)
    .neq('photo_paths', '{}');
  if (error) throw error;
  let photos = 0;
  const rows = (data ?? []) as Pick<IntakeRow, 'id' | 'photo_paths'>[];
  for (const row of rows) {
    if (!row.photo_paths?.length) continue;
    const removed = await db.storage.from(PHOTO_BUCKET).remove(row.photo_paths);
    if (removed.error) throw removed.error;
    photos += row.photo_paths.length;
    await updateIntake(db, row.id, { photo_paths: [] });
  }
  return { intakes: rows.length, photos };
}
