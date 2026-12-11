/**
 * A small in-memory stand-in for the parts of the Supabase client the copilot
 * uses: insert/select/update/upsert with eq/gte/lt/not/neq filters, counts, and
 * a storage bucket. Enough to test the store without a database.
 */
type Row = Record<string, unknown>;

export interface FakeDb {
  tables: Record<string, Row[]>;
  storage: Record<string, Map<string, Buffer>>;
  client: never;
}

export function fakeSupabase(seed: Record<string, Row[]> = {}): FakeDb {
  const tables: Record<string, Row[]> = { elk_intakes: [], elk_intake_fields: [], openrouter_calls: [], ...seed };
  const storage: Record<string, Map<string, Buffer>> = {};
  let n = 0;

  function from(table: string) {
    const rows = (tables[table] ??= []);
    const filters: ((r: Row) => boolean)[] = [];
    let op: 'select' | 'insert' | 'update' | 'upsert' = 'select';
    let payload: Row | Row[] | null = null;
    let head = false;
    let single: 'single' | 'maybe' | null = null;
    let returning = false;

    const builder = {
      select(_cols?: string, opts?: { count?: string; head?: boolean }) {
        if (op !== 'select') returning = true;
        head = !!opts?.head;
        return builder;
      },
      insert(p: Row | Row[]) { op = 'insert'; payload = p; return builder; },
      update(p: Row) { op = 'update'; payload = p; return builder; },
      upsert(p: Row[]) { op = 'upsert'; payload = p; return builder; },
      eq(col: string, v: unknown) { filters.push((r) => r[col] === v); return builder; },
      neq(col: string, v: unknown) {
        filters.push((r) => (v === '{}' ? Array.isArray(r[col]) && (r[col] as unknown[]).length > 0 : r[col] !== v));
        return builder;
      },
      gte(col: string, v: string) { filters.push((r) => String(r[col]) >= v); return builder; },
      lt(col: string, v: string) { filters.push((r) => String(r[col]) < v); return builder; },
      not(col: string, _is: string, v: unknown) { filters.push((r) => r[col] !== v && r[col] !== undefined); return builder; },
      single() { single = 'single'; return builder; },
      maybeSingle() { single = 'maybe'; return builder; },
      then(resolve: (v: unknown) => unknown, reject?: (e: unknown) => unknown) {
        return Promise.resolve(run()).then(resolve, reject);
      },
    };

    function run() {
      const match = (r: Row) => filters.every((f) => f(r));
      if (op === 'insert') {
        const list = (Array.isArray(payload) ? payload : [payload]) as Row[];
        const made = list.map((p) => ({
          id: `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`,
          created_at: new Date().toISOString(),
          photo_paths: [],
          confirmed_at: null,
          model: null,
          ...p,
        }));
        rows.push(...made);
        const data = returning ? (single ? made[0] : made) : null;
        return { data, error: null };
      }
      if (op === 'update') {
        rows.filter(match).forEach((r) => Object.assign(r, payload));
        return { data: null, error: null };
      }
      if (op === 'upsert') {
        for (const p of payload as Row[]) {
          const i = rows.findIndex((r) => r.intake_id === p.intake_id && r.key === p.key);
          if (i >= 0) rows[i] = p;
          else rows.push(p);
        }
        return { data: null, error: null };
      }
      const found = rows.filter(match);
      if (head) return { count: found.length, data: null, error: null };
      if (single) return { data: found[0] ?? null, error: single === 'single' && !found[0] ? new Error('no row') : null };
      return { data: found, error: null };
    }
    return builder;
  }

  const client = {
    from,
    storage: {
      from(bucket: string) {
        const files = (storage[bucket] ??= new Map());
        return {
          async upload(path: string, body: Buffer) { files.set(path, body); return { data: { path }, error: null }; },
          async remove(paths: string[]) { paths.forEach((p) => files.delete(p)); return { data: [], error: null }; },
          async createSignedUrl(path: string) {
            return files.has(path) ? { data: { signedUrl: `https://signed.example/${path}` }, error: null } : { data: null, error: new Error('missing') };
          },
        };
      },
    },
  };
  return { tables, storage, client: client as never };
}
