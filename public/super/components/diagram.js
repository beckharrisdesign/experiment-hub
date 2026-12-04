/*
 * ::diagram — figures drawn in HTML/CSS (no images). The words and the
 * structure come from Notion, as bullets under the marker; this file only
 * draws them. The start of a small diagramming system: each `kind` is a
 * renderer here.
 *
 * Notion source (kind `lanes`, the only one so far):
 *
 *   ::diagram mvds-design-loop          ← a name for the figure; not shown
 *   • Title | Where the first Figma round happens
 *   • Caption | experiment-hub-lite schema · PR #489 · 2026-09-17
 *   • Axis | proposal.md | specs/ | design.md | tasks.md
 *   • Before | first round arrives two artifacts late      ← a lane: name | subtitle
 *       ◦ proposal.md | Scope written before anyone has seen the thing
 *       ◦ design.md (Figma round) | 01 As-is | 02 Proposed — first round lands HERE
 *       ◦ Loop | design.md → proposal.md | re-author the proposal ×4
 *   • After | the round makes the scope arguable
 *       ◦ proposal.md (Figma round) | + 01 As-is | Note: Create the change's …
 *
 *   A stop: an axis position, then its lines. "(…)" after the position makes
 *   it the figure's one highlighted stop; the words in the brackets are what
 *   a screen reader hears. A field starting "Note:" is the stop's note.
 *   "Loop | from → to | label" draws a dashed loop between two positions.
 *   Without a Title bullet, the marker's own text is the title.
 *
 * If the bullets don't describe a figure (no Axis, no lanes) the Notion text
 * is left as it is (and reported in bhdComponents.report()).
 *
 * Shared rules, for every kind:
 *   - Text that hangs under a dot or a number starts at its centre.
 *   - Numbers and connecting lines only for a true sequence.
 *   - One accent per figure: mint (#a3dadf) marks the thing the figure is
 *     about, and nothing else.
 *   - Layout responds to the figure's own width (container queries in
 *     diagram.css). At 52rem and narrower, tracks run top to bottom.
 */

/** @typedef {{ round?: string, lines?: string[], note?: string }} Stop  round: its screen-reader label */
/** @typedef {{ from: string, to: string, label: string }} Arc */
/** @typedef {{ title: string, subtitle?: string, stops: Record<string, Stop>, arcs?: Arc[] }} Lane */
/** @typedef {{ kind: 'lanes', title: string, meta?: string, axis: string[], lanes: Lane[] }} LanesDiagram */
/** @typedef {import('./loader.js').Item} Item */

const key = (s) => s.trim().toLowerCase();
const NOTE = /^note:\s*/i;
const ARROW = /\s*(?:→|->|⟶|\bto\b)\s*/;
const ROUND = /^(.*?)\s*\(([^)]+)\)\s*$/;

/**
 * A lanes diagram from the bullets under the marker.
 * @param {Item[]} items
 * @param {string} fallbackTitle  the marker's text
 * @returns {LanesDiagram}
 */
export function fromItems(items, fallbackTitle = '') {
  /** @type {LanesDiagram} */
  const d = { kind: 'lanes', title: '', axis: [], lanes: [] };
  for (const item of items) {
    const [head = '', ...rest] = item.fields;
    const k = key(head);
    if (k === 'title') d.title = rest.join(' | ');
    else if (k === 'caption' || k === 'meta') d.meta = rest.join(' | ');
    else if (k === 'axis') d.axis = rest;
    else d.lanes.push(lane(head, rest, item.children ?? []));
  }
  if (!d.title) d.title = fallbackTitle;
  return d;
}

/** @param {string} title @param {string[]} rest @param {Item[]} children @returns {Lane} */
function lane(title, rest, children) {
  /** @type {Lane} */
  const l = { title, stops: {}, arcs: [] };
  if (rest.length) l.subtitle = rest.join(' | ');
  for (const child of children) {
    const [head = '', ...fields] = child.fields;
    if (key(head) === 'loop') {
      const [from, to] = (fields[0] ?? '').split(ARROW).map((x) => x.trim());
      if (from && to) l.arcs.push({ from, to, label: fields.slice(1).join(' | ') });
      continue;
    }
    const m = head.match(ROUND);
    const name = (m ? m[1] : head).trim();
    /** @type {Stop} */
    const stop = {};
    if (m) stop.round = m[2].trim();
    const lines = [];
    for (const f of fields) {
      if (NOTE.test(f)) stop.note = f.replace(NOTE, '');
      else lines.push(f);
    }
    // A note written as its own bullet under the stop.
    for (const g of child.children ?? []) if (NOTE.test(g.raw)) stop.note = g.raw.replace(NOTE, '');
    if (lines.length) stop.lines = lines;
    l.stops[name] = stop;
  }
  if (!l.arcs.length) delete l.arcs;
  return l;
}

