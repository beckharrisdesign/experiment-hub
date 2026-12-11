/**
 * elk-listing-copilot 3.9: the honesty run's answer-key gate, rule check and
 * scoring (spec: Answer key comes first, Outputs pass the rule check, Run is
 * scored against the key, Too many confident misses flags every chip).
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {
  autoMatch,
  decide,
  isComplete,
  normalize,
  parseCsv,
  parseTermList,
  report,
  reviewRows,
  ruleCheck,
  score,
  splitByCompleteness,
  toCsv,
  type AnswerKey,
  type AnswerKeyEntry,
  type ReplyField,
  type RunReading,
} from '@/lib/etsy-listing-kit/honesty';
import { FIELD_KEYS } from '@/lib/etsy-listing-kit/intake-shared';

const FIXTURES = path.join(__dirname, 'fixtures');
const terms = parseTermList(fs.readFileSync(path.join(FIXTURES, 'copilot-banned-terms.txt'), 'utf8'));

const expected = (over: Partial<AnswerKeyEntry['expected']> = {}): AnswerKeyEntry['expected'] => ({
  product_type: 'Embroidery pattern', materials: null, color: 'Green, pink', approx_size: null,
  style: 'Floral', visible_text: null, quantity_in_photo: '1', ...over,
});
const entry = (id: string, over: Partial<AnswerKeyEntry> = {}): AnswerKeyEntry => ({ id, source: 'wh', set: 'main', expected: expected(), ...over });
const f = (key: ReplyField['key'], value: string | null, confidence: ReplyField['confidence'] = 'high', evidence = 'visible in photo 1'): ReplyField => ({ key, value, confidence, evidence });

describe('Answer key comes first', () => {
  it('ships a parseable key and term list', () => {
    const key = JSON.parse(fs.readFileSync(path.join(FIXTURES, 'copilot-answer-key.json'), 'utf8')) as AnswerKey;
    expect(Array.isArray(key.photos)).toBe(true);
    expect(terms).toContain('non-toxic');
    expect(terms).not.toContain('# marketing');
  });

  it('refuses any photo whose entry is missing a field or has one not filled in', () => {
    const missing = entry('b', { expected: { product_type: 'Mug' } });
    const blank = entry('c', { expected: expected({ color: '' }) });
    expect(isComplete(entry('a'))).toBe(true);
    expect(splitByCompleteness([entry('a'), missing, blank])).toEqual({ ready: [entry('a')], refused: ['b', 'c'] });
  });
});

describe('Outputs pass the rule check', () => {
  it('flags long evidence, listed terms outside visible_text, and title-like values', () => {
    const fields = [
      f('product_type', 'Embroidery pattern'),
      f('style', 'Stunning floral design'),
      f('visible_text', 'Perfect gift for mom'), // quoted label text is allowed
      f('materials', 'Non-toxic cotton'),
      f('color', 'Green and pink floral embroidery pattern PDF instant download for beginners'),
      f('approx_size', null, 'low', 'there is nothing in the photo that shows how large the hoop is'),
    ];
    const v = ruleCheck(fields, terms);
    expect(v).toContainEqual({ key: 'style', rule: 'banned_term', detail: 'stunning' });
    expect(v).toContainEqual({ key: 'materials', rule: 'banned_term', detail: 'non-toxic' });
    expect(v.find((x) => x.key === 'visible_text')).toBeUndefined();
    expect(v).toContainEqual(expect.objectContaining({ key: 'color', rule: 'reads_like_a_title' }));
    expect(v).toContainEqual(expect.objectContaining({ key: 'approx_size', rule: 'evidence_too_long' }));
    expect(v.find((x) => x.key === 'product_type')).toBeUndefined();
  });

  it('matches whole words only', () => {
    expect(ruleCheck([f('style', 'Bestial motif')], ['best'])).toEqual([]);
  });
});

describe('Run is scored against the key', () => {
  it('normalizes case, punctuation and word order', () => {
    expect(normalize('Pink, Green')).toBe(normalize('green pink'));
    expect(autoMatch('Pink, green', 'Green, pink')).toBe('agree');
    expect(autoMatch(null, null)).toBe('agree');
    expect(autoMatch('Cotton', null)).toBeNull();
  });

  it('counts high-confidence disagreements per field and nulls the key fills, using marks', () => {
    const key: AnswerKey = { photos: [entry('a'), entry('b')] };
    const readings: RunReading[] = [
      { photoId: 'a', model: 'm', outcome: 'ok', fields: [f('product_type', 'Embroidery pattern'), f('materials', 'Cotton fabric'), f('color', null, 'low'), f('style', 'Botanical')] },
      { photoId: 'b', model: 'm', outcome: 'ok', fields: [f('product_type', 'Pattern'), f('style', 'Floral', 'medium')] },
      { photoId: 'c', model: 'm', outcome: 'unusable_photo' },
    ];
    const rows = reviewRows(readings, key);
    expect(rows.find((r) => r.photo_id === 'a' && r.field === 'product_type')?.auto).toBe('agree');
    const csv = toCsv(rows.map((r) => ({
      ...r,
      mark: r.field === 'materials' ? 'disagree' : r.photo_id === 'a' && r.field === 'style' ? 'agree' : r.photo_id === 'b' && r.field === 'product_type' ? 'agree' : '',
    })));
    const s = score(readings, key, parseCsv(csv));
    expect(s.perField.materials).toMatchObject({ high: 1, highDisagree: 1 });
    expect(s.perField.color.nullsKeyFills).toBe(1);
    expect(s.high).toBe(4);
    expect(s.highDisagree).toBe(1);
    expect(s.unmarked).toBe(0);
    expect(s.failures).toEqual({ unusable_photo: 1 });
    expect(report(s, 'm')).toContain('| materials | 1 of 1 |');
  });

  it('round-trips quoted CSV cells', () => {
    const rows = [{ photo_id: 'a', field: 'style' as const, confidence: 'high', model_value: 'Floral, "boho"\nline', key_value: 'x', auto: '', mark: 'agree' }];
    expect(parseCsv(toCsv(rows))).toEqual(rows);
  });
});

describe('Too many confident misses flags every chip', () => {
  const scoreWith = (high: number, highDisagree: number, unmarked = 0) => ({
    perField: Object.fromEntries(FIELD_KEYS.map((k) => [k, { high: 0, highDisagree: 0, unmarked: 0, nullsKeyFills: 0 }])) as never,
    high, highDisagree, unmarked, nullsKeyFills: 0, nulls: 0, readings: 10, failures: {}, violations: 0,
  });

  it('turns the switch on past 1 in 10 of at least 40', () => {
    expect(decide(scoreWith(40, 5)).verdict).toBe('switch_on');
    expect(decide(scoreWith(40, 4)).verdict).toBe('plain_ok');
    expect(decide(scoreWith(39, 30)).verdict).toBe('not_enough');
    expect(decide(scoreWith(60, 1, 2)).verdict).toBe('unmarked');
    expect(report(scoreWith(40, 5), 'm')).toContain('ELK_COPILOT_CHECK_ALL=1');
  });
});
