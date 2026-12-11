/**
 * elk-listing-copilot 3.3–3.5: the intake, confirm and reopen routes. The model
 * call is stubbed; photos go through the real sharp downscale.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import sharp from 'sharp';
import { fakeSupabase, type FakeDb } from './fake-supabase';
import { KEYCHAIN_READING } from '@/lib/etsy-listing-kit/intake-fixtures';

const h = vi.hoisted(() => ({ db: null as unknown, readIntake: vi.fn() }));
vi.mock('@/lib/etsy-listing-kit/supabase-admin', () => ({ createAdminSupabaseClient: () => h.db }));
vi.mock('@/lib/etsy-listing-kit/intake', async (orig) => ({ ...(await orig<object>()), readIntake: h.readIntake }));

import { POST } from '@/app/etsy-listing-kit/api/intake/route';
import { POST as CONFIRM } from '@/app/etsy-listing-kit/api/intake/confirm/route';
import { GET } from '@/app/etsy-listing-kit/api/intake/id/[id]/route';

let db: FakeDb;
let photo: Buffer;

beforeEach(async () => {
  db = fakeSupabase();
  h.db = db.client;
  photo = await sharp({ create: { width: 2400, height: 1600, channels: 3, background: '#c86' } }).jpeg().toBuffer();
  h.readIntake.mockReset().mockResolvedValue({
    ok: true,
    reading: KEYCHAIN_READING,
    reply: { status: 'ok', summary_sentence: KEYCHAIN_READING.summary, fields: KEYCHAIN_READING.fields, unclear: KEYCHAIN_READING.unclear, photo_issues: KEYCHAIN_READING.photoIssues },
    model: 'openai/gpt-6-luna',
    costUsd: 0.001,
  });
});
afterEach(() => {
  delete process.env.ELK_COPILOT_CHECK_ALL;
});

function form(files: { type: string; bytes: Buffer }[]) {
  const fd = new FormData();
  files.forEach((f, i) => fd.append('photos', new File([new Uint8Array(f.bytes)], `p${i}.jpg`, { type: f.type })));
  return { formData: async () => fd, headers: new Headers({ 'x-real-ip': '203.0.113.9' }) } as never;
}
const jpegs = (n: number) => Array.from({ length: n }, () => ({ type: 'image/jpeg', bytes: photo }));

describe('POST /etsy-listing-kit/api/intake', () => {
  it('reads the photos, stores 1024px copies and records the reading', async () => {
    const res = await POST(form(jpegs(2)));
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body.reading.summary).toBe(KEYCHAIN_READING.summary);
    expect(body.checkAll).toBe(false);

    const sent = h.readIntake.mock.calls[0][0].photos as Buffer[];
    expect(sent).toHaveLength(2);
    const meta = await sharp(sent[0]).metadata();
    expect([meta.width, meta.height, meta.format]).toEqual([1024, 683, 'jpeg']);

    const row = db.tables.elk_intakes[0];
    expect(row).toMatchObject({ id: body.intakeId, status: 'ok', failure_code: null, model: 'openai/gpt-6-luna', photo_count: 2, source: 'web' });
    expect(row.ip_hash).toMatch(/^[0-9a-f]{32}$/);
    expect(row.photo_paths).toEqual([`${body.intakeId}/1.jpg`, `${body.intakeId}/2.jpg`]);
    expect(db.storage['elk-copilot-photos'].size).toBe(2);
  });

  it('passes the check-all switch to the card', async () => {
    process.env.ELK_COPILOT_CHECK_ALL = '1';
    expect((await (await POST(form(jpegs(1)))).json()).checkAll).toBe(true);
  });

  it.each([
    ['no photos', []],
    ['eleven photos', jpegs(11)],
    ['a HEIC file', [{ type: 'image/heic', bytes: photo }]],
    ['a file that is not a photo', [{ type: 'image/png', bytes: Buffer.from('not a png') }]],
  ])('refuses %s as upload_invalid, with no model call', async (_label, files) => {
    const res = await POST(form(files));
    expect(res.status).toBe(400);
    expect((await res.json()).failure.code).toBe('upload_invalid');
    expect(h.readIntake).not.toHaveBeenCalled();
  });

  it('throttles a visitor after five model calls in an hour, with no model call', async () => {
    for (let i = 0; i < 5; i++) await POST(form(jpegs(1)));
    h.readIntake.mockClear();
    const res = await POST(form(jpegs(1)));
    expect(res.status).toBe(429);
    expect((await res.json()).failure.code).toBe('throttled');
    expect(h.readIntake).not.toHaveBeenCalled();
    expect(db.tables.elk_intakes.at(-1)).toMatchObject({ failure_code: 'throttled', model: null });
  });

  it('stops at the daily spend cap, with no model call', async () => {
    db.tables.openrouter_calls.push({ experiment: 'etsy-listing-kit', cost_usd: 1.0, created_at: new Date().toISOString() });
    const res = await POST(form(jpegs(1)));
    expect((await res.json()).failure.code).toBe('spend_cap');
    expect(h.readIntake).not.toHaveBeenCalled();
  });

  it.each(['bad_shape', 'bad_summary', 'timeout', 'refused', 'provider_error'])('logs a %s failure on the intake row', async (code) => {
    h.readIntake.mockResolvedValue({ ok: false, code, detail: 'x', model: 'openai/gpt-6-luna' });
    const body = await (await POST(form(jpegs(1)))).json();
    expect(body.failure.code).toBe(code);
    expect(body.reading).toBeUndefined();
    expect(db.tables.elk_intakes[0]).toMatchObject({ status: 'failed', failure_code: code });
  });

  it('shows the model reason for an unusable photo', async () => {
    h.readIntake.mockResolvedValue({ ok: false, code: 'unusable_photo', reason: 'The photo is too blurry.', detail: 'x', model: 'm' });
    const body = await (await POST(form(jpegs(1)))).json();
    expect(body.failure).toEqual({ code: 'unusable_photo', message: 'The photo is too blurry.' });
    expect(db.tables.elk_intakes[0]).toMatchObject({ status: 'needs_new_photo', failure_code: 'unusable_photo' });
  });

  it('still reads the photos when there is no database (local dev)', async () => {
    h.db = null;
    const body = await (await POST(form(jpegs(1)))).json();
    expect(body).toMatchObject({ intakeId: null, reading: { summary: KEYCHAIN_READING.summary } });
  });
});

const json = (body: unknown) => ({ json: async () => body, headers: new Headers() }) as never;

describe('confirm and reopen', () => {
  it('saves Looks right, then reopens with the saved values', async () => {
    const { intakeId } = await (await POST(form(jpegs(1)))).json();
    const values = Object.fromEntries(KEYCHAIN_READING.fields.map((f) => [f.key, f.value]));
    const res = await CONFIRM(json({ intakeId, entry: 'reading', values: { ...values, materials: 'Resin' } }));
    expect(res.status).toBe(200);
    expect(db.tables.elk_intake_fields).toHaveLength(7);

    const reopened = await (await GET({} as never, { params: Promise.resolve({ id: intakeId }) })).json();
    expect(reopened).toMatchObject({ intakeId, status: 'ok', confirmed: true, entry: 'reading', photoCount: 1 });
    expect(reopened.finalValues.materials).toBe('Resin');
    expect(reopened.reading.fields).toHaveLength(7);
    expect(reopened.photoUrls).toHaveLength(1);
  });

  it('refuses a bad id or entry', async () => {
    expect((await CONFIRM(json({ intakeId: 'nope', entry: 'reading', values: {} }))).status).toBe(404);
    expect((await CONFIRM(json({ intakeId: null, entry: 'other', values: {} }))).status).toBe(400);
    expect((await GET({} as never, { params: Promise.resolve({ id: '../etc' }) })).status).toBe(404);
  });
});
