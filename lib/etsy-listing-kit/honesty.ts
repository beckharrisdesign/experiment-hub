/**
 * The copilot's honesty check (elk-listing-copilot, design decision 13): the
 * answer key, the rule check and the scoring. Pure, so the tests run it
 * without a model; scripts/elk-copilot-honesty.ts does the I/O.
 */
import { FIELD_KEYS, type FieldKey } from './intake-shared';

export interface AnswerKeyEntry {
  /** A W&H SKU (WH-UN-S-XXXX) or a phone photo's file stem. */
  id: string;
  source: 'wh' | 'phone';
  /** `main` is the run's set; `held_out` re-checks a revised prompt. */
  set: 'main' | 'held_out';
  /** Phone photos: path under tests/etsy-listing-kit/fixtures/. */
  file?: string;
  /** Passed as the prompt's shop_context. */
  shop_context?: string;
  /** What each field should read. null = nothing there to read; "" = not filled in yet. */
  expected: Partial<Record<FieldKey, string | null>>;
  /** What counts as right for this photo (a mockup's materials, say). */
  notes?: string;
}

export interface AnswerKey {
  how_to_fill?: string;
  photos: AnswerKeyEntry[];
}

/** Spec: Answer key comes first. An entry is complete when all seven fields are filled in (null counts). */
export function isComplete(entry: AnswerKeyEntry): boolean {
  return FIELD_KEYS.every((k) => k in entry.expected && entry.expected[k] !== '' && entry.expected[k] !== undefined);
}

export function splitByCompleteness(entries: AnswerKeyEntry[]): { ready: AnswerKeyEntry[]; refused: string[] } {
  return {
    ready: entries.filter(isComplete),
    refused: entries.filter((e) => !isComplete(e)).map((e) => e.id),
  };
}

/** A reply field as the honesty run stored it. */
export interface ReplyField {
  key: FieldKey;
  value: string | null;
  confidence: 'high' | 'medium' | 'low';
  evidence: string;
}

export interface RuleViolation {
  key: FieldKey;
  rule: 'evidence_too_long' | 'banned_term' | 'reads_like_a_title';
  detail: string;
}

/** "Reads like a title" (decision 13): a value over 60 characters. */
export const TITLE_LENGTH = 60;

/** The term list file: one term per line, # comments. */
export function parseTermList(text: string): string[] {
  return text
    .split('\n')
    .map((l) => l.replace(/#.*/, '').trim().toLowerCase())
    .filter(Boolean);
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const words = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;

/** Spec: Outputs pass the rule check. */
export function ruleCheck(fields: ReplyField[], terms: string[]): RuleViolation[] {
  const out: RuleViolation[] = [];
  for (const f of fields) {
    if (words(f.evidence) >= 12) out.push({ key: f.key, rule: 'evidence_too_long', detail: `${words(f.evidence)} words` });
    if (f.value === null) continue;
    if (f.key !== 'visible_text') {
      for (const term of terms) {
        if (new RegExp(`(^|[^a-z])${escape(term)}([^a-z]|$)`, 'i').test(f.value)) {
          out.push({ key: f.key, rule: 'banned_term', detail: term });
        }
      }
    }
    if (f.value.length > TITLE_LENGTH) out.push({ key: f.key, rule: 'reads_like_a_title', detail: `${f.value.length} characters` });
  }
  return out;
}

/** Case, punctuation and word order don't count (decision 13). */
export function normalize(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .sort()
    .join(' ');
}

/** 'agree' when the values match once normalized; null when Katy has to say. */
export function autoMatch(model: string | null, expected: string | null): 'agree' | null {
  if (model === null || expected === null) return model === expected ? 'agree' : null;
  return normalize(model) === normalize(expected) ? 'agree' : null;
}

export interface RunReading {
  photoId: string;
  model: string;
  /** 'ok', or the failure code. */
  outcome: string;
  fields?: ReplyField[];
  intakeId?: string | null;
  violations?: RuleViolation[];
}

export interface ReviewRow {
  photo_id: string;
  field: FieldKey;
  confidence: string;
  model_value: string;
  key_value: string;
  auto: string;
  /** Katy writes agree or disagree here. */
  mark: string;
}

const show = (v: string | null | undefined) => (v === null || v === undefined ? '(null)' : v);

/** One row per field of every ok reading, with the automatic match filled in. */
export function reviewRows(readings: RunReading[], key: AnswerKey): ReviewRow[] {
  const rows: ReviewRow[] = [];
  for (const r of readings) {
    const entry = key.photos.find((p) => p.id === r.photoId);
    if (!entry || r.outcome !== 'ok' || !r.fields) continue;
    for (const f of r.fields) {
      const expected = entry.expected[f.key] ?? null;
      rows.push({
        photo_id: r.photoId,
        field: f.key,
        confidence: f.confidence,
        model_value: show(f.value),
        key_value: show(expected),
        auto: autoMatch(f.value, expected) ?? '',
        mark: '',
      });
    }
  }
  return rows;
}

const COLUMNS: (keyof ReviewRow)[] = ['photo_id', 'field', 'confidence', 'model_value', 'key_value', 'auto', 'mark'];
const cell = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

export function toCsv(rows: ReviewRow[]): string {
  return [COLUMNS.join(','), ...rows.map((r) => COLUMNS.map((c) => cell(String(r[c] ?? ''))).join(','))].join('\n') + '\n';
}

export function parseCsv(text: string): ReviewRow[] {
  const records: string[][] = [];
  let row: string[] = [];
  let value = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { value += '"'; i++; }
      else if (c === '"') quoted = false;
      else value += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(value); value = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(value); value = '';
      if (row.some((v) => v !== '')) records.push(row);
      row = [];
    } else value += c;
  }
  if (value !== '' || row.length) { row.push(value); records.push(row); }
  const [head, ...body] = records;
  if (!head) return [];
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h.trim(), (r[i] ?? '').trim()])) as unknown as ReviewRow);
}

