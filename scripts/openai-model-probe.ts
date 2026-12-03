/**
 * Old model vs replacement, on stored real inputs (OpenAI's 2026-12-11 gpt-5 shutdown).
 *
 * Replays the requests the hub really sends — same prompts, same request builders — with only
 * the `model` swapped, and records what each answer was, what it cost, and how long it took:
 *
 *   - ESP comps read: three stored sold-comps lookups (esp_comps), 3 runs per model, since the
 *     read model was picked for giving the same answer run after run (design D22).
 *   - ESP comps query: the stored item subjects, 2 runs per model.
 *   - ESP walkthrough: one stored sale's photos (esp-photos bucket), 1 run per model.
 *   - PDF suggest: one made-up bill, text path, 2 runs per model.
 *   - ELK composer: the two committed listing fixtures, 1 run per model.
 *
 * Writes the full answers to the JSON path given (keep it out of the repo: it holds sale
 * contents) and prints only a summary. Spends real money, about 50¢ at the prices in config.ts.
 *
 * Run through scripts/run-openai-model-probe.sh from Katy's terminal (vault keys).
 */
import { writeFileSync } from "node:fs";
import sharp from "sharp";
import { createClient } from "@supabase/supabase-js";
import { openAITextBody } from "@/lib/estate-sale-planner/comps/text";
import { READ_PROMPT, ReadSchema, readUserText } from "@/lib/estate-sale-planner/comps/read";
import { QUERY_PROMPT, QuerySchema, queryUserText, type QueryInput } from "@/lib/estate-sale-planner/comps/query";
import type { SoldListing } from "@/lib/estate-sale-planner/comps/provider";
import { OPENAI_URL, openAIRequest } from "@/lib/estate-sale-planner/vision/openai";
import { parseFlagResponse } from "@/lib/estate-sale-planner/flag";
import { modelCents } from "@/lib/estate-sale-planner/costs";
import { PHOTO_BUDGET } from "@/lib/estate-sale-planner/config";
import { OPENAI_RESPONSES_URL, SYSTEM_MESSAGE, buildInstructions, buildPrompt, parseSuggestions, suggestRequest } from "@/lib/pdf-suggest";
import { loadTaxonomy } from "@/lib/pdf-taxonomy";
import { OpenAIComposer, validateKitText } from "@/lib/etsy-listing-kit/composer";
import { buildBrief, type BriefInput } from "@/lib/etsy-listing-kit/brief";
import keychain from "@/lib/etsy-listing-kit/fixtures/keychain-4522917501.json";
import floral from "@/lib/etsy-listing-kit/fixtures/floral-4465357735.json";

const PAIRS = {
  big: ["gpt-5", "gpt-6.2-sol"],
  small: ["gpt-5-nano", "gpt-6-luna"],
  composer: ["gpt-4o-mini", "gpt-6-luna"],
} as const;

const SALE_ID = process.argv[3] || "esp_mvu2gvke_o7bmuv";
const OUT = process.argv[2] ?? "openai-model-probe.json";
/** PROBE_ONLY=pdf (or read, query, vision, composer) reruns one section. */
const ONLY = process.env.PROBE_ONLY;
const run = (section: string) => !ONLY || ONLY === section;
/** Fixed caps, so the spend stays near the estimate however many lookups get stored. */
const MAX_READ_CASES = 3;
const MAX_QUERY_CASES = 7;
const key = process.env.OPENAI_API_KEY!;
const db = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });

interface Call { ok: boolean; status?: number; error?: string; model?: string; ms: number; inTok: number; outTok: number; cents: number; json?: unknown }

