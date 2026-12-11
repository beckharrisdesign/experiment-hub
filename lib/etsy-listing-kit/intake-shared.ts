/**
 * The listing copilot's intake, the parts both the page and the server need
 * (openspec/changes/elk-listing-copilot). No server imports here: the page
 * bundles this file.
 */

/** The seven fields the founder's prompt asks for, in its order. */
export const FIELD_KEYS = [
  'product_type',
  'materials',
  'color',
  'approx_size',
  'style',
  'visible_text',
  'quantity_in_photo',
] as const;
export type FieldKey = (typeof FIELD_KEYS)[number];

export const CONFIDENCES = ['high', 'medium', 'low'] as const;
export type Confidence = (typeof CONFIDENCES)[number];

/** How a chip names its field (Figma 02.1: "product type", "approx size"). */
export const CHIP_LABELS: Record<FieldKey, string> = {
  product_type: 'product type',
  materials: 'materials',
  color: 'color',
  approx_size: 'approx size',
  style: 'style',
  visible_text: 'visible text',
  quantity_in_photo: 'quantity in photo',
};

/** Labels on the manual-entry form (Figma 02.1, frame 6:155). */
export const FORM_LABELS: Record<FieldKey, string> = {
  product_type: 'Product type',
  materials: 'Materials',
  color: 'Color',
  approx_size: 'Approximate size',
  style: 'Style',
  visible_text: 'Text on the product',
  quantity_in_photo: 'How many in the photo',
};

export interface IntakeField {
  key: FieldKey;
  value: string | null;
  confidence: Confidence;
  evidence: string;
}

/** A reading the page can show: an `ok` reply that passed the shape check. */
export interface Reading {
  summary: string;
  fields: IntakeField[];
  unclear: string[];
  photoIssues: string[];
}

/** What POST /api/intake returns: a reading, or a coded failure that ends at manual entry. */
export type IntakeResponse =
  | { intakeId: string | null; reading: Reading; checkAll: boolean }
  | { intakeId: string | null; failure: { code: FailureCode; message: string } };

/** What GET /api/intake/id/<id> returns (spec: A saved reading reopens). */
export interface SavedIntakeResponse {
  intakeId: string;
  status: 'ok' | 'needs_new_photo' | 'failed' | 'manual';
  failureCode: FailureCode | null;
  /** The model's reading, when there was an ok one. */
  reading: Reading | null;
  checkAll: boolean;
  confirmed: boolean;
  entry: 'reading' | 'manual' | null;
  /** The seller's saved values, once confirmed. */
  finalValues: Partial<Record<FieldKey, string | null>>;
  photoCount: number;
  /** Signed links to the photos; empty after the 30-day cleanup. */
  photoUrls: string[];
}

/** design decision 6. Every code ends at the manual-entry form. */
export const FAILURE_CODES = [
  'unusable_photo',
  'bad_shape',
  'bad_summary',
  'timeout',
  'refused',
  'provider_error',
  'not_configured',
  'throttled',
  'spend_cap',
  'upload_invalid',
] as const;
export type FailureCode = (typeof FAILURE_CODES)[number];

/** The plain sentence a seller sees for each code. `unusable_photo` shows the model's own reason instead. */
export const FAILURE_MESSAGES: Record<FailureCode, string> = {
  unusable_photo: 'I can’t use these photos.',
  bad_shape: 'I couldn’t read your photos just now.',
  bad_summary: 'I couldn’t read your photos just now.',
  timeout: 'Reading your photos took too long.',
  refused: 'I couldn’t read these photos.',
  provider_error: 'I couldn’t read your photos just now.',
  not_configured: 'Photo reading isn’t switched on here.',
  throttled: 'You’ve sent a lot of photos in the last hour.',
  spend_cap: 'Photo reading is paused for today.',
  upload_invalid: 'I couldn’t take those files.',
};

/** Codes where trying the same photos again can help. */
export const RETRYABLE: ReadonlySet<FailureCode> = new Set(['bad_shape', 'bad_summary', 'timeout', 'provider_error']);

