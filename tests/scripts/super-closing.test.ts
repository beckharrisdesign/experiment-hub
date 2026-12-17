// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import {
  markClosing,
  wrapDescription,
  buildFooter,
  closingPass,
  footerElement,
  projectFrom,
  addCards,
  sitePath,
} from '../../public/super/components/closing.js';

/**
 * The end of a case study on beckharrisdesign.com: components/closing.js
 * marks the Related projects heading + list and the calendar CTA so
 * site.css §13 can draw them as bands, and adds the site footer. Markup
 * below is what Super emits for those Notion blocks (2026-12-03).
 */

const CAL = 'https://calendar.app.google/3eHcrEXPG1VmqGrQ6';

function page(items: string, cta = `Want to talk about work like this? <a href="${CAL}" class="notion-link link">Book a 30m call</a>`) {
  document.body.innerHTML =
    `<main class="super-content page__atlas parent-page__index"><article class="notion-root">` +
    `<p class="notion-text">Body copy with <a href="${CAL}">a calendar link</a> mid-story.</p>` +
    `<span class="notion-heading__anchor" id="x"></span>` +
    `<h2 class="notion-heading">Related projects</h2>` +
    `<ul class="notion-bulleted-list">${items}</ul>` +
    `<p class="notion-text">${cta}</p>` +
    `</article></main><footer class="super-footer"><div class="super-footer__content">old</div></footer>`;
  return document;
}

const li = (inner: string) => `<li class="notion-list-item">${inner}</li>`;
const q = (s: string) => document.querySelector(s);

describe('related projects', () => {
  beforeEach(() => {
    page(li('<a class="notion-link" href="/a">Alpha</a> — One line about alpha.') + li('<a class="notion-link" href="/b">Beta</a>'));
    markClosing(document);
  });

  it('marks the anchor, heading and list', () => {
    expect(q('.notion-heading__anchor')!.getAttribute('data-bhd-related')).toBe('anchor');
    expect(q('h2')!.getAttribute('data-bhd-related')).toBe('head');
    expect(q('ul')!.getAttribute('data-bhd-related')).toBe('list');
  });

  it('wraps the text after the title as a description, without its separator', () => {
    const desc = document.querySelectorAll('.bhd-related__desc');
    expect(desc).toHaveLength(1);
    expect(desc[0].textContent).toBe('One line about alpha.');
    expect(desc[0].previousElementSibling!.textContent).toBe('Alpha');
  });

  it('is idempotent', () => {
    const before = document.body.innerHTML;
    markClosing(document);
    expect(document.body.innerHTML).toBe(before);
  });
});

describe('wrapDescription', () => {
  it('leaves nested notes out of the description', () => {
    document.body.innerHTML = `<li><a href="/a">A</a> | desc<ul><li>note</li></ul></li>`;
    const el = q('li')!;
    wrapDescription(el);
    expect(q('.bhd-related__desc')!.textContent).toBe('desc');
    expect(el.querySelector(':scope > ul')).not.toBeNull();
  });
});

describe('older Super markup (notion-list, rich text in a wrapper span)', () => {
  const W = (html: string) => `<span class="notion-semantic-string">${html}</span>`;
  beforeEach(() => {
    document.body.innerHTML =
      `<main class="super-content"><article class="notion-root">` +
      `<h2 class="notion-heading">${W('Related projects')}</h2>` +
      `<ul class="notion-list notion-list-disc"><li>${W('<a href="/a">Alpha</a> — One line about alpha.')}</li></ul>` +
      `<p class="notion-text">${W(`Want to talk? <a href="${CAL}" class="notion-link">Book a 30m call</a>`)}</p>` +
      `</article></main>`;
    markClosing(document);
  });

  it('marks the list and wraps the description inside the wrapper', () => {
    expect(q('ul')!.getAttribute('data-bhd-related')).toBe('list');
    expect(q('.bhd-related__desc')!.textContent).toBe('One line about alpha.');
  });

  it('marks the call to action and splits heading from button', () => {
    expect(q('p')!.hasAttribute('data-bhd-cta')).toBe(true);
    expect(q('.bhd-cta__heading')!.textContent).toBe('Want to talk?');
    expect(q('p a')!.textContent).toBe('Book a 30-minute call');
  });

  it('is idempotent', () => {
    const before = document.body.innerHTML;
    markClosing(document);
    expect(document.body.innerHTML).toBe(before);
  });
});

