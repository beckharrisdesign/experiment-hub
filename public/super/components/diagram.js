/*
 * ::diagram — figures drawn in HTML/CSS (no images), from definitions in
 * ./diagrams.js. The start of a small diagramming system: each `kind` is a
 * renderer here, each diagram a data entry there.
 *
 * Notion source: one paragraph, `::diagram <id>`. If the id is unknown the
 * paragraph is left as it is (and reported in bhdComponents.report()).
 *
 * Shared rules, for every kind:
 *   - Text that hangs under a dot or a number starts at its centre.
 *   - Numbers and connecting lines only for a true sequence.
 *   - One accent per figure: mint (#a3dadf) marks the thing the figure is
 *     about, and nothing else.
 *   - Layout responds to the figure's own width (container queries in
 *     diagram.css). At 52rem and narrower, tracks run top to bottom.
 */

import { DIAGRAMS } from './diagrams.js';

function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
}

/**
 * A lanes diagram: an axis named once, then one lane per row.
 * @param {import('./diagrams.js').LanesDiagram} d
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
      if (stop?.round) body.append(el('span', 'visually-hidden', ' (Figma round)'));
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
 * @param {{ title: string, css: string }} opts  title: the diagram's id
 */
export function render(_source, opts) {
  const id = opts.title.trim();
  const d = DIAGRAMS[id];
  if (!d || !KINDS[d.kind]) throw new Error(`unknown diagram "${id}"`);
  // <figure> cannot host a shadow root; a div with the figure role can.
  const host = el('div', 'bhd-component bhd-diagram');
  host.setAttribute('role', 'figure');
  host.setAttribute('aria-label', d.title);
  const root = host.attachShadow({ mode: 'open' });
  if (opts.css) root.append(el('style', null, opts.css));
  const panel = el('div', 'panel');
  const header = el('div', 'header');
  header.append(el('p', 'title', d.title));
  if (d.meta) header.append(el('p', 'meta', d.meta));
  panel.append(header, KINDS[d.kind](d));
  root.append(panel);
  return host;
}