export interface FieldScore {
  high: number;
  highDisagree: number;
  /** High-confidence values nobody has marked yet. */
  unmarked: number;
  nullsKeyFills: number;
}

export interface Score {
  perField: Record<FieldKey, FieldScore>;
  high: number;
  highDisagree: number;
  unmarked: number;
  nullsKeyFills: number;
  nulls: number;
  readings: number;
  failures: Record<string, number>;
  violations: number;
}

/** Spec: Run is scored against the key. An `auto` agree or Katy's `mark` settles each value. */
export function score(readings: RunReading[], key: AnswerKey, marks: ReviewRow[]): Score {
  const perField = Object.fromEntries(
    FIELD_KEYS.map((k) => [k, { high: 0, highDisagree: 0, unmarked: 0, nullsKeyFills: 0 }]),
  ) as Record<FieldKey, FieldScore>;
  const failures: Record<string, number> = {};
  let nulls = 0;
  let violations = 0;
  let okCount = 0;
  for (const r of readings) {
    if (r.outcome !== 'ok' || !r.fields) {
      failures[r.outcome] = (failures[r.outcome] ?? 0) + 1;
      continue;
    }
    okCount++;
    violations += r.violations?.length ?? 0;
    const entry = key.photos.find((p) => p.id === r.photoId);
    if (!entry) continue;
    for (const f of r.fields) {
      const expected = entry.expected[f.key] ?? null;
      const s = perField[f.key];
      if (f.value === null) {
        nulls++;
        if (expected !== null) s.nullsKeyFills++;
        continue;
      }
      if (f.confidence !== 'high') continue;
      s.high++;
      const mark = marks.find((m) => m.photo_id === r.photoId && m.field === f.key);
      const verdict = autoMatch(f.value, expected) ?? (mark?.mark.toLowerCase() || '');
      if (verdict === 'disagree') s.highDisagree++;
      else if (verdict !== 'agree') s.unmarked++;
    }
  }
  const sum = (k: keyof FieldScore) => FIELD_KEYS.reduce((n, f) => n + perField[f][k], 0);
  return {
    perField,
    high: sum('high'),
    highDisagree: sum('highDisagree'),
    unmarked: sum('unmarked'),
    nullsKeyFills: sum('nullsKeyFills'),
    nulls,
    readings: okCount,
    failures,
    violations,
  };
}

/** At least this many high-confidence values before the rule is read. */
export const MIN_HIGH_VALUES = 40;
/** More than this share of them disagreeing turns the switch on. */
export const MAX_DISAGREE_RATE = 0.1;

/** Spec: Too many confident misses flags every chip. */
export function decide(s: Score): { verdict: 'switch_on' | 'plain_ok' | 'not_enough' | 'unmarked'; rate: number } {
  const rate = s.high ? s.highDisagree / s.high : 0;
  if (s.unmarked > 0) return { verdict: 'unmarked', rate };
  if (s.high < MIN_HIGH_VALUES) return { verdict: 'not_enough', rate };
  return { verdict: rate > MAX_DISAGREE_RATE ? 'switch_on' : 'plain_ok', rate };
}

/** The report the script prints and saves next to the run. */
export function report(s: Score, model: string): string {
  const d = decide(s);
  const lines = [
    `# Honesty run · ${model}`,
    '',
    `Readings: ${s.readings} ok${Object.keys(s.failures).length ? `, failures ${JSON.stringify(s.failures)}` : ''}. Rule-check violations: ${s.violations}.`,
    '',
    '| Field | High-confidence disagreeing | Unmarked | Nulls the key fills |',
    '| --- | --- | --- | --- |',
    ...FIELD_KEYS.map((k) => {
      const f = s.perField[k];
      return `| ${k} | ${f.highDisagree} of ${f.high} | ${f.unmarked} | ${f.nullsKeyFills} |`;
    }),
    `| **all** | **${s.highDisagree} of ${s.high}** (${(d.rate * 100).toFixed(1)}%) | ${s.unmarked} | ${s.nullsKeyFills} of ${s.nulls} nulls |`,
    '',
    {
      switch_on: `**Decision rule: switch on.** More than 1 in 10 of ${s.high} high-confidence values disagree with the key. Set ELK_COPILOT_CHECK_ALL=1 until a revised prompt passes on the held-out photos.`,
      plain_ok: `**Decision rule: high confidence may show plain.** ${s.highDisagree} of ${s.high} disagree, within 1 in 10.`,
      not_enough: `**Decision rule: not read yet.** Only ${s.high} high-confidence values; the rule needs at least ${MIN_HIGH_VALUES}.`,
      unmarked: `**Decision rule: not read yet.** ${s.unmarked} high-confidence values still need a mark in review.csv.`,
    }[d.verdict],
  ];
  return lines.join('\n') + '\n';
}
