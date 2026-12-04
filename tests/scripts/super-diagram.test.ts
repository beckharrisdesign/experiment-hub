// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { render as renderChecklist, inline } from '../../public/super/components/checklist.js';
import { render as renderDiagram, lanes, fromItems } from '../../public/super/components/diagram.js';
import { parseItem, parseBlock, isRegistered } from '../../public/super/components/loader.js';

/**
 * ::checklist and ::diagram (components/checklist.js, diagram.js). The MVDS
 * case study's "design loop" section is the first user: six bullets become
 * a checklist, and the FigJam image becomes the mvds-design-loop figure.
 */

describe('registry', () => {
  it('knows both components', () => {
    expect(isRegistered('checklist')).toBe(true);
    expect(isRegistered('diagram')).toBe(true);
  });
});

describe('checklist', () => {
  const li = (html: string) => {
    const ul = document.createElement('ul');
    ul.innerHTML = `<li class="notion-list-item notion-semantic-string">${html}</li>`;
    return ul.firstElementChild!;
  };

  it('keeps the exact copy, bold lead-in included', () => {
    const item = parseItem(li('<strong>Frame the change.</strong> Define what it is, what it isn’t, and what success looks like.'));
    const host = renderChecklist(document.createElement('p'), { title: '', items: [item], css: '' });
    const text = host.shadowRoot!.querySelector('.text')!;
    expect(text.textContent).toBe('Frame the change. Define what it is, what it isn’t, and what success looks like.');
    expect(text.querySelector('strong')!.textContent).toBe('Frame the change.');
  });

  it('drops unknown markup and unsafe links but keeps their text', () => {
    const frag = inline(li('<span class="x">a</span> <a href="javascript:alert(1)">b</a> <em>c</em>'));
    const div = document.createElement('div');
    div.append(frag);
    expect(div.innerHTML).toBe('a <a>b</a> <em>c</em>');
  });

  it('draws a check mark per item and no numbers', () => {
    const items = ['One', 'Two', 'Three'].map((t) => parseItem(li(t)));
    const root = renderChecklist(document.createElement('p'), { title: 'Steps', items, css: '' }).shadowRoot!;
    expect(root.querySelectorAll('li .bhd-checklist__mark')).toHaveLength(3);
    expect(root.querySelector('ol')).toBeNull();
    expect(root.querySelector('ul')!.getAttribute('aria-label')).toBe('Steps');
  });
});

/**
 * The MVDS design-loop figure as Katy writes it in Notion (2026-12-04): a
 * marker paragraph and nested bullets, rendered the way Super renders them
 * (nested lists inside the <li>).
 */
const NOTION = `
<p class="notion-text">::diagram mvds-design-loop</p>
<ul class="notion-bulleted-list">
  <li class="notion-list-item">Title | Where the first Figma round happens</li>
  <li class="notion-list-item">Caption | experiment-hub-lite schema · PR #489 · 2026-09-17</li>
  <li class="notion-list-item">Axis | proposal.md | specs/ | design.md | tasks.md</li>
  <li class="notion-list-item">Before | first round arrives two artifacts late
    <ul class="notion-bulleted-list">
      <li class="notion-list-item">proposal.md | Scope written before anyone has seen the thing</li>
      <li class="notion-list-item">design.md (Figma round) | 01 As-is | 02 Proposed — first round lands HERE</li>
      <li class="notion-list-item">Loop | design.md → proposal.md | re-author the proposal ×4</li>
    </ul>
  </li>
  <li class="notion-list-item">After | the round makes the scope arguable
    <ul class="notion-bulleted-list">
      <li class="notion-list-item">proposal.md (Figma round) | + 01 As-is | + 02 Proposed | Rough round lands HERE | Note: Create the change's Figma file, put a rough round on 02 Proposed, link file + page from the proposal. Rough is the point.</li>
      <li class="notion-list-item">design.md | 03+ continues the numbering
        <ul class="notion-bulleted-list"><li class="notion-list-item">Note: Gate unchanged: as-is + proposed pair, breakpoints, Visual design table. Still not skippable — it continues, not starts.</li></ul>
      </li>
    </ul>
  </li>
</ul>
<p class="notion-text">After the figure.</p>`;

function notionSpec() {
  document.body.innerHTML = `<main><article class="notion-root">${NOTION}</article></main>`;
  const block = parseBlock(document.querySelector('p')!)!;
  return block;
}

