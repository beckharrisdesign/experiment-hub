/**
 * Fixture readings for the copilot card: the tests use them, and so does
 * `?fixture=<name>` on a local or preview build, where no model key is set by
 * the hub's rule (tasks 4.1). The keychain is the invented reading from
 * Figma 02.1, built to show every chip state.
 */
import type { FailureCode, Reading } from './intake-shared';

export const KEYCHAIN_READING: Reading = {
  summary: 'Here’s what I see: a round acrylic keychain with an orange floral print on a split ring.',
  fields: [
    { key: 'product_type', value: 'Keychain', confidence: 'high', evidence: 'split ring and clasp visible' },
    { key: 'materials', value: 'Acrylic', confidence: 'medium', evidence: 'glossy clear edge catches light' },
    { key: 'color', value: 'Orange, white', confidence: 'high', evidence: 'print colors fill the face' },
    { key: 'approx_size', value: 'About 2 in across', confidence: 'low', evidence: 'fits in palm in photo 2' },
    { key: 'style', value: 'Floral, illustrated', confidence: 'medium', evidence: 'hand-drawn petals, flat color' },
    { key: 'visible_text', value: null, confidence: 'low', evidence: 'no legible text' },
    { key: 'quantity_in_photo', value: '1', confidence: 'high', evidence: 'single item centered' },
  ],
  unclear: ['whether the ring is silver or steel', 'whether it comes with packaging'],
  photoIssues: ['Photo 3 is dark.'],
};

export type CopilotFixture =
  | { kind: 'reading'; reading: Reading; checkAll?: boolean; photoCount: number }
  | { kind: 'failure'; code: FailureCode; message?: string };

/** `?fixture=` names. */
export const COPILOT_FIXTURES: Record<string, CopilotFixture> = {
  reading: { kind: 'reading', reading: KEYCHAIN_READING, photoCount: 3 },
  'check-all': { kind: 'reading', reading: KEYCHAIN_READING, checkAll: true, photoCount: 3 },
  'needs-new-photo': { kind: 'failure', code: 'unusable_photo', message: 'The photo is too blurry to see the product.' },
  'bad-shape': { kind: 'failure', code: 'bad_shape' },
  timeout: { kind: 'failure', code: 'timeout' },
  throttled: { kind: 'failure', code: 'throttled' },
  'spend-cap': { kind: 'failure', code: 'spend_cap' },
};

/** Fixtures show only off production: locally and on Vercel previews. */
export function fixturesAllowed(env: string | undefined = process.env.NEXT_PUBLIC_VERCEL_ENV): boolean {
  return env !== 'production';
}
