// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { homeArcStructure } from '../../scripts/super-css/check.mjs';

/**
 * Home story arcs (openspec change home-case-study-arcs, site.css §18).
 * Everything a reader sees comes from Notion blocks; site.css only restyles
 * them. These tests pin the parts of that contract code can check:
 * the structure the CSS keys off, and the CSS rules themselves.
 *
 * Fixtures: tests/fixtures/super/home-arcs.html is the target Notion markup
 * as Super renders it (built from the live Home on 2026-12-04, see
 * home-live-2026-12-04.html); arc-page.html is one arc page.
 */

const fixture = (name: string) =>
  readFileSync(resolve(__dirname, '../fixtures/super', name), 'utf8');

const doc = (html: string) => new DOMParser().parseFromString(html, 'text/html');

const css = readFileSync(resolve(__dirname, '../../public/super/site.css'), 'utf8').replace(
  /\/\*[\s\S]*?\*\//g,
  '',
);
const section = css.slice(css.indexOf('--arc-card:'));

const ROW = 'main.page__index .notion-column-list:has(> .notion-column > h2.notion-heading a):has(.notion-collection-gallery)';
const INDEX = 'main.page__index .notion-root > .notion-collection.inline';

describe('Home arc structure (check.mjs, design decision 2)', () => {
  it('finds two arc rows and one index in the target markup', () => {
    const r = homeArcStructure(doc(fixture('home-arcs.html')));
    expect(r).toEqual({ rows: 2, index: 1, problems: [] });
  });

  it('reports today\'s live Home, which has no arcs yet', () => {
    const live = `<main class="super-content page__index"><article class="notion-root">${fixture('home-live-2026-12-04.html')}</article></main>`;
    const r = homeArcStructure(doc(live));
    expect(r.rows).toBe(0);
    expect(r.index).toBe(0);
    expect(r.problems).toHaveLength(2);
  });

  it('flags an arc row whose heading lost its link', () => {
    const html = fixture('home-arcs.html').replace('<a href="/leadership" class="notion-link">Leadership</a>', 'Leadership');
    const r = homeArcStructure(doc(html));
    expect(r.rows).toBe(1);
    expect(r.problems[0]).toMatch(/1 arc rows/);
  });

  it('flags index cards that no longer show Arcs', () => {
    const html = fixture('home-arcs.html').replace(/<div class="notion-property notion-property__select wrap property-61726373[\s\S]*?<\/div>/g, '');
    const r = homeArcStructure(doc(html));
    expect(r.problems.join(' ')).toMatch(/Company, Year, then Arcs/);
  });

  it('selects the same blocks the CSS selectors do', () => {
    const d = doc(fixture('home-arcs.html'));
    expect(d.querySelectorAll(INDEX)).toHaveLength(1);
    // jsdom's :has() support is partial, so check the row selector's two
    // conditions by hand on each column list.
    const rows = [...d.querySelectorAll('main.page__index .notion-column-list')].filter(
      (l) => l.querySelector(':scope > .notion-column > h2.notion-heading a') && l.querySelector('.notion-collection-gallery'),
    );
    expect(rows).toHaveLength(2);
  });
});

describe('site.css §18: Notion-only rows and index', () => {
  it('keys off structure, never block IDs or a script marker', () => {
    expect(section).not.toMatch(/#block-/);
    expect(section).not.toMatch(/data-bhd-arc/);
    expect(section).toContain(ROW);
    expect(section).toContain(INDEX);
  });

  it('draws the arrow as the heading link\'s ::after, not an inserted control', () => {
    expect(section).toMatch(/h2\.notion-heading a::after\s*\{[^}]*width: 44px;[^}]*border-radius: 50%/);
    expect(section).not.toMatch(/bhd-arc__more/);
  });

  it('reads the kicker by property type and order, not by property hash', () => {
    expect(section).toMatch(/\.notion-property__select:nth-child\(1 of \.notion-property__select\)/);
    expect(section).toMatch(/\.notion-property__select:nth-child\(2 of \.notion-property__select\)::before\s*\{\s*content: "·"/);
    expect(section).not.toMatch(/property-[0-9a-f]{8}/);
  });

  it('shows arc rows three across and the index four across, three at 1100', () => {
    expect(section).toMatch(/grid-template-columns: repeat\(3, minmax\(0, 1fr\)\)/);
    expect(section).toMatch(new RegExp(`${INDEX.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\{\\s*\\.notion-collection-gallery \\{\\s*grid-template-columns: repeat\\(4, minmax\\(0, 1fr\\)\\)`));
    const at1100 = section.slice(section.indexOf('@container bhd-arcs (max-width: 1100px)'));
    expect(at1100.slice(0, 700)).toMatch(/repeat\(3, minmax\(0, 1fr\)\)/);
  });

  it('collapses the blank left column at 1100 and below', () => {
    const at1100 = section.slice(section.indexOf('@container bhd-arcs (max-width: 1100px)'));
    expect(at1100.slice(0, 400)).toMatch(/> \.notion-column:first-child \{ display: none; \}/);
  });

  it('hides the Arcs pills visually but keeps them in the DOM', () => {
    expect(section).toMatch(/nth-child\(3 of \.notion-property__select\) \{[^}]*clip-path: inset\(50%\)/);
    expect(section).not.toMatch(/nth-child\(3 of \.notion-property__select\) \{[^}]*display: none/);
  });

  it('turns off transitions and the cover zoom under reduced motion', () => {
    const rm = section.slice(section.indexOf('@media (prefers-reduced-motion: reduce)'));
    expect(rm).toMatch(/transition: none !important/);
    expect(rm).toMatch(/transform: none !important/);
  });

  it('no longer carries the old Home case-study rules it replaces', () => {
    expect(css).not.toMatch(/#page-index \.notion-collection-card \.notion-property__text\s*\+ \.notion-property__text/);
    expect(css).not.toMatch(/#page-index \.notion-collection-gallery\.large \.notion-collection-card__cover/);
  });
});

describe('site.css §14: arc pages use the case-study hero', () => {
  const ARCS = '.page__leadership, .page__zero-to-one, .page__complex-data, .page__craft, .page__process';
  it('puts the five arc pages in the case-study hero scope, not §4\'s legacy card', () => {
    const at14 = css.slice(css.indexOf('--rb-ground:') - 400, css.indexOf('--rb-ground:'));
    expect(at14).toContain(`:is(:has(.notion-root > .notion-page__properties-layout), ${ARCS})`);
  });
  it('sets the meta line in the facts row\'s type and ends the hero with it', () => {
    expect(css).toMatch(/nth-child\(2 of \.notion-text__content\)[^{]*\{\s*padding: 0 0 var\(--rb-96\) !important;\s*color: var\(--rb-muted\);/);
  });
  it('§18 no longer styles the arc title, lede or meta itself', () => {
    expect(section).not.toMatch(/notion-header__title\s*\{\s*color: var\(--arc-title\)/);
    expect(section).not.toMatch(/nth-child\(1 of \.notion-text\)/);
  });
});

describe('site.css §18: booking link', () => {
  // The pill's selectors, as written in site.css (inside the arc-page block).
  const PILL = ':is(.notion-button a, .notion-text:last-child > a.notion-link:only-child, .notion-text:last-child > .notion-semantic-string:only-child > a.notion-link:only-child)';
  const CTA = 'main.page__leadership .notion-root > .notion-callout:last-of-type';
  const link = 'Book a 30m call';
  // The arc-page fixture with its Notion button swapped for a link-only
  // paragraph, in each shape Super renders rich text.
  const shapes = {
    direct: `<p class="notion-text notion-text__content notion-semantic-string"><a href="https://calendar.app.google/x" class="notion-link link">${link}</a></p>`,
    wrapped: `<p class="notion-text notion-text__content"><span class="notion-semantic-string"><a href="https://calendar.app.google/x" class="notion-link link">${link}</a></span></p>`,
  };
  const withLink = (p: string) => doc(fixture('arc-page.html').replace(/<div class="notion-button[\s\S]*?<\/a><\/div>/, p));

  it('draws the pill for a Notion button and for a link-only paragraph alike', () => {
    expect(section).toContain(`${PILL} {`);
    expect(section).toMatch(new RegExp(`${PILL.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\{[^}]*border-radius: 999px;`));
  });

  for (const [shape, p] of Object.entries(shapes)) {
    it(`matches the ${shape} link-only paragraph in the closing callout`, () => {
      const d = withLink(p);
      expect(d.querySelector(`${CTA} .notion-button`)).toBeNull();
      expect(d.querySelector(`${CTA} ${PILL}`)?.textContent).toBe(link);
    });
  }

  it('leaves a link in an earlier paragraph of the callout alone', () => {
    const d = withLink(`${shapes.direct}<p class="notion-text notion-text__content">Thanks.</p>`);
    expect(d.querySelector(`${CTA} ${PILL}`)).toBeNull();
  });

  it('turns off the hover transition under reduced motion', () => {
    const rm = section.slice(section.lastIndexOf('@media (prefers-reduced-motion: reduce)'));
    expect(rm).toMatch(/\.notion-callout:last-of-type \.notion-text a\.notion-link \{\s*transition: none !important;/);
  });
});

describe('Arc page fixture', () => {
  it('has the shape §18 styles: page-title header, intro, meta, gallery with Card outcome, booking band', () => {
    const d = doc(fixture('arc-page.html'));
    expect(d.querySelector('main.page__leadership .notion-header__title')?.textContent).toBe('Leadership');
    expect(d.querySelector('.notion-root > h1')).toBeNull();
    const card = d.querySelector('.notion-collection-card')!;
    expect(card.querySelectorAll('.notion-property__text')).toHaveLength(2);
    expect(d.querySelector('.notion-root > .notion-callout:last-of-type .notion-button a')?.textContent).toBe('Book a 30-minute call');
  });
});
