/**
 * Dropzone's Anthropic provider: the same instructions, schema and ask as the
 * OpenAI one (extract.ts), sent through the Anthropic SDK. A PDF goes as a
 * `document` block, images as up to 5 `image` blocks in order, pasted text as
 * a text block, and the answer is constrained to the events schema with
 * structured outputs. Anthropic's API doesn't train on inputs, and nothing
 * here stores anything.
 *
 * On a policy decline the request falls back server-side (`fallbacks:
 * "default"`), so a visitor still gets an answer from another model.
 */
import Anthropic from "@anthropic-ai/sdk";
import { anthropicHeaders } from "@/lib/anthropic-workspace";
import { askText, ExtractFailed, extractModel, ExtractUnavailable, INSTRUCTIONS, SCHEMA, type ExtractInput, type ProviderReply } from "./extract";

/** Nullable fields as anyOf, the form structured outputs documents. */
const nullableString = (description: string) => ({ anyOf: [{ type: "string" }, { type: "null" }], description });
export const ANTHROPIC_SCHEMA = {
  ...SCHEMA,
  properties: {
    events: {
      ...SCHEMA.properties.events,
      items: {
        ...SCHEMA.properties.events.items,
        properties: {
          ...SCHEMA.properties.events.items.properties,
          start: nullableString("HH:MM, 24-hour, or null"),
          end: nullableString("HH:MM, 24-hour, or null"),
        },
      },
    },
  },
};

const b64 = (bytes: Uint8Array) => Buffer.from(bytes).toString("base64");

/** The user content, exported so a test can pin its shape. */
export function anthropicContent(input: ExtractInput, today: string): Anthropic.ContentBlockParam[] {
  const ask: Anthropic.TextBlockParam = { type: "text", text: askText(input, today) };
  if (input.kind === "pdf") {
    return [{ type: "document", source: { type: "base64", media_type: "application/pdf", data: b64(input.bytes) } }, ask];
  }
  if (input.kind === "images") {
    return [
      ...input.images.map(
        (img): Anthropic.ImageBlockParam => ({ type: "image", source: { type: "base64", media_type: img.mime, data: b64(img.bytes) } }),
      ),
      ask,
    ];
  }
  return [{ type: "text", text: `Pasted text:\n\n${input.text}` }, ask];
}

export async function readWithAnthropic(input: ExtractInput, today: string, fetchImpl: typeof fetch = fetch): Promise<ProviderReply> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new ExtractUnavailable("No Anthropic key is configured");
  const client = new Anthropic({ apiKey, fetch: fetchImpl, maxRetries: 1, defaultHeaders: anthropicHeaders("dropzone") });

  let response;
  try {
    response = await client.beta.messages.create({
      model: extractModel("anthropic"),
      max_tokens: 16000,
      system: INSTRUCTIONS,
      messages: [{ role: "user", content: anthropicContent(input, today) }],
      output_config: { format: { type: "json_schema", schema: ANTHROPIC_SCHEMA } },
      betas: ["server-side-fallback-2026-07-01"],
      // The SDK's types may predate the fallbacks parameter.
      ...({ fallbacks: "default" } as Record<string, unknown>),
    } as Anthropic.Beta.MessageCreateParamsNonStreaming);
  } catch (error) {
    // Status only: an error body can quote the input.
    const status = error instanceof Anthropic.APIError ? error.status : "network";
    throw new ExtractFailed(`Anthropic refused the request (${status})`);
  }
  if (response.stop_reason === "refusal") throw new ExtractFailed("Anthropic declined this read");
  if (response.stop_reason === "max_tokens") throw new ExtractFailed("Anthropic's answer was cut off");
  const text = response.content.find((b) => b.type === "text")?.text;
  if (!text) throw new ExtractFailed("Anthropic returned no answer");
  return { text, usage: { inputTokens: response.usage.input_tokens, outputTokens: response.usage.output_tokens } };
}
