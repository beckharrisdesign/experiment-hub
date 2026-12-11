'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import kit from '../elk.module.css';
import styles from './copilot.module.css';
import { IntakeCard, firstCheckKey, initialValues, type Values } from './intake-card';
import { track } from '../../../lib/etsy-listing-kit/analytics';
import {
  FAILURE_MESSAGES,
  FIELD_KEYS,
  FORM_LABELS,
  INTAKE_LIMITS,
  RETRYABLE,
  checkPhotos,
  emptyValues,
  type FailureCode,
  type FieldKey,
  type IntakeResponse,
  type Reading,
  type SavedIntakeResponse,
} from '../../../lib/etsy-listing-kit/intake-shared';
import { preparePhoto } from '../../../lib/etsy-listing-kit/intake-upload';
import { COPILOT_FIXTURES, fixturesAllowed } from '../../../lib/etsy-listing-kit/intake-fixtures';

const WHY = 'So you can check my reading before I write anything.';
const ACCEPT = INTAKE_LIMITS.acceptedMime.join(',');
/** Fixture photos: plain swatches, as in the Figma frames. */
const SWATCHES = ['#e8d5c8', '#dcc5b2', '#a09085'];

type Phase =
  | { kind: 'upload' }
  | { kind: 'loading' }
  | { kind: 'reading' }
  | { kind: 'failure'; code: FailureCode; message: string }
  | { kind: 'missing'; message: string };

interface Photo {
  url: string | null;
  swatch?: string;
}

