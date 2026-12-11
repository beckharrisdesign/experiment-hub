/**
 * The listing copilot's intake step: the founder's prompt, the model call and
 * the shape check (openspec/changes/elk-listing-copilot, design decisions 2–6).
 *
 * The call goes through the hub's OpenRouter client, so its cost lands in
 * `openrouter_calls` under `etsy-listing-kit`. Nothing here throws: every
 * outcome is a reading or one of the failure codes.
 */
import 'server-only';
import { createHash } from 'node:crypto';
import { z } from 'zod';
import { openRouterChat, type OpenRouterDeps, type OpenRouterContentPart } from '../openrouter';
import { EXPERIMENT_ID } from './config';
import {
  CONFIDENCES,
  FIELD_KEYS,
  SUMMARY_PREFIXES,
  type FailureCode,
  type Reading,
} from './intake-shared';

/** The founder's intake prompt (2026-12-10), verbatim. Never edit it in place: a revision is a new prompt_version. */
export const INTAKE_PROMPT = `You are the intake step of a listing copilot for Etsy sellers.

TASK
Look at the product photo(s) and describe only what is visible, so the
seller can confirm or correct it before any listing copy is written.

RULES
1. Report only what you can see. Never infer materials, scent, size,
   brand, origin, or how it was made unless it is legible in the image
   (for example, text on a label).
2. For each field, give a value, a confidence of "high", "medium" or
   "low", and the visible evidence in under 12 words.
3. If you cannot tell, set value to null and confidence to "low".
   Do not guess to fill a field.
4. Do not write titles, tags, descriptions, or marketing language.
5. Do not make health, safety, or performance claims.
6. If the image is unusable (blurry, multiple unrelated products,
   no product visible), set status to "needs_new_photo" and say why in
   one sentence.

INPUT
- images: {{image_urls}}
- seller_notes: {{seller_notes_or_empty}}
- shop_context: {{shop_category_or_empty}}

OUTPUT
Return only this JSON:
{
  "status": "ok" | "needs_new_photo",
  "summary_sentence": "<one plain sentence starting 'Here's what I see:'>",
  "fields": [
    {
      "key": "product_type" | "materials" | "color" | "approx_size"
             | "style" | "visible_text" | "quantity_in_photo",
      "value": <string | null>,
      "confidence": "high" | "medium" | "low",
      "evidence": "<short visible cue>"
    }
  ],
  "unclear": ["<anything the seller should clarify>"],
  "photo_issues": ["<only if relevant>"]
}`;

/** Short hash of the prompt text, stored on every intake (decision 4). */
export const PROMPT_VERSION = createHash('sha256').update(INTAKE_PROMPT).digest('hex').slice(0, 12);

/**
 * The model, until the honesty run picks one (decision 3). Both candidates
 * were checked against OpenRouter's model list on 2026-12-11; `ELK_COPILOT_MODEL`
 * overrides the default without a commit.
 */
export const INTAKE_MODEL_CANDIDATES = ['openai/gpt-6-luna', 'anthropic/claude-haiku-5.5'] as const;
export function intakeModel(env: Record<string, string | undefined> = process.env): string {
  return env.ELK_COPILOT_MODEL?.trim() || INTAKE_MODEL_CANDIDATES[0];
}

/** The decision-rule switch (design decision 12): "check this" on every chip. */
export const checkAllOn = (env: Record<string, string | undefined> = process.env) => env.ELK_COPILOT_CHECK_ALL === '1';

/** No answer within this long is a `timeout` (decision 6). */
export const INTAKE_TIMEOUT_MS = 45_000;

/** The founder's JSON, strict: no extra keys anywhere (decision 5). */
export const replySchema = z
  .object({
    status: z.enum(['ok', 'needs_new_photo']),
    summary_sentence: z.string(),
    fields: z.array(
      z
        .object({
          key: z.enum(FIELD_KEYS),
          value: z.string().nullable(),
          confidence: z.enum(CONFIDENCES),
          evidence: z.string(),
        })
        .strict(),
    ),
    unclear: z.array(z.string()),
    photo_issues: z.array(z.string()),
  })
  .strict();
export type IntakeReply = z.infer<typeof replySchema>;

export type ParsedReply =
  | { ok: true; reply: IntakeReply; reading: Reading }
  | { ok: false; code: 'unusable_photo'; reply: IntakeReply; reason: string }
  | { ok: false; code: 'bad_shape' | 'bad_summary'; reply?: IntakeReply; detail: string };

/** A reply wrapped in one Markdown code fence is still the JSON the prompt asked for. */
function unfence(text: string): string {
  const t = text.trim();
  const fenced = /^```(?:json)?\s*\n([\s\S]*?)\n?```$/i.exec(t);
  return fenced ? fenced[1] : t;
}

