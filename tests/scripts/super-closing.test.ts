// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import {
  markClosing,
  wrapDescription,
  buildFooter,
  closingPass,
  footerElement,
  coversFrom,
  addThumbs,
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

describe('theme line', () => {
  it('wraps the words before the title, without the separator', () => {
    page(li('On the theme of trust — <a class="notion-link" href="/a">Alpha</a> — About alpha.'));
    markClosing(document);
    expect(q('.bhd-related__theme')!.textContent).toBe('On the theme of trust');
    expect(q('.bhd-related__desc')!.textContent).toBe('About alpha.');
    expect(q('li > a.notion-link')!.textContent).toBe('Alpha');
  });

  it('drops a soft line break before the title', () => {
    page(li('On the theme of systems<br><a class="notion-link" href="/a">Alpha</a>'));
    markClosing(document);
    expect(q('.bhd-related__theme')!.innerHTML).toBe('On the theme of systems');
  });

  it('adds nothing when the title comes first', () => {
    page(li('<a class="notion-link" href="/a">Alpha</a> — About alpha.'));
    markClosing(document);
    expect(q('.bhd-related__theme')).toBeNull();
  });
});

describe('thumbnails from the Notion gallery', () => {
  const gallery = () => {
    const d = document.implementation.createHTMLDocument('g');
    d.body.innerHTML =
      `<div class="notion-collection-card gallery"><a class="notion-link notion-collection-card__anchor" href="/a">Alpha</a>` +
      `<span data-full-size="https://assets.super.so/x/alpha.png" style="display:contents"><img class="notion-collection-card__cover" src="https://assets.super.so/x/alpha.png?width=1200"></span></div>` +
      `<div class="notion-collection-card gallery"><a class="notion-link notion-collection-card__anchor" href="/c">Gamma</a></div>`;
    return d;
  };

  it('maps page paths to card covers, skipping cards without one', () => {
    expect(coversFrom(gallery())).toEqual({ '/a': 'https://assets.super.so/x/alpha.png' });
  });

  it('matches absolute links to this site and adds one linked, decorative image', () => {
    page(li('<a class="notion-link" href="https://beckharrisdesign.com/a">Alpha</a>') + li('<a class="notion-link" href="/b">Beta</a>'));
    markClosing(document);
    const list = q('[data-bhd-related="list"]')!;
    addThumbs(list, coversFrom(gallery()));
    addThumbs(list, coversFrom(gallery()));
    const thumbs = document.querySelectorAll('.bhd-related__thumb');
    expect(thumbs).toHaveLength(1);
    const t = thumbs[0] as HTMLAnchorElement;
    expect(t.getAttribute('aria-hidden')).toBe('true');
    expect(t.tabIndex).toBe(-1);
    expect(t.href).toBe('https://beckharrisdesign.com/a');
    expect(t.querySelector('img')!.getAttribute('src')).toBe('https://assets.super.so/x/alpha.png?width=640');
    expect(t.querySelector('img')!.alt).toBe('');
  });

  it('ignores links to other sites', () => {
    expect(sitePath('https://example.com/a', 'https://beckharrisdesign.com/x')).toBeNull();
    expect(sitePath('https://beckharrisdesign.com/a/', 'http://localhost/')).toBe('/a');
  });
});