describe('diagram: written in Notion', () => {
  it('takes the marker paragraph and its list, and stops at the next block', () => {
    const block = notionSpec();
    expect(block.spec.name).toBe('diagram');
    expect(block.parts).toHaveLength(2);
    expect(block.spec.items).toHaveLength(5);
  });

  it('reads title, caption, axis, lanes, stops, notes and the loop from the bullets', () => {
    const d = fromItems(notionSpec().spec.items, 'mvds-design-loop');
    expect(d.title).toBe('Where the first Figma round happens');
    expect(d.meta).toBe('experiment-hub-lite schema · PR #489 · 2026-09-17');
    expect(d.axis).toEqual(['proposal.md', 'specs/', 'design.md', 'tasks.md']);
    expect(d.lanes.map((l) => [l.title, l.subtitle])).toEqual([
      ['Before', 'first round arrives two artifacts late'],
      ['After', 'the round makes the scope arguable'],
    ]);
    const [before, after] = d.lanes;
    expect(before.stops['design.md']).toEqual({ round: 'Figma round', lines: ['01 As-is', '02 Proposed — first round lands HERE'] });
    expect(before.arcs).toEqual([{ from: 'design.md', to: 'proposal.md', label: 're-author the proposal ×4' }]);
    expect(after.stops['proposal.md'].lines).toEqual(['+ 01 As-is', '+ 02 Proposed', 'Rough round lands HERE']);
    expect(after.stops['proposal.md'].note).toMatch(/^Create the change's Figma file/);
    expect(after.stops['design.md'].note).toMatch(/^Gate unchanged/);
    expect(after.arcs).toBeUndefined();
  });

  it('names the axis once and gives every lane a stop per axis position', () => {
    const fig = lanes(fromItems(notionSpec().spec.items));
    expect([...fig.querySelectorAll('.axis__name')].map((n) => n.textContent)).toEqual([
      'proposal.md', 'specs/', 'design.md', 'tasks.md',
    ]);
    for (const track of fig.querySelectorAll('.track')) expect(track.querySelectorAll('.stop')).toHaveLength(4);
  });

  it('marks the highlighted stop, and only it, in each lane, labelled from Notion', () => {
    const fig = lanes(fromItems(notionSpec().spec.items));
    const rounds = [...fig.querySelectorAll('.lane')].map((l) =>
      [...l.querySelectorAll('.stop')].findIndex((s) => s.classList.contains('is-round')),
    );
    expect(rounds).toEqual([2, 0]); // Before: design.md; After: proposal.md
    expect(fig.querySelectorAll('.is-round')).toHaveLength(2);
    expect(fig.querySelector('.is-round .visually-hidden')!.textContent).toBe(' (Figma round)');
  });

  it('draws the loop from design.md back to proposal.md, pointing at proposal.md', () => {
    const arc = lanes(fromItems(notionSpec().spec.items)).querySelector('.arc') as HTMLElement;
    expect(arc.style.getPropertyValue('--lo')).toBe('1');
    expect(arc.style.getPropertyValue('--hi')).toBe('3');
    expect(arc.dataset.to).toBe('lo');
    expect(arc.textContent).toBe('re-author the proposal ×4');
  });

  it('renders title and caption from Notion', () => {
    const { spec } = notionSpec();
    const host = renderDiagram(document.createElement('p'), { ...spec, css: '' });
    expect(host.getAttribute('role')).toBe('figure');
    expect(host.getAttribute('aria-label')).toBe('Where the first Figma round happens');
    const root = host.shadowRoot!;
    expect(root.querySelector('.title')!.textContent).toBe('Where the first Figma round happens');
    expect(root.querySelector('.meta')!.textContent).toBe('experiment-hub-lite schema · PR #489 · 2026-09-17');
  });

  it('uses the marker text as the title when there is no Title bullet', () => {
    const items = notionSpec().spec.items.filter((i) => i.fields[0] !== 'Title');
    expect(fromItems(items, 'Loop figure').title).toBe('Loop figure');
  });

  it('refuses bullets that are not a figure, so the loader shows the Notion text instead', () => {
    expect(() => renderDiagram(document.createElement('p'), { title: 'nope', items: [], css: '' })).toThrow(/no Axis/);
  });
});

describe('diagram: nested lists as Super renders them (sibling <ul>)', () => {
  it('reads the same figure when indented bullets follow their parent <li>', () => {
    document.body.innerHTML = `<main><article class="notion-root">
<p class="notion-text">::diagram x</p>
<ul class="notion-bulleted-list">
  <li class="notion-list-item">Axis | <code>a.md</code> | <code>b.md</code></li>
  <li class="notion-list-item">Lane | sub</li>
  <ul class="notion-bulleted-list">
    <li class="notion-list-item"><code>b.md</code> (Focus) | line | Note: n</li>
    <li class="notion-list-item">Loop | <code>b.md</code> → <code>a.md</code> | back</li>
  </ul>
</ul></article></main>`;
    const { spec } = parseBlock(document.querySelector('p')!)!;
    expect(spec.items.map((i) => i.fields[0])).toEqual(['Axis', 'Lane']);
    const d = fromItems(spec.items, 'Fallback');
    expect(d.title).toBe('Fallback');
    expect(d.axis).toEqual(['a.md', 'b.md']);
    expect(d.lanes[0].stops['b.md']).toEqual({ round: 'Focus', lines: ['line'], note: 'n' });
    expect(d.lanes[0].arcs).toEqual([{ from: 'b.md', to: 'a.md', label: 'back' }]);
  });
});