/** The shape check (decision 5). Exported so the tests can run it without a model. */
export function parseReply(text: string): ParsedReply {
  let json: unknown;
  try {
    json = JSON.parse(unfence(text));
  } catch {
    return { ok: false, code: 'bad_shape', detail: 'the reply was not JSON' };
  }
  const parsed = replySchema.safeParse(json);
  if (!parsed.success) return { ok: false, code: 'bad_shape', detail: parsed.error.message.slice(0, 300) };
  const reply = parsed.data;

  if (reply.status === 'needs_new_photo') {
    // The prompt asks for a one-sentence reason but has no field for it (open question 3).
    const reason = reply.photo_issues.find((s) => s.trim())?.trim() || reply.summary_sentence.trim();
    return { ok: false, code: 'unusable_photo', reply, reason };
  }

  const keys = reply.fields.map((f) => f.key);
  const missing = FIELD_KEYS.filter((k) => !keys.includes(k));
  const repeated = FIELD_KEYS.filter((k) => keys.filter((x) => x === k).length > 1);
  if (missing.length || repeated.length) {
    return {
      ok: false,
      code: 'bad_shape',
      reply,
      detail: [missing.length && `missing ${missing.join(', ')}`, repeated.length && `repeated ${repeated.join(', ')}`]
        .filter(Boolean)
        .join('; '),
    };
  }

  const summary = reply.summary_sentence.trim();
  if (!SUMMARY_PREFIXES.some((p) => summary.startsWith(p))) {
    return { ok: false, code: 'bad_summary', reply, detail: `summary starts "${summary.slice(0, 40)}"` };
  }

  // Shown in the prompt's order, whatever order the model used.
  const fields = FIELD_KEYS.map((key) => {
    const f = reply.fields.find((x) => x.key === key)!;
    const value = f.value?.trim() ? f.value.trim() : null;
    return { key, value, confidence: f.confidence, evidence: f.evidence.trim() };
  });
  return {
    ok: true,
    reply,
    reading: {
      summary,
      fields,
      unclear: reply.unclear.map((s) => s.trim()).filter(Boolean),
      photoIssues: reply.photo_issues.map((s) => s.trim()).filter(Boolean),
    },
  };
}

/** The prompt with its INPUT filled in (decision 4): photos by number, never by URL. */
export function filledPrompt(photoCount: number, sellerNotes = '', shopContext = ''): string {
  const names = Array.from({ length: photoCount }, (_, i) => `photo ${i + 1}`).join(', ');
  return INTAKE_PROMPT.replace('{{image_urls}}', names)
    .replace('{{seller_notes_or_empty}}', sellerNotes)
    .replace('{{shop_category_or_empty}}', shopContext);
}

export interface IntakeInput {
  /** Downscaled JPEGs, in the seller's order. */
  photos: Buffer[];
  sellerNotes?: string;
  shopContext?: string;
  model?: string;
}

export type IntakeOutcome =
  | { ok: true; reading: Reading; reply: IntakeReply; model: string; costUsd: number | null }
  | {
      ok: false;
      code: FailureCode;
      /** The model's reason, for `unusable_photo`. */
      reason?: string;
      detail: string;
      reply?: IntakeReply;
      /** Set when a model call was made. */
      model?: string;
    };

const REFUSAL = /moderat|flagged|refus|content.?(filter|policy)|safety|not allowed/i;
const TIMEOUT = /timeout|timed out|aborted/i;

/** Read a photo set. Never throws. */
export async function readIntake(input: IntakeInput, deps: OpenRouterDeps = {}): Promise<IntakeOutcome> {
  const env = deps.env ?? process.env;
  const model = input.model ?? intakeModel(env);
  const content: OpenRouterContentPart[] = [];
  input.photos.forEach((photo, i) => {
    content.push({ type: 'text', text: `photo ${i + 1}` });
    content.push({ type: 'image_url', image_url: { url: `data:image/jpeg;base64,${photo.toString('base64')}` } });
  });

  const result = await openRouterChat(
    {
      experiment: EXPERIMENT_ID,
      model,
      messages: [
        { role: 'system', content: filledPrompt(input.photos.length, input.sellerNotes, input.shopContext) },
        { role: 'user', content },
      ],
      temperature: 0,
      maxTokens: 1200,
      timeoutMs: INTAKE_TIMEOUT_MS,
    },
    deps,
  );

  if (!result.ok) {
    if (result.reason === 'not-configured') return { ok: false, code: 'not_configured', detail: result.message };
    const code: FailureCode =
      result.status === 403 && result.reason !== 'out-of-credit'
        ? 'refused'
        : REFUSAL.test(result.message)
          ? 'refused'
          : result.reason === 'error' && !result.status && TIMEOUT.test(result.message)
            ? 'timeout'
            : 'provider_error';
    return { ok: false, code, detail: `${result.reason}: ${result.message}`, model };
  }

  const parsed = parseReply(result.text);
  if (parsed.ok) return { ok: true, reading: parsed.reading, reply: parsed.reply, model: result.model, costUsd: result.costUsd };
  if (parsed.code === 'unusable_photo') {
    return { ok: false, code: 'unusable_photo', reason: parsed.reason, detail: parsed.reason, reply: parsed.reply, model: result.model };
  }
  return { ok: false, code: parsed.code, detail: parsed.detail, reply: parsed.reply, model: result.model };
}