export const SUMMARY_PREFIX = 'Here’s what I see:';
/** The prompt spells it with a straight apostrophe; models use either. */
export const SUMMARY_PREFIXES = ["Here's what I see:", 'Here’s what I see:'];

/** Upload limits (design decision 7). */
export const INTAKE_LIMITS = {
  maxPhotos: 10,
  maxBytes: 10 * 1024 * 1024,
  acceptedMime: ['image/jpeg', 'image/png', 'image/webp'] as const,
  longEdge: 1024,
};

/** Why an upload is refused, in the seller's words; null when it's fine (design decision 7). */
export function checkPhotos(photos: { type: string; size: number }[]): string | null {
  if (photos.length === 0) return 'Add at least one photo.';
  if (photos.length > INTAKE_LIMITS.maxPhotos) return `Use up to ${INTAKE_LIMITS.maxPhotos} photos.`;
  if (photos.some((p) => !(INTAKE_LIMITS.acceptedMime as readonly string[]).includes(p.type))) {
    return 'Use JPG, PNG or WebP photos. If your phone saved them as HEIC, export them as JPG first.';
  }
  if (photos.some((p) => p.size > INTAKE_LIMITS.maxBytes)) return 'Each photo needs to be under 10 MB.';
  return null;
}

/**
 * Whether a chip shows "check this" (spec: Confidence shows on each chip).
 * Medium and low always; `approx_size` whatever its confidence; every chip
 * when the decision-rule switch is on. A chip the seller edited never does.
 */
export function needsCheck(field: Pick<IntakeField, 'key' | 'confidence'>, checkAll = false): boolean {
  return checkAll || field.key === 'approx_size' || field.confidence !== 'high';
}

/** Words that tie an `unclear` item to a field. The first field that matches wins. */
const FIELD_WORDS: [FieldKey, RegExp][] = [
  ['materials', /\b(materials?|made (of|from)|fabric|metal|wood|plastic|acrylic|resin|glass|ceramic|silver|steel|gold|brass|leather|cotton|linen|wool|paper)\b/i],
  ['color', /\b(colou?rs?|shade|hue)\b/i],
  ['approx_size', /\b(size|sized|dimensions?|how (big|large|small)|scale|width|height|length|inches|cm)\b/i],
  ['visible_text', /\b(text|label|wording|writing|lettering|says|reads)\b/i],
  ['quantity_in_photo', /\b(quantity|how many|count|number of)\b/i],
  ['style', /\b(style|styled)\b/i],
  ['product_type', /\b(product( type)?|what (it|this) is|what kind)\b/i],
];

/** The field an `unclear` item names, or null when it names none. */
export function fieldForUnclear(item: string): FieldKey | null {
  for (const [key, words] of FIELD_WORDS) if (words.test(item)) return key;
  return null;
}

/**
 * Place the reading's `unclear` items (spec: Unclear items and photo issues are
 * placed): an item naming a field goes on that field's evidence line, the
 * rest on one "I couldn't tell:" line.
 */
export function placeUnclear(unclear: string[]): { byField: Partial<Record<FieldKey, string[]>>; general: string[] } {
  const byField: Partial<Record<FieldKey, string[]>> = {};
  const general: string[] = [];
  for (const item of unclear) {
    const text = item.trim();
    if (!text) continue;
    const key = fieldForUnclear(text);
    if (key) (byField[key] ??= []).push(text);
    else general.push(text);
  }
  return { byField, general };
}

/** One empty value per field, for manual entry. */
export function emptyValues(): Record<FieldKey, string> {
  return Object.fromEntries(FIELD_KEYS.map((k) => [k, ''])) as Record<FieldKey, string>;
}

/** A value as the seller left it: trimmed, empty means null. */
export function cleanValue(value: string | null | undefined): string | null {
  const v = (value ?? '').trim();
  return v ? v.slice(0, 200) : null;
}
