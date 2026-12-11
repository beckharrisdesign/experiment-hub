'use client';

import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import styles from './copilot.module.css';
import {
  CHIP_LABELS,
  needsCheck,
  placeUnclear,
  type FieldKey,
  type IntakeField,
  type Reading,
} from '../../../lib/etsy-listing-kit/intake-shared';

export type Values = Record<FieldKey, string | null>;

/** The model's values, as the card starts. */
export const initialValues = (reading: Reading): Values =>
  Object.fromEntries(reading.fields.map((f) => [f.key, f.value])) as Values;

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const withStop = (s: string) => (/[.!?]$/.test(s) ? s : `${s}.`);

interface ChipProps {
  field: IntakeField;
  value: string | null;
  edited: boolean;
  checkAll: boolean;
  editing: boolean;
  readOnly: boolean;
  extra: string[];
  onStart: () => void;
  onCommit: (value: string) => void;
  onCancel: () => void;
}

/** One field: a button that turns into a text input in place (design decision 11). */
function Chip({ field, value, edited, checkAll, editing, readOnly, extra, onStart, onCommit, onCancel }: ChipProps) {
  const label = CHIP_LABELS[field.key];
  const evidenceId = `evidence-${field.key}`;
  const empty = value === null;
  const check = !edited && !empty && needsCheck(field, checkAll);
  const [draft, setDraft] = useState(value ?? '');
  const input = useRef<HTMLInputElement>(null);
  const done = useRef(false);

  useEffect(() => {
    if (editing) {
      setDraft(value ?? '');
      done.current = false;
      input.current?.focus();
      input.current?.select();
    }
    // Only when an edit starts: the draft is the seller's while it runs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editing]);

  const evidence = edited
    ? field.value === null
      ? 'you added this'
      : `you changed this · I read “${field.value}” (${field.confidence})`
    : [field.confidence, field.evidence, ...extra].filter(Boolean).join(' · ');

  const name = `${cap(label)}: ${empty ? 'not read, add a value' : value}, ${edited ? 'changed by you' : `${field.confidence} confidence`}${check ? ', check this' : ''}`;

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      done.current = true;
      onCommit(draft);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      done.current = true;
      onCancel();
    }
  };

  return (
    <li className={styles.field}>
      {editing ? (
        <span className={`${styles.chip} ${styles.chipEditing}`}>
          <label className={styles.chipLabel} htmlFor={`input-${field.key}`}>
            {label}
          </label>
          <input
            id={`input-${field.key}`}
            ref={input}
            className={styles.chipInput}
            value={draft}
            size={Math.max(6, draft.length + 1)}
            aria-describedby={evidenceId}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={onKeyDown}
            onBlur={() => {
              if (!done.current) onCommit(draft);
            }}
          />
          <span className={styles.chipEditingTag} aria-hidden="true">
            Editing
          </span>
        </span>
      ) : (
        <button
          type="button"
          data-key={field.key}
          data-check={check ? 'true' : undefined}
          className={`${styles.chip} ${check ? styles.chipCheck : ''} ${empty ? styles.chipAdd : ''}`}
          aria-label={name}
          aria-describedby={evidenceId}
          disabled={readOnly}
          onClick={onStart}
        >
          <span className={styles.chipLabel}>{label}</span>
          {empty ? (
            <span className={styles.chipAddText}>+ Add</span>
          ) : (
            <span className={styles.chipValue}>{value}</span>
          )}
          {check && <span className={styles.checkTag}>check this</span>}
        </button>
      )}
      <p id={evidenceId} className={`${styles.evidence} ${edited ? styles.evidenceEdited : ''}`}>
        {evidence}
      </p>
    </li>
  );
}

export interface IntakeCardProps {
  reading: Reading;
  values: Values;
  edited: ReadonlySet<FieldKey>;
  checkAll: boolean;
  editingKey: FieldKey | null;
  readOnly: boolean;
  onStartEdit: (key: FieldKey) => void;
  onCommit: (key: FieldKey, value: string) => void;
  onCancel: () => void;
}

/** The reading: opening sentence, "Is that right?" and one chip per field. */
export function IntakeCard({ reading, values, edited, checkAll, editingKey, readOnly, onStartEdit, onCommit, onCancel }: IntakeCardProps) {
  const { byField, general } = placeUnclear(reading.unclear);
  const changed = edited.size > 0;
  return (
    <>
      <div className={`${styles.bubble} ${changed ? styles.bubbleFirst : ''}`}>
        {changed && <p className={styles.firstReading}>My first reading</p>}
        <p className={styles.summary}>{reading.summary}</p>
        {general.length > 0 && (
          <p className={styles.couldntTell}>I couldn’t tell: {withStop(general.join('; '))}</p>
        )}
        <p className={styles.isThatRight}>Is that right?</p>
      </div>
      <ul className={styles.fields} aria-label="What I read">
        {reading.fields.map((field) => (
          <Chip
            key={field.key}
            field={field}
            value={values[field.key]}
            edited={edited.has(field.key)}
            checkAll={checkAll}
            editing={editingKey === field.key}
            readOnly={readOnly}
            extra={byField[field.key] ?? []}
            onStart={() => onStartEdit(field.key)}
            onCommit={(v) => onCommit(field.key, v)}
            onCancel={onCancel}
          />
        ))}
      </ul>
    </>
  );
}

/** The chip Fix something goes to: the first still marked "check this", else the first. */
export function firstCheckKey(reading: Reading, values: Values, edited: ReadonlySet<FieldKey>, checkAll: boolean): FieldKey {
  const marked = reading.fields.find((f) => !edited.has(f.key) && values[f.key] !== null && needsCheck(f, checkAll));
  return (marked ?? reading.fields[0]).key;
}
