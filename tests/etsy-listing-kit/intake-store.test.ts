/**
 * elk-listing-copilot 3.1, 3.4 and 3.8: field rows, confirming, the throttle,
 * the spend cap and the 30-day photo cleanup, against an in-memory database.
 */
import { describe, it, expect } from 'vitest';
import {
  confirmIntake,
  createIntake,
  deleteOldPhotos,
  fieldRows,
  ipHash,
  loadIntake,
  recentCalls,
  spentToday,
  storePhotos,
  PHOTO_BUCKET,
} from '@/lib/etsy-listing-kit/intake-store';
import { FIELD_KEYS } from '@/lib/etsy-listing-kit/intake-shared';
import { fakeSupabase } from './fake-supabase';

const reply = {
  status: 'ok',
  summary_sentence: "Here's what I see: a keychain.",
  fields: [
    { key: 'product_type', value: 'Keychain', confidence: 'high', evidence: 'split ring visible' },
    { key: 'materials', value: 'Acrylic', confidence: 'medium', evidence: 'glossy clear edge' },
    { key: 'color', value: 'Orange', confidence: 'high', evidence: 'print colors' },
    { key: 'approx_size', value: 'About 2 in', confidence: 'low', evidence: 'fits in palm' },
    { key: 'style', value: 'Floral', confidence: 'medium', evidence: 'petals' },
    { key: 'visible_text', value: null, confidence: 'low', evidence: 'no legible text' },
    { key: 'quantity_in_photo', value: '1', confidence: 'high', evidence: 'single item' },
  ],
  unclear: [],
  photo_issues: [],
};

describe('Looks right saves every field', () => {
  it('saves seven rows, the changed one marked, with the model value beside the seller value', async () => {
    const db = fakeSupabase();
    const id = await createIntake(db.client, { source: 'web', status: 'ok', reading: reply });
    const values = Object.fromEntries(reply.fields.map((f) => [f.key, f.value]));
    values.materials = 'Resin';
    const result = await confirmIntake(db.client, { intakeId: id, entry: 'reading', values });
    expect(result).toEqual({ ok: true, id });

    const rows = db.tables.elk_intake_fields;
    expect(rows).toHaveLength(7);
    expect(rows.find((r) => r.key === 'materials')).toMatchObject({
      model_value: 'Acrylic', final_value: 'Resin', changed: true, confidence: 'medium', evidence: 'glossy clear edge',
    });
    for (const r of rows.filter((r) => r.key !== 'materials')) {
      expect(r.final_value).toBe(r.model_value);
      expect(r.changed).toBe(false);
    }
    expect(db.tables.elk_intakes[0]).toMatchObject({ entry: 'reading' });
    expect(db.tables.elk_intakes[0].confirmed_at).toBeTruthy();
  });

  it('confirms once', async () => {
    const db = fakeSupabase();
    const id = await createIntake(db.client, { source: 'web', status: 'ok', reading: reply });
    await confirmIntake(db.client, { intakeId: id, entry: 'reading', values: {} });
    expect(await confirmIntake(db.client, { intakeId: id, entry: 'reading', values: {} })).toMatchObject({ ok: false, status: 409 });
  });

  it('saves manual entry with no model value, on a failed intake or a new one', async () => {
    const db = fakeSupabase();
    const failed = await createIntake(db.client, { source: 'web', status: 'failed', failure_code: 'bad_shape' });
    expect(await confirmIntake(db.client, { intakeId: failed, entry: 'manual', values: { product_type: 'Mug', materials: '  ' } })).toEqual({ ok: true, id: failed });
    const rows = db.tables.elk_intake_fields.filter((r) => r.intake_id === failed);
    expect(rows).toHaveLength(7);
    expect(rows.find((r) => r.key === 'product_type')).toMatchObject({ model_value: null, final_value: 'Mug', changed: true });
    expect(rows.find((r) => r.key === 'materials')).toMatchObject({ final_value: null, changed: false });

    const fresh = await confirmIntake(db.client, { intakeId: null, entry: 'manual', values: { color: 'Blue' } });
    expect(fresh.ok).toBe(true);
    expect(db.tables.elk_intakes.at(-1)).toMatchObject({ status: 'manual', entry: 'manual' });
  });

  it('refuses an empty manual entry, and a reading confirm on a failed intake', async () => {
    const db = fakeSupabase();
    const failed = await createIntake(db.client, { source: 'web', status: 'failed', failure_code: 'timeout' });
    expect(await confirmIntake(db.client, { intakeId: failed, entry: 'manual', values: {} })).toMatchObject({ ok: false, status: 400 });
    expect(await confirmIntake(db.client, { intakeId: failed, entry: 'reading', values: {} })).toMatchObject({ ok: false, status: 409 });
  });

  it('builds rows for every key, in order', () => {
    expect(fieldRows('i', 'reading', reply, {}).map((r) => r.key)).toEqual([...FIELD_KEYS]);
  });
});

