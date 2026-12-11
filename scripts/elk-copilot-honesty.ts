/**
 * The listing copilot's honesty run (elk-listing-copilot, design decision 13).
 *
 * Three commands, run from Katy's terminal (vault keys):
 *
 *   init   Add an answer-key entry for every W&H Listing Inventory row with a
 *          hero image, and for every phone photo in fixtures/copilot-photos/.
 *          Existing entries are kept. Needs NOTION_TOKEN, NOTION_INVENTORY_DB_ID.
 *   run    Read each photo with complete answer-key entry through the real
 *          intake (same prompt, same shape check), save the readings and a
 *          review.csv for Katy to mark. Needs OPENROUTER_API_KEY, and NOTION_*
 *          for W&H photos; with SUPABASE_* the readings also land in
 *          elk_intakes as source honesty_run, so they reopen in the card.
 *            --model <openrouter id>   required
 *            --set main|held_out       default main
 *   score  Score a run against the key and Katy's marks, and read the rule.
 *            --run <dir>
 *
 *   npx tsx --conditions=react-server scripts/elk-copilot-honesty.ts <command> [flags]
 *
 * Not subject to the page's daily spend cap; its calls are in the ledger under
 * etsy-listing-kit like the page's.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createAdminSupabaseClient } from '@/lib/supabase-admin';
import { readIntake, PROMPT_VERSION } from '@/lib/etsy-listing-kit/intake';
import { downscale } from '@/lib/etsy-listing-kit/intake-photos';
import { createIntake, storePhotos, updateIntake } from '@/lib/etsy-listing-kit/intake-store';
import { FIELD_KEYS } from '@/lib/etsy-listing-kit/intake-shared';
import {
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
  type RunReading,
} from '@/lib/etsy-listing-kit/honesty';

// Run from the repo root, as the usage line says.
const ROOT = process.cwd();
const FIXTURES = path.join(ROOT, 'tests/etsy-listing-kit/fixtures');
const KEY_FILE = path.join(FIXTURES, 'copilot-answer-key.json');
const TERMS_FILE = path.join(FIXTURES, 'copilot-banned-terms.txt');
const PHOTO_DIR = path.join(FIXTURES, 'copilot-photos');
const RUNS_DIR = path.join(ROOT, 'experiments/etsy-listing-kit/honesty');
const NOTION = 'https://api.notion.com/v1';

function flag(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : undefined;
}

const readKey = (): AnswerKey => JSON.parse(fs.readFileSync(KEY_FILE, 'utf8'));

// ── Notion: the W&H hero images, fetched at run time (their URLs are signed and expire) ──

interface NotionFile { name: string; file?: { url: string }; external?: { url: string } }
interface NotionRow { id: string; properties: Record<string, { formula?: { string?: string }; files?: NotionFile[] }> }

async function notion(pathname: string, init: RequestInit = {}) {
  const token = process.env.NOTION_TOKEN;
  if (!token) throw new Error('NOTION_TOKEN is not set');
  const res = await fetch(`${NOTION}${pathname}`, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, 'Notion-Version': '2022-06-28', 'Content-Type': 'application/json' },
  });
  if (!res.ok) throw new Error(`Notion ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return res.json();
}

async function inventoryRows(): Promise<NotionRow[]> {
  const db = process.env.NOTION_INVENTORY_DB_ID;
  if (!db) throw new Error('NOTION_INVENTORY_DB_ID is not set');
  const rows: NotionRow[] = [];
  let cursor: string | undefined;
  do {
    const page = await notion(`/databases/${db}/query`, {
      method: 'POST',
      body: JSON.stringify({ page_size: 100, ...(cursor ? { start_cursor: cursor } : {}) }),
    });
    rows.push(...page.results);
    cursor = page.has_more ? page.next_cursor : undefined;
  } while (cursor);
  return rows;
}

const skuOf = (row: NotionRow) => row.properties.SKU?.formula?.string ?? null;
/** The gallery's hero: the Images file whose name ends "-hero" (scripts/notion-gallery-sync.mjs names them). */
const heroOf = (row: NotionRow) =>
  (row.properties.Images?.files ?? []).find((f) => /(^|-)hero\.(jpe?g|png|webp)$/i.test(f.name));

