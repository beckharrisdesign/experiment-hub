// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { markSections, sectionsPass } from '../../public/super/components/sections.js';

/**
 * portfolio-band-progression, spec requirement 2: body H2 sections alternate
 * 250 / 300. components/sections.js marks every block of each odd section
 * with data-bhd-band="b"; site.css paints those 300 over the 250 page.
 * Hero and closing blocks are skipped: they carry their own band paint
 * (isBanded) or closing.js's marks. Markup is what Super emits: an empty
 * anchor <span> before each H2, flat siblings in .notion-root.
 */

const h2 = (id: string, text: string, extra = '') =>
  `<span class="notion-heading__anchor" id="${id}"${extra}></span><h2 class="notion-heading"${extra}>${text}</h2>`;
const p = (text: string, extra = '') => `<p class="notion-text"${extra}>${text}</p>`;
const HERO = ' data-test-hero';

function load(html: string) {
  document.body.innerHTML = `<main class="super-content"><article class="notion-root">${html}</article></main>`;
  return document.querySelector('.notion-root') as Element;
}
const isHero = (el: Element) => el.hasAttribute('data-test-hero');
const marked = (root: Element) =>
  [...root.children].map((el) => (el.getAttribute('data-bhd-band') === 'b' ? 'b' : '-')).join('');

describe('markSections', () => {
  it('marks every block of the second body section on a Consulting-shaped page', () => {
    const root = load(
      h2('h', 'Consulting', HERO) + p('Lede', HERO) + '<div class="notion-divider"></div>' +
        h2('a', 'How it works') + p('One') + p('Two') +
        h2('b', 'Support at any scale') + p('Three') +
        h2('c', 'My unique expertise') + p('Four'),
    );
    const count = markSections(root, isHero);
    expect(count).toBe(3);
    // hero (3) + divider, section 0 (4), section 1 (3), section 2 (3)
    expect(marked(root)).toBe('----' + '----' + 'bbb' + '---');
  });

  it('stops at the closing blocks on a case study', () => {
    const root = load(
      p('Summary', HERO) +
        h2('a', 'The problem') + p('One') +
        h2('b', 'What we did') + p('Two') + '<figure class="notion-image"></figure>' +
        h2('c', 'Lessons') + p('Three') +
        h2('r', 'Related projects', ' data-bhd-related="head"') +
        '<ul class="notion-bulleted-list" data-bhd-related="list"><li>x</li></ul>' +
        p('Book a call', ' data-bhd-cta'),
    );
    markSections(root, isHero);
    expect(marked(root)).toBe('-' + '---' + 'bbbb' + '---' + '----');
  });

  it('reads the band paint before marking, so its own paint never counts as another band', () => {
    // Live bug (2026-12-17): site.css paints every [data-bhd-band="b"] block,
    // so once the pass marked an H2's anchor, the real paintedBand() saw the
    // anchor as banded, counted the H2 as a second section start, and every
    // section after it flipped. Only the anchors ended up marked.
    const root = load(
      h2('a', 'One') + p('A') +
        h2('b', 'Two') + p('B') +
        h2('c', 'Three') + p('C') +
        h2('d', 'Four') + p('D'),
    );
    const paintedLikeSiteCss = (el: Element) => isHero(el) || el.getAttribute('data-bhd-band') === 'b';
    expect(markSections(root, paintedLikeSiteCss)).toBe(4);
    expect(marked(root)).toBe('---' + 'bbb' + '---' + 'bbb');
  });

  it('leaves a page with no H2 alone', () => {
    const root = load(p('Just a paragraph') + p('And another'));
    expect(() => markSections(root, isHero)).not.toThrow();
    expect(markSections(root, isHero)).toBe(0);
    expect(marked(root)).toBe('--');
  });

  it('never moves, wraps or removes a block', () => {
    const root = load(h2('a', 'One') + p('x') + h2('b', 'Two') + p('y') + h2('c', 'Three'));
    const before = [...root.children];
    markSections(root, isHero);
    markSections(root, isHero);
    expect([...root.children]).toEqual(before);
    expect(root.querySelectorAll('[data-bhd-band]').length).toBe(3);
  });

  it('clears a stale mark when a block becomes part of a band', () => {
    const root = load(h2('a', 'One') + p('x') + h2('b', 'Two') + p('y'));
    markSections(root, isHero);
    expect(marked(root)).toBe('---bbb'); // section 1 = anchor, h2, p
    root.lastElementChild!.setAttribute('data-test-hero', '');
    markSections(root, isHero);
    expect(root.lastElementChild!.hasAttribute('data-bhd-band')).toBe(false);
  });
});

describe('sectionsPass', () => {
  it('runs on the document without a root and without throwing', () => {
    document.body.innerHTML = '<main></main>';
    expect(() => sectionsPass(document)).not.toThrow();
  });
});