describe('A saved reading reopens', () => {
  it('loads the intake, its fields and signed photo links', async () => {
    const db = fakeSupabase();
    const id = await createIntake(db.client, { source: 'web', status: 'ok', reading: reply, photo_count: 2 });
    const paths = await storePhotos(db.client, id, [Buffer.from('a'), Buffer.from('b')]);
    db.tables.elk_intakes[0].photo_paths = paths;
    await confirmIntake(db.client, { intakeId: id, entry: 'reading', values: { materials: 'Resin' } });
    const saved = await loadIntake(db.client, id);
    expect(paths).toEqual([`${id}/1.jpg`, `${id}/2.jpg`]);
    expect(saved?.photoUrls).toHaveLength(2);
    expect(saved?.fields.find((f) => f.key === 'materials')?.final_value).toBe('Resin');
    expect(await loadIntake(db.client, '00000000-0000-4000-8000-999999999999')).toBeNull();
  });
});

describe('limits (design decision 7)', () => {
  const now = new Date('2026-12-11T15:00:00Z');

  it('hashes the IP, never stores it', () => {
    const h = ipHash('203.0.113.7', 'secret');
    expect(h).toMatch(/^[0-9a-f]{32}$/);
    expect(h).not.toContain('203');
    expect(ipHash('203.0.113.7', 'other')).not.toBe(h);
  });

  it('counts only this visitor’s model calls in the last hour', async () => {
    const at = (min: number) => new Date(now.getTime() - min * 60_000).toISOString();
    const db = fakeSupabase({
      elk_intakes: [
        { id: '1', ip_hash: 'v', model: 'm', created_at: at(10) },
        { id: '2', ip_hash: 'v', model: 'm', created_at: at(50) },
        { id: '3', ip_hash: 'v', model: null, created_at: at(5) }, // throttled: no call
        { id: '4', ip_hash: 'v', model: 'm', created_at: at(90) }, // over an hour ago
        { id: '5', ip_hash: 'other', model: 'm', created_at: at(1) },
      ],
    });
    expect(await recentCalls(db.client, 'v', now)).toBe(2);
  });

  it('adds up today’s kit cost from the ledger (UTC day)', async () => {
    const db = fakeSupabase({
      openrouter_calls: [
        { experiment: 'etsy-listing-kit', cost_usd: '0.40', created_at: '2026-12-11T01:00:00Z' },
        { experiment: 'etsy-listing-kit', cost_usd: 0.35, created_at: '2026-12-11T14:00:00Z' },
        { experiment: 'etsy-listing-kit', cost_usd: null, created_at: '2026-12-11T14:30:00Z' },
        { experiment: 'etsy-listing-kit', cost_usd: 5, created_at: '2026-12-10T23:00:00Z' },
        { experiment: 'hub-probe', cost_usd: 5, created_at: '2026-12-11T10:00:00Z' },
      ],
    });
    expect(await spentToday(db.client, now)).toBeCloseTo(0.75);
  });
});

describe('Old photos are deleted', () => {
  it('removes photos past 30 days, empties their paths and keeps the rows', async () => {
    const now = new Date('2026-12-11T00:00:00Z');
    const db = fakeSupabase();
    const bucket = (db.storage[PHOTO_BUCKET] = new Map([
      ['old/1.jpg', Buffer.from('x')],
      ['old/2.jpg', Buffer.from('x')],
      ['new/1.jpg', Buffer.from('x')],
    ]));
    db.tables.elk_intakes.push(
      { id: 'old', created_at: '2026-11-10T00:00:00Z', photo_paths: ['old/1.jpg', 'old/2.jpg'] },
      { id: 'new', created_at: '2026-11-20T00:00:00Z', photo_paths: ['new/1.jpg'] },
      { id: 'done', created_at: '2026-10-01T00:00:00Z', photo_paths: [] },
    );
    db.tables.elk_intake_fields.push({ intake_id: 'old', key: 'color', final_value: 'Blue' });

    expect(await deleteOldPhotos(db.client, now)).toEqual({ intakes: 1, photos: 2 });
    expect([...bucket.keys()]).toEqual(['new/1.jpg']);
    expect(db.tables.elk_intakes.find((r) => r.id === 'old')?.photo_paths).toEqual([]);
    expect(db.tables.elk_intakes).toHaveLength(3);
    expect(db.tables.elk_intake_fields).toHaveLength(1);
  });
});