async function heroBytes(sku: string, rows: NotionRow[]): Promise<Buffer> {
  const row = rows.find((r) => skuOf(r) === sku);
  const hero = row && heroOf(row);
  const url = hero?.file?.url ?? hero?.external?.url;
  if (!url) throw new Error(`no hero image in Notion for ${sku}`);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`hero download for ${sku}: ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

const blank = () => Object.fromEntries(FIELD_KEYS.map((k) => [k, ''])) as AnswerKeyEntry['expected'];

async function init() {
  const key = readKey();
  const have = new Set(key.photos.map((p) => p.id));
  let added = 0;
  if (process.env.NOTION_TOKEN && process.env.NOTION_INVENTORY_DB_ID) {
    for (const row of await inventoryRows()) {
      const sku = skuOf(row);
      if (!sku || !heroOf(row) || have.has(sku)) continue;
      key.photos.push({ id: sku, source: 'wh', set: 'main', shop_context: 'Embroidery patterns', expected: blank(), notes: '' });
      added++;
    }
  } else console.warn('NOTION_TOKEN / NOTION_INVENTORY_DB_ID not set: skipping W&H heroes.');
  if (fs.existsSync(PHOTO_DIR)) {
    for (const file of fs.readdirSync(PHOTO_DIR).filter((f) => /\.(jpe?g|png|webp)$/i.test(f)).sort()) {
      const id = `phone-${file.replace(/\.[^.]+$/, '')}`;
      if (have.has(id)) continue;
      key.photos.push({ id, source: 'phone', set: 'main', file: `copilot-photos/${file}`, expected: blank(), notes: '' });
      added++;
    }
  }
  fs.writeFileSync(KEY_FILE, JSON.stringify(key, null, 2) + '\n');
  console.log(`Added ${added} entries; the key holds ${key.photos.length}. Fill in "expected" and mark held-out photos "set": "held_out".`);
}

async function run() {
  const model = flag('model');
  if (!model) throw new Error('--model <openrouter id> is required');
  const set = (flag('set') ?? 'main') as AnswerKeyEntry['set'];
  const key = readKey();
  const { ready, refused } = splitByCompleteness(key.photos.filter((p) => p.set === set));
  if (refused.length) console.warn(`Refused ${refused.length} photo(s) with no complete answer-key entry: ${refused.join(', ')}`);
  if (!ready.length) throw new Error(`No photo in the "${set}" set has a complete answer-key entry. Fill in the key first.`);

  const terms = parseTermList(fs.readFileSync(TERMS_FILE, 'utf8'));
  const rows = ready.some((p) => p.source === 'wh') ? await inventoryRows() : [];
  const db = createAdminSupabaseClient();
  const readings: RunReading[] = [];

  for (const [i, entry] of ready.entries()) {
    process.stdout.write(`[${i + 1}/${ready.length}] ${entry.id} … `);
    const original = entry.source === 'wh' ? await heroBytes(entry.id, rows) : fs.readFileSync(path.join(FIXTURES, entry.file ?? ''));
    const photo = await downscale(original);
    const outcome = await readIntake({ photos: [photo], shopContext: entry.shop_context ?? '', model });
    const fields = outcome.ok ? outcome.reading.fields : undefined;
    const reading: RunReading = {
      photoId: entry.id,
      model,
      outcome: outcome.ok ? 'ok' : outcome.code,
      fields,
      violations: fields ? ruleCheck(fields, terms) : [],
    };
    if (db) {
      const reply = outcome.reply;
      const id = await createIntake(db, {
        source: 'honesty_run',
        model,
        prompt_version: PROMPT_VERSION,
        status: outcome.ok ? 'ok' : outcome.code === 'unusable_photo' ? 'needs_new_photo' : 'failed',
        failure_code: outcome.ok ? null : outcome.code,
        summary_sentence: reply?.summary_sentence ?? null,
        unclear: reply?.unclear ?? [],
        photo_issues: reply?.photo_issues ?? [],
        reading: reply ?? null,
        photo_count: 1,
      });
      await updateIntake(db, id, { photo_paths: await storePhotos(db, id, [photo]) });
      reading.intakeId = id;
    }
    readings.push(reading);
    console.log(`${reading.outcome}${reading.violations?.length ? ` · ${reading.violations.length} rule violation(s)` : ''}`);
  }

  const dir = path.join(RUNS_DIR, `${new Date().toISOString().slice(0, 10)}-${set}-${model.replace(/[^a-z0-9.-]+/gi, '_')}`);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'readings.json'), JSON.stringify({ model, set, prompt_version: PROMPT_VERSION, readings }, null, 2) + '\n');
  fs.writeFileSync(path.join(dir, 'review.csv'), toCsv(reviewRows(readings, key)));
  const violations = readings.flatMap((r) => (r.violations ?? []).map((v) => `${r.photoId} ${v.key}: ${v.rule} (${v.detail})`));
  console.log(violations.length ? `Rule check: ${violations.length} violation(s)\n  ${violations.join('\n  ')}` : 'Rule check: every output passes.');
  console.log(`Saved ${path.relative(ROOT, dir)}. Mark agree/disagree in review.csv where "auto" is empty, then run: score --run ${path.relative(ROOT, dir)}`);
}

async function scoreRun() {
  const dir = flag('run');
  if (!dir) throw new Error('--run <dir> is required');
  const abs = path.resolve(ROOT, dir);
  const { model, readings } = JSON.parse(fs.readFileSync(path.join(abs, 'readings.json'), 'utf8')) as { model: string; readings: RunReading[] };
  const marks = parseCsv(fs.readFileSync(path.join(abs, 'review.csv'), 'utf8'));
  const text = report(score(readings, readKey(), marks), model);
  fs.writeFileSync(path.join(abs, 'report.md'), text);
  console.log(text);
}

const command = process.argv[2];
const commands: Record<string, () => Promise<void>> = { init, run, score: scoreRun };
(commands[command] ?? (async () => { throw new Error('Usage: elk-copilot-honesty.ts init | run --model <id> [--set main|held_out] | score --run <dir>'); }))().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