describe('call to action', () => {
  it('marks the last calendar paragraph, splits heading from button and spells out 30m', () => {
    page(li('<a href="/a">A</a>'));
    markClosing(document);
    const cta = document.querySelectorAll('[data-bhd-cta]');
    expect(cta).toHaveLength(1);
    expect(cta[0].querySelector('.bhd-cta__heading')!.textContent).toBe('Want to talk about work like this?');
    expect(cta[0].querySelector('.bhd-cta__heading')!.getAttribute('role')).toBe('heading');
    expect(cta[0].querySelector('a')!.textContent).toBe('Book a 30-minute call');
    expect(cta[0].querySelector('a')!.getAttribute('href')).toBe(CAL);
  });
});

describe('footer', () => {
  beforeEach(() => page(li('<a href="/a">A</a>')));

  it('adds one footer, with both groups and no phone number', () => {
    buildFooter(document);
    buildFooter(document);
    expect(document.querySelectorAll('[data-bhd-footer]')).toHaveLength(1);
    const labels = [...document.querySelectorAll('.bhd-footer__label')].map((e) => e.textContent);
    expect(labels).toEqual(['Work', 'Contact']);
    const links = [...document.querySelectorAll('.bhd-footer__group a')].map((a) => a.textContent);
    expect(links).toEqual(['Design Leadership', 'Consultation', 'Labs', 'Email', 'LinkedIn', 'GitHub']);
    expect(q('.bhd-footer')!.textContent).not.toMatch(/\d{3}[-. ]\d{3}/);
  });

  it('prints the closing line for the year', () => {
    expect(footerElement(document, 2026).querySelector('.bhd-footer__legal')!.textContent).toBe(
      '© 2026 Beck Harris Design, Austin TX',
    );
  });

  it('does nothing without a Super footer', () => {
    document.querySelector('footer')!.remove();
    expect(() => closingPass(document)).not.toThrow();
  });
});

describe('typed line before the title', () => {
  it('hides the words before the title, without the separator', () => {
    page(li('On the theme of trust — <a class="notion-link" href="/a">Alpha</a> — About alpha.'));
    markClosing(document);
    const typed = q('.bhd-related__typed') as HTMLElement;
    expect(typed.textContent).toBe('On the theme of trust');
    expect(typed.hidden).toBe(true);
    expect(q('.bhd-related__desc')!.textContent).toBe('About alpha.');
    expect(q('li > a.notion-link')!.textContent).toBe('Alpha');
  });

  it('drops a soft line break before the title', () => {
    page(li('On the theme of systems<br><a class="notion-link" href="/a">Alpha</a>'));
    markClosing(document);
    expect(q('.bhd-related__typed')!.innerHTML).toBe('On the theme of systems');
  });

  it('adds nothing when the title comes first', () => {
    page(li('<a class="notion-link" href="/a">Alpha</a> — About alpha.'));
    markClosing(document);
    expect(q('.bhd-related__typed')).toBeNull();
  });
});

/** A project page as Super ships it: its data in __next_f string pushes. */
function projectPage(path: string, values: Record<string, unknown>) {
  const data =
    `0:["$","div",null,{"propertySort":[{"property":"lO;V","type":"file","name":"Cover Image"},` +
    `{"property":"CRvK","type":"multi_select","name":"Themes"},{"property":"seCz","type":"multi_select","name":"Company"}],` +
    `"uri":${JSON.stringify(path)},"fullWidth":false,"propertyValues":${JSON.stringify(values)},"blockId":"x"}]` +
    // Another page's block later in the payload must not leak in.
    `{"propertySort":[{"property":"CRvK","name":"Themes"}],"uri":"/other","propertyValues":{"CRvK":[{"value":"Wrong"}]}}`;
  const half = Math.floor(data.length / 2);
  return (
    `<html><body><script>self.__next_f.push([1,${JSON.stringify(data.slice(0, half))}])</script>` +
    `<script>self.__next_f.push([1,${JSON.stringify(data.slice(half))}])</script></body></html>`
  );
}

