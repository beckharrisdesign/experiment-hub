// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { render as renderChecklist, inline } from '../../public/super/components/checklist.js';
import { render as renderDiagram, lanes } from '../../public/super/components/diagram.js';
import { DIAGRAMS } from '../../public/super/components/diagrams.js';
import { parseItem, isRegistered } from '../../public/super/components/loader.js';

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

describe('diagram: mvds-design-loop', () => {
  const d = DIAGRAMS['mvds-design-loop'];

  it('names the axis once and gives every lane a stop per axis position', () => {
    const fig = lanes(d);
    expect([...fig.querySelectorAll('.axis__name')].map((n) => n.textContent)).toEqual([
      'proposal.md', 'specs/', 'design.md', 'tasks.md',
    ]);
    for (const track of fig.querySelectorAll('.track')) expect(track.querySelectorAll('.stop')).toHaveLength(4);
  });

  it('marks the Figma round, and only the round, in each lane', () => {
    const fig = lanes(d);
    const rounds = [...fig.querySelectorAll('.lane')].map((l) =>
      [...l.querySelectorAll('.stop')].findIndex((s) => s.classList.contains('is-round')),
    );
    expect(rounds).toEqual([2, 0]); // Before: design.md; After: proposal.md
    expect(fig.querySelectorAll('.is-round')).toHaveLength(2);
  });

  it('draws the loop from design.md back to proposal.md, pointing at proposal.md', () => {
    const arc = lanes(d).querySelector('.arc') as HTMLElement;
    expect(arc.style.getPropertyValue('--lo')).toBe('1');
    expect(arc.style.getPropertyValue('--hi')).toBe('3');
    expect(arc.dataset.to).toBe('lo');
    expect(arc.textContent).toBe('re-author the proposal ×4');
  });

  it('renders title and meta, with no source line', () => {
    const host = renderDiagram(document.createElement('p'), { title: 'mvds-design-loop', css: '' });
    expect(host.getAttribute('role')).toBe('figure');
    const root = host.shadowRoot!;
    expect(root.querySelector('.title')!.textContent).toBe('Where the first Figma round happens');
    expect(root.querySelector('.meta')!.textContent).toBe('experiment-hub-lite schema · PR #489 · 2026-09-17');
    expect(root.textContent).not.toMatch(/source/i);
  });

  it('refuses an unknown diagram, so the loader shows the Notion text instead', () => {
    expect(() => renderDiagram(document.createElement('p'), { title: 'nope', css: '' })).toThrow(/unknown diagram/);
  });
});