function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
}

/**
 * A lanes diagram: an axis named once, then one lane per row.
 * @param {LanesDiagram} d
 */
export function lanes(d) {
  const n = d.axis.length;
  const fig = el('div', 'lanes');
  fig.style.setProperty('--n', String(n));

  const axis = el('ol', 'axis');
  axis.setAttribute('aria-hidden', 'true'); // each stop names its position for screen readers
  for (const name of d.axis) axis.append(el('li', 'axis__name', name));
  fig.append(axis);

  for (const lane of d.lanes) {
    const row = el('section', 'lane');
    const head = el('div', 'lane__head');
    head.append(el('h4', 'lane__title', lane.title));
    if (lane.subtitle) head.append(el('p', 'lane__sub', lane.subtitle));
    for (const arc of lane.arcs ?? []) head.append(el('p', 'lane__arc-label', arc.label));
    row.append(head);

    const track = el('ol', 'track');
    track.setAttribute('aria-label', lane.title);
    const line = el('span', 'track__line');
    line.setAttribute('aria-hidden', 'true');
    track.append(line);

    for (const arc of lane.arcs ?? []) {
      const a = d.axis.indexOf(arc.from);
      const b = d.axis.indexOf(arc.to);
      if (a < 0 || b < 0 || a === b) continue;
      const arcEl = el('span', 'arc');
      arcEl.setAttribute('aria-hidden', 'true');
      arcEl.style.setProperty('--lo', String(Math.min(a, b) + 1));
      arcEl.style.setProperty('--hi', String(Math.max(a, b) + 1));
      arcEl.dataset.to = b < a ? 'lo' : 'hi';
      arcEl.append(el('span', 'arc__label', arc.label));
      track.append(arcEl);
      track.classList.add('has-arc');
    }

    d.axis.forEach((name, i) => {
      const stop = lane.stops[name];
      const li = el('li', 'stop');
      li.style.setProperty('--i', String(i + 1));
      if (stop?.round) li.classList.add('is-round');
      const dot = el('span', 'stop__dot');
      dot.setAttribute('aria-hidden', 'true');
      li.append(dot);
      const body = el('div', 'stop__body');
      body.append(el('span', 'stop__axis', name));
      if (stop?.round) body.append(el('span', 'visually-hidden', ` (${stop.round})`));
      for (const t of stop?.lines ?? []) body.append(el('span', 'stop__line', t));
      if (stop?.note) body.append(el('span', 'stop__note', stop.note));
      li.append(body);
      if (!stop) li.classList.add('is-empty');
      track.append(li);
    });
    row.append(track);
    fig.append(row);
  }
  return fig;
}

const KINDS = { lanes };

/**
 * @param {Element} _source
 * @param {{ title: string, items?: Item[], css: string }} opts
 *   title: the marker's text; items: the bullets under it
 */
export function render(_source, opts) {
  const d = fromItems(opts.items ?? [], opts.title.trim());
  if (!d.axis.length || !d.lanes.length) throw new Error(`diagram "${opts.title.trim()}" has no Axis or no lanes`);
  // <figure> cannot host a shadow root; a div with the figure role can.
  const host = el('div', 'bhd-component bhd-diagram');
  host.setAttribute('role', 'figure');
  host.setAttribute('aria-label', d.title);
  const root = host.attachShadow({ mode: 'open' });
  if (opts.css) root.append(el('style', null, opts.css));
  const panel = el('div', 'panel');
  const header = el('div', 'header');
  if (d.title) header.append(el('p', 'title', d.title));
  if (d.meta) header.append(el('p', 'meta', d.meta));
  panel.append(header, KINDS[d.kind](d));
  root.append(panel);
  return host;
}
