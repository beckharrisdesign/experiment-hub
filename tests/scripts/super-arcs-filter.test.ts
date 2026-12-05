// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { arcsPass, arcCounts, cardArcs } from '../../public/super/components/arcs.js';
import { VERSION } from '../../public/super/components/loader.js';

/**
 * The All case studies filter (components/arcs.js, design Decision 6).
 * Fixture: tests/fixtures/super/home-arcs.html, the target Notion markup.
 */
const html = readFileSync(resolve(__dirname, '../fixtures/super/home-arcs.html'), 'utf8');

const index = () => document.getElementById('block-gall')!;
const cards = () => [...index().querySelectorAll<HTMLElement>('.notion-collection-card')];
const filter = () => document.querySelector<HTMLUListElement>('ul.bhd-arc__filter')!;
const buttons = () => [...filter().querySelectorAll<HTMLButtonElement>('button[data-f]')];
const press = (label: string) => buttons().find((b) => b.dataset.f === label)!.click();

beforeEach(() => {
  document.documentElement.innerHTML = html.replace(/^<!doctype html>/i, '');
});

describe('arcs filter', () => {
  it('sits between the All case studies header and its gallery, as a labelled list', () => {
    arcsPass(document);
    expect(filter().nextElementSibling).toBe(index());
    expect(filter().getAttribute('aria-label')).toBe('Show case studies in');
    expect(document.querySelectorAll('ul.bhd-arc__filter')).toHaveLength(1);
  });

  it('lists All and each arc on the cards, with counts read from Notion', () => {
    arcsPass(document);
    const expected = arcCounts(cards());
    expect(buttons().map((b) => [b.dataset.f, Number(b.querySelector('.n')!.textContent)])).toEqual(
      expected.map((e) => [e.label, e.count]),
    );
    expect(expected[0]).toEqual({ label: 'All', count: cards().length });
    const leadership = cards().filter((c) => cardArcs(c).includes('Leadership')).length;
    expect(expected.find((e) => e.label === 'Leadership')!.count).toBe(leadership);
  });

  it('starts on All, pressed', () => {
    arcsPass(document);
    expect(buttons().filter((b) => b.getAttribute('aria-pressed') === 'true').map((b) => b.dataset.f)).toEqual(['All']);
    expect(cards().every((c) => !c.hidden)).toBe(true);
  });

  it('choosing an arc shows only its cases and marks it alone as pressed; All brings every card back', () => {
    arcsPass(document);
    press('Leadership');
    expect(buttons().filter((b) => b.getAttribute('aria-pressed') === 'true').map((b) => b.dataset.f)).toEqual(['Leadership']);
    for (const c of cards()) expect(c.hidden).toBe(!cardArcs(c).includes('Leadership'));
    expect(cards().some((c) => c.hidden)).toBe(true);
    press('All');
    expect(cards().every((c) => !c.hidden)).toBe(true);
  });

  it('is idempotent across loader passes and keeps the reader\'s choice', () => {
    arcsPass(document);
    press('Leadership');
    arcsPass(document);
    arcsPass(document);
    expect(document.querySelectorAll('ul.bhd-arc__filter')).toHaveLength(1);
    expect(buttons().find((b) => b.dataset.f === 'Leadership')!.getAttribute('aria-pressed')).toBe('true');
  });

  it('rebuilds when the cards change under it', () => {
    arcsPass(document);
    cards()[0].remove();
    arcsPass(document);
    expect(document.querySelectorAll('ul.bhd-arc__filter')).toHaveLength(1);
    expect(buttons()[0].querySelector('.n')!.textContent).toBe(String(cards().length));
  });

  it('adds nothing until Katy sets Arcs in Notion', () => {
    for (const c of cards()) c.querySelectorAll('.notion-property__select')[2]?.remove();
    arcsPass(document);
    expect(document.querySelector('ul.bhd-arc__filter')).toBeNull();
  });

  it('leaves the arc rows alone', () => {
    arcsPass(document);
    const rows = [...document.querySelectorAll('.notion-column .notion-collection')];
    expect(rows.length).toBeGreaterThan(0);
    for (const r of rows) expect(r.previousElementSibling?.matches('ul.bhd-arc__filter') ?? false).toBe(false);
  });
});

describe('loader', () => {
  it('bumped VERSION in both places for the new component', () => {
    const boot = readFileSync(resolve(__dirname, '../../public/super/components.js'), 'utf8');
    expect(boot).toContain(`var VERSION = '${VERSION}';`);
    expect(VERSION).toBe('23');
  });
});

describe('site.css §18: the filter', () => {
  const css = readFileSync(resolve(__dirname, '../../public/super/site.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  it('hides filtered-out cards despite the card display rule', () => {
    expect(css).toMatch(/\.notion-collection-card\[hidden\]\s*\{\s*display: none !important;/);
  });
  it('marks the pressed pill and uses tabular counts', () => {
    expect(css).toMatch(/button\[aria-pressed="true"\]\s*\{[^}]*background: var\(--arc-card\)/);
    expect(css).toMatch(/\.n\s*\{[^}]*font-variant-numeric: tabular-nums/);
  });
  it('turns into one sideways-scrolling line at 560 and drops the fade under reduced motion', () => {
    const at560 = css.slice(css.indexOf('@container bhd-arcs (max-width: 560px)'));
    expect(at560).toMatch(/ul\.bhd-arc__filter\s*\{\s*flex-wrap: nowrap;/);
    const rm = css.slice(css.lastIndexOf('@media (prefers-reduced-motion: reduce)'));
    expect(rm).toMatch(/\.bhd-arc-in\s*\{\s*animation: none !important;/);
  });
  it('keeps covers at 16:10 however tall the image is', () => {
    expect(css).toMatch(/aspect-ratio: 16 \/ 10;\s*min-height: 0;/);
  });
});