describe('cover and themes from the linked page', () => {
  const full = projectPage('/a', {
    'lO;V': [{ type: 'img', fileName: 'a.png', imgSrc: 'https://assets.super.so/x/alpha.png' }],
    CRvK: [{ color: 'brown', value: 'Design' }, { color: 'pink', value: 'Enterprise' }, { color: 'default', value: 'Zero-to-one' }],
    seCz: [{ color: 'green', value: 'Carbonite' }],
  });

  it('reads the Cover Image and every Theme, in Notion order', () => {
    expect(projectFrom(full, '/a')).toEqual({
      cover: 'https://assets.super.so/x/alpha.png',
      themes: ['Design', 'Enterprise', 'Zero-to-one'],
    });
  });

  it('invents nothing when the page has neither', () => {
    expect(projectFrom(projectPage('/b', { 'lO;V': null, CRvK: null }), '/b')).toEqual({ cover: null, themes: [] });
    expect(projectFrom('<html></html>', '/b')).toBeNull();
  });

  it('adds a decorative cover that is not a link, and the themes after the title', () => {
    page(li('On the theme of x <a class="notion-link" href="https://beckharrisdesign.com/a">Alpha</a>') + li('<a class="notion-link" href="/b">Beta</a>'));
    markClosing(document);
    const list = q('[data-bhd-related="list"]')!;
    const projects = { '/a': projectFrom(full, '/a'), '/b': { cover: null, themes: [] } };
    addCards(list, projects);
    addCards(list, projects);
    const thumbs = document.querySelectorAll('.bhd-related__thumb');
    expect(thumbs).toHaveLength(1);
    const t = thumbs[0];
    expect(t.tagName).toBe('DIV');
    expect(t.querySelector('a')).toBeNull();
    expect(t.getAttribute('aria-hidden')).toBe('true');
    expect(t.querySelector('img')!.getAttribute('src')).toBe('https://assets.super.so/x/alpha.png?width=640');
    expect(t.querySelector('img')!.alt).toBe('');
    const themes = document.querySelectorAll('.bhd-related__themes');
    expect(themes).toHaveLength(1);
    expect(themes[0].getAttribute('aria-label')).toBe('Themes');
    expect([...themes[0].querySelectorAll('li')].map((e) => e.textContent)).toEqual(['Design', 'Enterprise', 'Zero-to-one']);
    expect(themes[0].querySelector('a')).toBeNull();
    expect(themes[0].previousElementSibling!.textContent).toBe('Alpha');
    // One link per card.
    expect(list.querySelectorAll(':scope > li:first-child a')).toHaveLength(1);
  });

  it('ignores links to other sites', () => {
    expect(sitePath('https://example.com/a', 'https://beckharrisdesign.com/x')).toBeNull();
    expect(sitePath('https://beckharrisdesign.com/a/', 'http://localhost/')).toBe('/a');
  });
});

describe('site.css: the Related projects band', async () => {
  const { readFileSync } = await import('node:fs');
  const { resolve } = await import('node:path');
  const css = readFileSync(resolve(__dirname, '../../public/super/site.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

  it('is the closing step, --band-200, shared with the CTA, with no mint left', () => {
    // portfolio-band-progression round 7: Related and the CTA are one band.
    expect(css).toMatch(/--close-band:\s*var\(--band-200\)/);
    expect(css).toMatch(/--close-page:\s*var\(--band-200\)/);
    expect(css).not.toMatch(/#dcefef|--close-mint/i);
  });

  it('draws the cover 2:1 as a duotone that clears on hover and focus', () => {
    expect(css).toMatch(/\.bhd-related__thumb\s*\{[^}]*aspect-ratio:\s*2 \/ 1/);
    expect(css).toMatch(/\.bhd-related__thumb img\s*\{[^}]*mix-blend-mode:\s*screen[^}]*grayscale\(1\) contrast\(1\.08\)/);
    expect(css).toMatch(/li:is\(:hover, :focus-within\) \.bhd-related__thumb img\s*\{\s*filter:\s*none/);
    expect(css).not.toMatch(/\.bhd-related__thumb[^{]*\{[^}]*(transform|[^y]scale)/);
  });

  it('draws the themes as one-colour badges', () => {
    const rule = css.match(/\.bhd-related__themes > li\s*\{([^}]*)\}/)![1];
    expect(rule).toMatch(/background:\s*rgb\(var\(--accent-rgb\) \/ \.1\)/);
    expect(rule).toMatch(/white-space:\s*nowrap/);
  });
});