export default function CopilotPage() {
  const [phase, setPhase] = useState<Phase>({ kind: 'upload' });
  const [files, setFiles] = useState<File[]>([]);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [photosDeleted, setPhotosDeleted] = useState(false);
  const [selected, setSelected] = useState(0);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [intakeId, setIntakeId] = useState<string | null>(null);
  const [reading, setReading] = useState<Reading | null>(null);
  const [checkAll, setCheckAll] = useState(false);
  const [values, setValues] = useState<Values>(() => Object.fromEntries(FIELD_KEYS.map((k) => [k, null])) as Values);
  const [edited, setEdited] = useState<Set<FieldKey>>(new Set());
  const [editingKey, setEditingKey] = useState<FieldKey | null>(null);
  const [manual, setManual] = useState<Record<FieldKey, string>>(emptyValues());
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [fixture, setFixture] = useState(false);
  const [status, setStatus] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const editedOnce = useRef<Set<FieldKey>>(new Set());

  const props = useCallback((extra: Record<string, string | number | boolean> = {}) => ({ intake_id: intakeId ?? 'none', ...extra }), [intakeId]);

  const showReading = useCallback((id: string | null, r: Reading, all: boolean, start?: Partial<Values>, confirmed = false) => {
    const startValues = { ...initialValues(r), ...start } as Values;
    setIntakeId(id);
    setReading(r);
    setCheckAll(all);
    setValues(startValues);
    setEdited(new Set(r.fields.filter((f) => startValues[f.key] !== f.value).map((f) => f.key)));
    setEditingKey(null);
    setSaved(confirmed);
    setSaveError(null);
    editedOnce.current = new Set();
    setPhase({ kind: 'reading' });
    setStatus('Your reading is ready.');
    track('copilot_reading_shown', { intake_id: id ?? 'none', reopened: start !== undefined });
  }, []);

  const showFailure = useCallback((id: string | null, code: FailureCode, message: string, start?: Partial<Record<FieldKey, string | null>>, confirmed = false) => {
    setIntakeId(id);
    setReading(null);
    setManual({ ...emptyValues(), ...Object.fromEntries(Object.entries(start ?? {}).map(([k, v]) => [k, v ?? ''])) });
    setSaved(confirmed);
    setSaveError(null);
    setPhase({ kind: 'failure', code, message });
    setStatus(message);
    track('copilot_failure_shown', { intake_id: id ?? 'none', code });
  }, []);

  // ?intake=<id> reopens a saved reading; ?fixture=<name> shows a fixture off production.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const fixtureName = params.get('fixture');
    const id = params.get('intake');
    if (fixtureName && fixturesAllowed() && COPILOT_FIXTURES[fixtureName]) {
      const f = COPILOT_FIXTURES[fixtureName];
      setFixture(true);
      if (f.kind === 'reading') {
        setPhotos(SWATCHES.slice(0, f.photoCount).map((swatch) => ({ url: null, swatch })));
        showReading(null, f.reading, f.checkAll ?? false);
      } else {
        showFailure(null, f.code, f.message ?? FAILURE_MESSAGES[f.code]);
      }
      return;
    }
    if (!id) return;
    setPhase({ kind: 'loading' });
    (async () => {
      const res = await fetch(`/etsy-listing-kit/api/intake/id/${encodeURIComponent(id)}`).catch(() => null);
      const body = (await res?.json().catch(() => null)) as (SavedIntakeResponse & { error?: string }) | null;
      if (!res?.ok || !body || body.error) {
        setPhase({ kind: 'missing', message: body?.error ?? 'I couldn’t open that reading.' });
        return;
      }
      setPhotos(body.photoUrls.map((url) => ({ url })));
      setPhotosDeleted(body.photoCount > 0 && body.photoUrls.length === 0);
      if (body.reading && body.entry !== 'manual') {
        showReading(body.intakeId, body.reading, body.checkAll, body.confirmed ? body.finalValues : {}, body.confirmed);
      } else {
        const code = body.failureCode ?? 'bad_shape';
        const message = body.status === 'manual' ? 'These details were entered by hand.' : FAILURE_MESSAGES[code];
        showFailure(body.intakeId, code, message, body.finalValues, body.confirmed);
      }
    })();
  }, [showReading, showFailure]);

  const send = useCallback(async (chosen: File[]) => {
    setPhase({ kind: 'loading' });
    setStatus('Reading your photos…');
    const form = new FormData();
    for (const f of chosen) form.append('photos', f);
    const res = await fetch('/etsy-listing-kit/api/intake', { method: 'POST', body: form }).catch(() => null);
    const body = (await res?.json().catch(() => null)) as IntakeResponse | null;
    if (!body) {
      showFailure(null, 'provider_error', FAILURE_MESSAGES.provider_error);
      return;
    }
    if ('reading' in body) showReading(body.intakeId, body.reading, body.checkAll);
    else showFailure(body.intakeId, body.failure.code, body.failure.message);
  }, [showReading, showFailure]);

  const choose = useCallback(async (list: FileList | File[] | null) => {
    const chosen = Array.from(list ?? []);
    if (!chosen.length) return;
    const refused = checkPhotos(chosen);
    if (refused) {
      setUploadError(refused);
      return;
    }
    setUploadError(null);
    setPhotosDeleted(false);
    setFixture(false);
    let prepared: File[];
    try {
      prepared = await Promise.all(chosen.map((f) => preparePhoto(f)));
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : String(err));
      return;
    }
    photos.forEach((p) => p.url?.startsWith('blob:') && URL.revokeObjectURL(p.url));
    setPhotos(prepared.map((f) => ({ url: URL.createObjectURL(f) })));
    setSelected(0);
    setFiles(prepared);
    if (window.location.search) window.history.replaceState(null, '', window.location.pathname);
    await send(prepared);
  }, [photos, send]);

  // Chips (design decision 11).
  const commit = (key: FieldKey, raw: string) => {
    if (!reading) return;
    const value = raw.trim() ? raw.trim().slice(0, 200) : null;
    const model = reading.fields.find((f) => f.key === key)!.value;
    setValues((v) => ({ ...v, [key]: value }));
    setEdited((prev) => {
      const next = new Set(prev);
      if (value === model) next.delete(key);
      else next.add(key);
      return next;
    });
    if (value !== model && !editedOnce.current.has(key)) {
      editedOnce.current.add(key);
      track('copilot_field_edited', props({ field: key }));
    }
    setEditingKey(null);
  };

  const fixSomething = () => {
    if (!reading) return;
    track('copilot_fix_something', props());
    setEditingKey(firstCheckKey(reading, values, edited, checkAll));
  };

  const save = async (entry: 'reading' | 'manual') => {
    setSaveError(null);
    if (entry === 'reading') track('copilot_looks_right', props());
    if (fixture) {
      setSaved(true);
      setStatus('Saved (fixture: nothing was sent).');
      return;
    }
    setSaving(true);
    const payload = entry === 'reading' ? values : (Object.fromEntries(FIELD_KEYS.map((k) => [k, manual[k] || null])) as Values);
    const res = await fetch('/etsy-listing-kit/api/intake/confirm', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ intakeId, entry, values: payload }),
    }).catch(() => null);
    const body = (await res?.json().catch(() => null)) as { intakeId?: string; error?: string } | null;
    setSaving(false);
    if (!res?.ok || !body?.intakeId) {
      setSaveError(body?.error ?? 'I couldn’t save that. Please try again.');
      return;
    }
    setIntakeId(body.intakeId);
    setSaved(true);
    setStatus('Your details are saved.');
  };

  const header = (
    <header className={`${kit.header} ${styles.header}`}>
      <a className={`${kit.logo} ${kit.logoLink}`} href="/etsy-listing-kit">Etsy Listing Kit</a>
      <span className={kit.headerNote}>Listing copilot</span>
    </header>
  );

  const picker = (
    <input
      ref={input}
      type="file"
      accept={ACCEPT}
      multiple
      className={kit.hiddenInput}
      onChange={(e) => {
        choose(e.target.files);
        e.target.value = '';
      }}
    />
  );

  const strip = (
    <div className={styles.photos}>
      {photosDeleted ? (
        <p className={styles.note}>Photos are deleted after 30 days, so they’re gone from this reading.</p>
      ) : (
        photos.length > 0 && (
          <>
            <div className={styles.selectedPhoto} aria-hidden="true">
              {photos[selected]?.url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={photos[selected].url!} alt="" />
              ) : (
                <span style={{ background: photos[selected]?.swatch }} />
              )}
            </div>
            <ol className={styles.strip} aria-label="Your photos">
              {photos.map((p, i) => (
                <li key={i}>
                  <button
                    type="button"
                    className={styles.thumb}
                    aria-label={`Photo ${i + 1}`}
                    aria-pressed={i === selected}
                    onClick={() => setSelected(i)}
                    style={p.swatch ? { background: p.swatch } : undefined}
                  >
                    {p.url && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={p.url} alt="" />
                    )}
                    <span className={styles.thumbNumber} aria-hidden="true">{i + 1}</span>
                  </button>
                </li>
              ))}
            </ol>
          </>
        )
      )}
      {phase.kind === 'reading' && reading && reading.photoIssues.length > 0 && (
        <p className={styles.note}>{reading.photoIssues.join(' ')}</p>
      )}
    </div>
  );

  return (
    <main className={`${kit.kit} ${styles.page}`}>
      {header}
      {picker}
      <p className={styles.srOnly} role="status" aria-live="polite">{status}</p>

      {phase.kind === 'upload' && (
        <section className={styles.upload}>
          <h1 className={styles.h1}>Show me what you’re listing</h1>
          <p className={styles.sub}>Add up to 10 photos of your product. I’ll say what I see, and you check it before I write anything.</p>
          <div
            className={`${styles.dropzone} ${dragging ? styles.dropzoneActive : ''}`}
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              choose(e.dataTransfer.files);
            }}
          >
            <p className={styles.dropTitle}>Drop photos here</p>
            <p className={styles.dropHint}>JPG · PNG · WebP · up to 10 photos</p>
            <button type="button" className={kit.button} onClick={() => input.current?.click()}>
              Choose photos
            </button>
          </div>
          {uploadError && <p className={kit.error} role="alert">{uploadError}</p>}
          <p className={styles.disclosure}>Your photos are read by an AI model and deleted after 30 days.</p>
        </section>
      )}

      {phase.kind === 'loading' && (
        <section className={styles.layout}>
          {strip}
          <div className={styles.readingCol}>
            <div className={styles.bubble}>
              <p className={styles.summary}>Looking at your photos…</p>
            </div>
          </div>
        </section>
      )}

      {phase.kind === 'missing' && (
        <section className={styles.upload}>
          <div className={styles.bubble}>
            <p className={styles.failTitle}>{phase.message}</p>
          </div>
          <a className={kit.button} href="/etsy-listing-kit/copilot">Start with new photos</a>
        </section>
      )}

      {phase.kind === 'reading' && reading && (
        <section className={styles.layout}>
          {strip}
          <div className={styles.readingCol}>
            <IntakeCard
              reading={reading}
              values={values}
              edited={edited}
              checkAll={checkAll}
              editingKey={editingKey}
              readOnly={saved}
              onStartEdit={setEditingKey}
              onCommit={commit}
              onCancel={() => setEditingKey(null)}
            />
            {saved ? (
              <p className={styles.saved} role="status">
                {fixture ? 'Saved (fixture: nothing was sent).' : 'Your details are saved.'}
              </p>
            ) : (
              <div className={styles.actions}>
                <div className={styles.actionRow}>
                  <button type="button" className={`${kit.button} ${styles.primary}`} disabled={saving} onClick={() => save('reading')}>
                    Looks right
                  </button>
                  <button type="button" className={styles.secondary} disabled={saving} onClick={fixSomething}>
                    Fix something
                  </button>
                </div>
                <p className={styles.why}>{WHY}</p>
                {saveError && <p className={kit.error} role="alert">{saveError}</p>}
              </div>
            )}
          </div>
        </section>
      )}

      {phase.kind === 'failure' && (
        <section className={styles.failure}>
          <div className={styles.bubble}>
            <p className={styles.failTitle}>{phase.message}</p>
            <p className={styles.failSub}>
              {phase.code === 'unusable_photo'
                ? 'Try other photos, or tell me about the product yourself.'
                : RETRYABLE.has(phase.code) && files.length
                  ? 'Try again, or tell me about the product yourself.'
                  : 'You can tell me about the product yourself.'}
            </p>
          </div>
          {!saved && phase.code === 'unusable_photo' && (
            <button type="button" className={kit.button} onClick={() => input.current?.click()}>
              Choose new photos
            </button>
          )}
          {!saved && phase.code !== 'unusable_photo' && RETRYABLE.has(phase.code) && files.length > 0 && (
            <button type="button" className={kit.button} onClick={() => send(files)}>
              Try again
            </button>
          )}
          {uploadError && <p className={kit.error} role="alert">{uploadError}</p>}
          <form
            className={styles.manual}
            onSubmit={(e) => {
              e.preventDefault();
              save('manual');
            }}
          >
            <h2 className={styles.manualTitle}>Enter the details yourself</h2>
            {FIELD_KEYS.map((key) => (
              <label key={key} className={styles.manualField}>
                <span>{FORM_LABELS[key]}</span>
                <input
                  className={styles.manualInput}
                  value={manual[key]}
                  maxLength={200}
                  disabled={saved}
                  onChange={(e) => setManual((m) => ({ ...m, [key]: e.target.value }))}
                />
              </label>
            ))}
            {saved ? (
              <p className={styles.saved} role="status">Your details are saved.</p>
            ) : (
              <button type="submit" className={styles.secondary} disabled={saving}>
                Save details
              </button>
            )}
            {saveError && <p className={kit.error} role="alert">{saveError}</p>}
          </form>
        </section>
      )}
    </main>
  );
}
