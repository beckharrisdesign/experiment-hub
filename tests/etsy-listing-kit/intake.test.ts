/**
 * elk-listing-copilot 3.2: the founder's prompt, the shape check and the model
 * call, with a stubbed fetch (spec: Broken reply is never shown, Model call
 * fails, Photo can't be used).
 */
import { describe, it, expect, vi } from 'vitest';
import {
  INTAKE_PROMPT,
  PROMPT_VERSION,
  filledPrompt,
  parseReply,
  readIntake,
} from '@/lib/etsy-listing-kit/intake';
import { FIELD_KEYS } from '@/lib/etsy-listing-kit/intake-shared';

const field = (key: string, value: string | null = 'x', confidence = 'high') => ({ key, value, confidence, evidence: 'seen in photo 1' });
const okReply = (over: Record<string, unknown> = {}) => ({
  status: 'ok',
  summary_sentence: "Here's what I see: a round acrylic keychain.",
  fields: FIELD_KEYS.map((k) => field(k, k === 'visible_text' ? null : 'value', k === 'visible_text' ? 'low' : 'high')),
  unclear: [],
  photo_issues: [],
  ...over,
});

describe('the founder prompt', () => {
  it('runs verbatim, with photos named by number and no notes or shop context', () => {
    expect(INTAKE_PROMPT).toContain('You are the intake step of a listing copilot for Etsy sellers.');
    expect(INTAKE_PROMPT).toContain('{{image_urls}}');
    const filled = filledPrompt(3);
    expect(filled).toContain('- images: photo 1, photo 2, photo 3');
    expect(filled).toContain('- seller_notes: \n');
    expect(filled).toContain('- shop_context: \n');
    expect(filled).not.toMatch(/\{\{/);
  });

  it('is versioned by a short hash of its text', () => {
    expect(PROMPT_VERSION).toMatch(/^[0-9a-f]{12}$/);
  });
});

describe('parseReply (design decision 5)', () => {
  it('accepts the founder JSON and orders fields as the prompt does', () => {
    const reply = okReply({ fields: [...okReply().fields].reverse() });
    const r = parseReply(JSON.stringify(reply));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.reading.fields.map((f) => f.key)).toEqual([...FIELD_KEYS]);
    expect(r.reading.summary).toBe("Here's what I see: a round acrylic keychain.");
  });

  it('accepts a curly apostrophe and one code fence', () => {
    const reply = okReply({ summary_sentence: 'Here’s what I see: a mug.' });
    expect(parseReply('```json\n' + JSON.stringify(reply) + '\n```').ok).toBe(true);
  });

  it.each([
    ['not JSON', 'Sure! Here is the JSON you asked for.'],
    ['a missing key', JSON.stringify(okReply({ fields: okReply().fields.slice(1) }))],
    ['a duplicate key', JSON.stringify(okReply({ fields: [...okReply().fields, field('color')] }))],
    ['an unknown key', JSON.stringify(okReply({ fields: [...okReply().fields.slice(1), field('brand')] }))],
    ['an extra top-level key', JSON.stringify({ ...okReply(), title: 'Cute keychain' })],
    ['an extra field property', JSON.stringify(okReply({ fields: okReply().fields.map((f) => ({ ...f, tags: [] })) }))],
    ['a bad confidence', JSON.stringify(okReply({ fields: okReply().fields.map((f) => ({ ...f, confidence: 'certain' })) }))],
  ])('refuses %s as bad_shape', (_label, text) => {
    const r = parseReply(text);
    expect(r).toMatchObject({ ok: false, code: 'bad_shape' });
  });

  it('refuses an ok summary without the prefix as bad_summary', () => {
    const r = parseReply(JSON.stringify(okReply({ summary_sentence: 'This is a keychain.' })));
    expect(r).toMatchObject({ ok: false, code: 'bad_summary' });
  });

  it('reads the needs_new_photo reason from photo_issues, then the summary', () => {
    const blurry = { ...okReply(), status: 'needs_new_photo', fields: [], photo_issues: ['The photo is too blurry to see the product.'] };
    expect(parseReply(JSON.stringify(blurry))).toMatchObject({ ok: false, code: 'unusable_photo', reason: 'The photo is too blurry to see the product.' });
    const noIssue = { ...blurry, photo_issues: [], summary_sentence: 'No product is visible.' };
    expect(parseReply(JSON.stringify(noIssue))).toMatchObject({ ok: false, code: 'unusable_photo', reason: 'No product is visible.' });
  });
});

const KEY = { OPENROUTER_API_KEY: 'test-key' };
const completion = (content: string) =>
  new Response(JSON.stringify({ id: 'gen-1', model: 'openai/gpt-6-luna', choices: [{ message: { content } }], usage: { cost: 0.0004 } }), { status: 200 });

describe('readIntake (decisions 2, 4 and 6)', () => {
  const photos = [Buffer.from('jpeg-1'), Buffer.from('jpeg-2')];

  it('sends the photos as base64 image parts, through the ledger, as etsy-listing-kit', async () => {
    const fetch = vi.fn().mockResolvedValue(completion(JSON.stringify(okReply())));
    const record = vi.fn();
    const r = await readIntake({ photos }, { env: KEY, fetch, record });
    expect(r).toMatchObject({ ok: true, model: 'openai/gpt-6-luna', costUsd: 0.0004 });
    const body = JSON.parse(fetch.mock.calls[0][1].body);
    expect(body.user).toBe('etsy-listing-kit');
    expect(body.model).toBe('openai/gpt-6-luna');
    expect(body.messages[0].content).toContain('- images: photo 1, photo 2');
    const parts = body.messages[1].content;
    expect(parts.filter((p: { type: string }) => p.type === 'image_url')).toHaveLength(2);
    expect(parts[1].image_url.url).toBe(`data:image/jpeg;base64,${Buffer.from('jpeg-1').toString('base64')}`);
    expect(parts[0]).toEqual({ type: 'text', text: 'photo 1' });
    expect(record).toHaveBeenCalledWith(expect.objectContaining({ experiment: 'etsy-listing-kit', ok: true }));
  });

  it('uses ELK_COPILOT_MODEL when set', async () => {
    const fetch = vi.fn().mockResolvedValue(completion(JSON.stringify(okReply())));
    await readIntake({ photos }, { env: { ...KEY, ELK_COPILOT_MODEL: 'anthropic/claude-haiku-5.5' }, fetch, record: vi.fn() });
    expect(JSON.parse(fetch.mock.calls[0][1].body).model).toBe('anthropic/claude-haiku-5.5');
  });

  it('is not_configured with no key, and calls nothing', async () => {
    const fetch = vi.fn();
    const r = await readIntake({ photos }, { env: {}, fetch, record: vi.fn() });
    expect(r).toMatchObject({ ok: false, code: 'not_configured' });
    expect(fetch).not.toHaveBeenCalled();
  });

  it.each([
    ['a 429', () => Promise.resolve(new Response('{"error":{"message":"slow down"}}', { status: 429 })), 'provider_error'],
    ['a 502', () => Promise.resolve(new Response('bad gateway', { status: 502 })), 'provider_error'],
    ['a 403 refusal', () => Promise.resolve(new Response('{"error":{"message":"Input was flagged"}}', { status: 403 })), 'refused'],
    ['a moderation error in a 200', () => Promise.resolve(new Response('{"error":{"message":"flagged by moderation","code":403}}', { status: 200 })), 'refused'],
    ['a timeout', () => Promise.reject(Object.assign(new Error('The operation was aborted due to timeout'), { name: 'TimeoutError' })), 'timeout'],
    ['a broken reply', () => Promise.resolve(completion('I cannot see a product.')), 'bad_shape'],
    ['a summary without the prefix', () => Promise.resolve(completion(JSON.stringify(okReply({ summary_sentence: 'A keychain.' })))), 'bad_summary'],
  ])('maps %s to %s', async (_label, respond, code) => {
    const fetch = vi.fn().mockImplementation(respond);
    const r = await readIntake({ photos }, { env: KEY, fetch, record: vi.fn() });
    expect(r).toMatchObject({ ok: false, code });
  });

  it('returns the model reason for an unusable photo', async () => {
    const reply = { ...okReply(), status: 'needs_new_photo', fields: [], photo_issues: ['Several unrelated products are shown.'] };
    const fetch = vi.fn().mockResolvedValue(completion(JSON.stringify(reply)));
    const r = await readIntake({ photos }, { env: KEY, fetch, record: vi.fn() });
    expect(r).toMatchObject({ ok: false, code: 'unusable_photo', reason: 'Several unrelated products are shown.' });
  });
});