async function post(url: string, body: unknown): Promise<Call> {
  const t = Date.now();
  try {
    const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${key}` }, body: JSON.stringify(body) });
    const ms = Date.now() - t;
    if (!r.ok) return { ok: false, status: r.status, error: (await r.text()).slice(0, 400), ms, inTok: 0, outTok: 0, cents: 0 };
    const json = (await r.json()) as { model?: string; usage?: Record<string, number> };
    const inTok = json.usage?.prompt_tokens ?? json.usage?.input_tokens ?? 0;
    const outTok = json.usage?.completion_tokens ?? json.usage?.output_tokens ?? 0;
    return { ok: true, model: json.model, ms, inTok, outTok, cents: modelCents(json.model ?? (body as { model: string }).model, inTok, outTok), json };
  } catch (e) {
    return { ok: false, error: String(e), ms: Date.now() - t, inTok: 0, outTok: 0, cents: 0 };
  }
}

const chatContent = (c: Call) => JSON.parse(((c.json as { choices?: { message?: { content?: string } }[] })?.choices?.[0]?.message?.content) ?? "null");
const strip = ({ json: _json, ...rest }: Call) => rest;

function subjectToItem(subject: string): QueryInput {
  const [name, mark, lot] = subject.split("|");
  return { name, markReading: mark || null, lotCount: Number(lot) > 1 ? Number(lot) : undefined };
}

async function main() {
  const out: Record<string, unknown> = { ranAt: new Date().toISOString(), pairs: PAIRS };

  // ── ESP comps read ──
  const readCases: { subject: string; runs: Record<string, unknown[]>; [k: string]: unknown }[] = [];
  if (run("read")) {
  const { data: reads, error: readErr } = await db.from("esp_comps_reads").select("subject, query, query_norm, comps_fetched_at, matches, reason, model").not("model", "is", null).order("read_at", { ascending: false }).limit(20);
  if (readErr) throw readErr;
  for (const r of reads ?? []) {
    if (readCases.length >= MAX_READ_CASES) break;
    const { data: comps } = await db.from("esp_comps").select("results, result_count").eq("query_norm", r.query_norm).eq("fetched_at", r.comps_fetched_at).maybeSingle();
    if (!comps || (comps.result_count ?? 0) < 15) continue;
    const listings = (comps.results as SoldListing[]).slice(0, 50);
    const item = subjectToItem(r.subject);
    const runs: Record<string, unknown[]> = {};
    for (const model of PAIRS.big) {
      runs[model] = [];
      for (let i = 0; i < 3; i++) {
        const body = { ...openAITextBody({ system: READ_PROMPT, user: readUserText(item, listings), schema: ReadSchema, name: "comps_read", step: "read" }), model };
        const c = await post(OPENAI_URL, body);
        const data = c.ok ? chatContent(c) : null;
        runs[model].push({ ...strip(c), matches: data?.matches, reason: data?.reason, kept: (data?.matches ?? []).map((n: number) => listings[n]?.title) });
      }
    }
    readCases.push({ subject: r.subject, query: r.query, listings: listings.length, stored: { model: r.model, matches: r.matches, reason: r.reason }, runs });
  }
  }
  out.read = readCases;

  // ── ESP comps query ──
  const queryCases: { subject: string; runs: Record<string, unknown[]>; [k: string]: unknown }[] = [];
  if (run("query")) {
  const { data: subjects } = await db.from("esp_comps_reads").select("subject, query").order("read_at", { ascending: false }).limit(MAX_QUERY_CASES);
  for (const s of subjects ?? []) {
    const item = subjectToItem(s.subject);
    const runs: Record<string, unknown[]> = {};
    for (const model of PAIRS.small) {
      runs[model] = [];
      for (let i = 0; i < 2; i++) {
        const body = { ...openAITextBody({ system: QUERY_PROMPT, user: queryUserText(item), schema: QuerySchema, name: "comps_query", step: "query" }), model };
        const c = await post(OPENAI_URL, body);
        runs[model].push({ ...strip(c), answer: c.ok ? chatContent(c) : null });
      }
    }
    queryCases.push({ subject: s.subject, storedQuery: s.query, runs });
  }
  }
  out.query = queryCases;

  // ── ESP walkthrough ──
  const vision: Record<string, unknown> = { sale: SALE_ID };
  if (run("vision")) {
  const { data: photos } = await db.from("esp_sale_photos").select("path").eq("sale_id", SALE_ID).order("key");
  const frames = [];
  for (const [i, p] of (photos ?? []).entries()) {
    const { data: blob, error } = await db.storage.from("esp-photos").download(p.path);
    if (error || !blob) continue;
    const jpg = await sharp(Buffer.from(await blob.arrayBuffer()))
      .resize({ width: PHOTO_BUDGET.maxEdgePx, height: PHOTO_BUDGET.maxEdgePx, fit: "inside" })
      .jpeg({ quality: Math.round(PHOTO_BUDGET.jpegQuality * 100) })
      .toBuffer();
    frames.push({ data: jpg.toString("base64"), at: i });
  }
  vision.frames = frames.length;
  for (const model of PAIRS.big) {
    const c = await post(OPENAI_URL, { ...openAIRequest(frames), model });
    const parsed = c.ok ? parseFlagResponse(chatContent(c)) : null;
    vision[model] = { ...strip(c), parsed: !!parsed, items: parsed?.items.map(({ name, flagged, band, confidence, frame }) => ({ name, flagged, band, confidence, frame })) };
  }
  }
  out.vision = vision;

  // ── PDF suggest (made-up document; the real ones are Katy's own files) ──
  const pdf: Record<string, unknown[]> = {};
  if (run("pdf")) {
  // The real instructions when Notion is reachable (the taxonomy names the allowed keywords).
  const instructions = process.env.NOTION_TOKEN ? buildInstructions(await loadTaxonomy()) : SYSTEM_MESSAGE;
  out.pdfInstructions = process.env.NOTION_TOKEN ? "taxonomy" : "system message only";
  const look = await sharp({ create: { width: 200, height: 260, channels: 3, background: "#ffffff" } }).jpeg().toBuffer();
  const text = "CITY OF SPRINGFIELD WATER UTILITY\nStatement date: October 14, 2026\nAccount 55-0192-33\nService address: 12 Elm St\nWater usage 4,200 gal  $38.12\nSewer  $41.07\nStormwater fee  $6.50\nTotal due by November 5, 2026: $85.69";
  const pdfInput = { filename: "2026-10-14 water bill.pdf", title: null, subject: null, keywords: [] };
  for (const model of PAIRS.big) {
    pdf[model] = [];
    for (let i = 0; i < 2; i++) {
      const c = await post(OPENAI_RESPONSES_URL, { ...suggestRequest({ text, look: new Uint8Array(look) }, pdfInput.filename, instructions, buildPrompt(pdfInput)), model });
      let suggestions: unknown = null;
      try { suggestions = c.ok ? parseSuggestions(c.json) : null; } catch (e) { suggestions = { error: String(e) }; }
      pdf[model].push({ ...strip(c), suggestions });
    }
  }
  }
  out.pdf = pdf;

  // ── ELK composer ──
  const composer: Record<string, unknown[]> = {};
  if (run("composer")) {
  for (const model of PAIRS.composer) {
    composer[model] = [];
    for (const [name, fx] of [["keychain", keychain], ["floral", floral]] as const) {
      const input = { brief: buildBrief(fx as unknown as BriefInput), photos: Array.from({ length: 5 }, (_, i) => ({ rank: i + 1, context: "" })) };
      const t = Date.now();
      try {
        const text = await new OpenAIComposer(key, model).compose(input);
        composer[model].push({ fixture: name, ok: true, ms: Date.now() - t, problems: validateKitText(text, 5), text });
      } catch (e) {
        composer[model].push({ fixture: name, ok: false, ms: Date.now() - t, error: String(e) });
      }
    }
  }
  }
  out.composer = composer;

  writeFileSync(OUT, JSON.stringify(out, null, 2));

  // ── Summary (no sale contents) ──
  type Run = { ok: boolean; ms: number; cents: number; error?: string; status?: number };
  const sum = (label: string, runs: Run[]) => {
    if (!runs.length || !runs[0]) return;
    const ok = runs.filter((r) => r.ok);
    const avg = (f: (r: Run) => number) => (ok.length ? ok.reduce((a, r) => a + f(r), 0) / ok.length : 0);
    console.log(`${label.padEnd(34)} ok ${ok.length}/${runs.length}  avg ${avg((r) => r.cents).toFixed(3)}¢  ${Math.round(avg((r) => r.ms))}ms${runs.find((r) => !r.ok) ? `  first error: ${runs.find((r) => !r.ok)?.status ?? ""} ${runs.find((r) => !r.ok)?.error?.slice(0, 160)}` : ""}`);
  };
  for (const model of PAIRS.big) sum(`read ${model}`, readCases.flatMap((c) => c.runs[model] as Run[]));
  for (const model of PAIRS.small) sum(`query ${model}`, queryCases.flatMap((c) => c.runs[model] as Run[]));
  for (const model of PAIRS.big) sum(`vision ${model}`, [vision[model] as Run]);
  for (const model of PAIRS.big) sum(`pdf ${model}`, pdf[model] as Run[]);
  console.log(`wrote ${OUT}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
