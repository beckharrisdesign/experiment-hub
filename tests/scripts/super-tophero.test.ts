// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  topHeroKind,
  topHeroRun,
  heroSlides,
  topHeroPass,
  startTopHero,
  INTERVAL,
} from '../../public/super/components/tophero.js';

/**
 * The top heroes on beckharrisdesign.com: components/tophero.js finds the
 * opening run of blocks on Home, Consulting and Labs, marks its ends for
 * site.css §16, and adds the art layer behind it (Home: rotating case
 * studies with dots, arrows and a project tag). Markup below is what Super
 * emits for those Notion blocks (2026-12-03).
 */

const card = (href: string, title: string, src: string) =>
  `<div class="notion-collection-card gallery"><a class="notion-collection-card__anchor" href="${href}">${title}</a>` +
  `<img src="${src}"></div>`;

function home(cards = card('/a', 'Alpha', '/img/a.png?width=400') + card('/b', 'Beta', '/img/b.png?width=400')) {
  document.body.innerHTML =
    `<main class="super-content page__index parent-page__index"><article class="notion-root">` +
    `<div class="notion-column-list"><div class="notion-column"><h1 class="notion-heading">Title</h1></div></div>` +
    `<p class="notion-text">Bio copy.</p>` +
    `<div class="notion-button"><a href="/call">Book a 30m call</a></div>` +
    `<p class="notion-text"></p>` +
    `<hr class="notion-divider">` +
    `<h2 class="notion-heading">Expertise</h2>` +
    `<div class="notion-collection-gallery">${cards}</div>` +
    `<div class="notion-collection-gallery">${card('/z', 'Other', '/img/z.png')}</div>` +
    `</article></main>`;
}

function labs() {
  document.body.innerHTML =
    `<main class="super-content page__bhd-labs"><article class="notion-root">` +
    `<span class="notion-heading__anchor" id="x"></span>` +
    `<h1 class="notion-heading">Welcome to the lab</h1>` +
    `<p class="notion-text">Lede.</p>` +
    `<div class="notion-callout">What drives me</div>` +
    `</article></main>`;
}

const main = () => document.querySelector('main') as HTMLElement;

beforeEach(() => {
  window.matchMedia = vi.fn().mockReturnValue({ matches: false, addEventListener: () => {} }) as never;
});

describe('topHeroKind', () => {
  it('rotates on Home, stays still on Consulting and Labs, and skips other pages', () => {
    const m = document.createElement('main');
    m.className = 'super-content page__index';
    expect(topHeroKind(m)).toBe('rotate');
    m.className = 'super-content page__bhd-consultation';
    expect(topHeroKind(m)).toBe('still');
    m.className = 'super-content page__bhd-labs';
    expect(topHeroKind(m)).toBe('still');
    m.className = 'super-content page__atlas parent-page__index';
    expect(topHeroKind(m)).toBeNull();
  });
});

describe('topHeroRun', () => {
  it('takes the opening blocks up to the first other kind, without trailing spacers', () => {
    home();
    const run = topHeroRun(main());
    expect(run.map((e) => e.className)).toEqual(['notion-column-list', 'notion-text', 'notion-button']);
  });

  it('skips anchors and stops at a callout', () => {
    labs();
    expect(topHeroRun(main()).map((e) => e.tagName)).toEqual(['H1', 'P']);
  });
});

describe('heroSlides', () => {
  it('reads only the first gallery, in order, asking for wide images', () => {
    home();
    const slides = heroSlides(main());
    expect(slides.map((s) => s.title)).toEqual(['Alpha', 'Beta']);
    expect(slides[0].href).toBe('/a');
    expect(new URL(slides[0].src).searchParams.get('width')).toBe('1920');
  });

  it('skips cards without an image', () => {
    home(card('/a', 'Alpha', '/a.png') + `<div class="notion-collection-card gallery"><a class="notion-collection-card__anchor" href="/b">B</a></div>`);
    expect(heroSlides(main())).toHaveLength(1);
  });
});

describe('topHeroPass', () => {
  it('marks the run and adds one rotating layer on Home', () => {
    home();
    topHeroPass(document);
    expect(main().dataset.bhdTop).toBe('rotate');
    expect(document.querySelector('[data-bhd-top-first]')!.className).toBe('notion-column-list');
    expect(document.querySelector('[data-bhd-top-last]')!.className).toBe('notion-button');
    expect(document.querySelectorAll('.bhd-top__slide')).toHaveLength(2);
    expect(document.querySelectorAll('.bhd-top__dot')).toHaveLength(2);
    const tag = document.querySelector('.bhd-top__tag') as HTMLAnchorElement;
    expect(tag.getAttribute('href')).toBe('/a');
    expect(tag.textContent).toContain('Alpha');
    expect(main().style.getPropertyValue('--top-hero-top')).toBe('0px');
  });

  it("puts the controls on the button's row: its middle and right edge", () => {
    home();
    const btn = document.querySelector('.notion-button a') as HTMLElement;
    btn.getBoundingClientRect = () => ({ top: 500, bottom: 548, left: 138, right: 304, width: 166, height: 48, x: 138, y: 500, toJSON() {} }) as DOMRect;
    topHeroPass(document);
    expect(main().hasAttribute('data-bhd-top-row')).toBe(true);
    expect(main().style.getPropertyValue('--top-hero-cta-y')).toBe('524px');
    expect(main().style.getPropertyValue('--top-hero-cta-x')).toBe('304px');
    // jsdom lays nothing out, so the dots measure 0 and the variable stays unset.
    expect(main().style.getPropertyValue('--top-hero-dots-w')).toBe('');
    main().className = 'super-content page__atlas';
    topHeroPass(document);
    expect(main().hasAttribute('data-bhd-top-row')).toBe(false);
    expect(main().style.getPropertyValue('--top-hero-cta-y')).toBe('');
  });

  it('has no button row on Labs', () => {
    labs();
    topHeroPass(document);
    expect(main().hasAttribute('data-bhd-top-row')).toBe(false);
  });

  it('is idempotent', () => {
    home();
    topHeroPass(document);
    const before = document.body.innerHTML;
    topHeroPass(document);
    expect(document.body.innerHTML).toBe(before);
    expect(document.querySelectorAll('.bhd-top')).toHaveLength(1);
  });

  it('adds the still blueprint layer on Labs, with no controls', () => {
    labs();
    topHeroPass(document);
    expect(main().dataset.bhdTop).toBe('still');
    expect(document.querySelector('.bhd-top__still')!.getAttribute('src')).toContain('/super/hero/blueprint.png');
    expect(document.querySelector('.bhd-top__dots, .bhd-top__tag')).toBeNull();
  });

  it('cleans up when the page is not a top-hero page', () => {
    home();
    topHeroPass(document);
    main().className = 'super-content page__atlas';
    topHeroPass(document);
    expect(document.querySelector('.bhd-top, [data-bhd-top-first], [data-bhd-top-last]')).toBeNull();
    expect(main().dataset.bhdTop).toBeUndefined();
  });
});

describe('arrows on hover', () => {
  it('shows while the pointer is anywhere over the band, gutters included', () => {
    home();
    startTopHero(window);
    const layer = document.querySelector('.bhd-top') as HTMLElement;
    layer.getBoundingClientRect = () => ({ top: 80, bottom: 700, left: 0, right: 1440, width: 1440, height: 620, x: 0, y: 80, toJSON() {} }) as DOMRect;
    const move = (x: number, y: number) => window.dispatchEvent(Object.assign(new Event('pointermove'), { clientX: x, clientY: y }));
    move(10, 300);
    expect(layer.hasAttribute('data-hover')).toBe(true);
    move(720, 300);
    expect(layer.hasAttribute('data-hover')).toBe(true);
    move(720, 750);
    expect(layer.hasAttribute('data-hover')).toBe(false);
  });
});

describe('rotation', () => {
  it('advances every interval, and holds while the controls are hovered', () => {
    vi.useFakeTimers();
    home();
    topHeroPass(document);
    const on = () => document.querySelector('.bhd-top__slide.is-on')!.getAttribute('src');
    const first = on();
    vi.advanceTimersByTime(INTERVAL);
    expect(on()).not.toBe(first);
    document.querySelector('.bhd-top__dots')!.dispatchEvent(new Event('mouseenter'));
    const held = on();
    vi.advanceTimersByTime(INTERVAL * 2);
    expect(on()).toBe(held);
    vi.useRealTimers();
  });

  it('stops the timer when the page stops being a top-hero page', () => {
    vi.useFakeTimers();
    home();
    topHeroPass(document);
    const slides = [...document.querySelectorAll('.bhd-top__slide')];
    main().className = 'super-content page__atlas';
    topHeroPass(document);
    const before = slides.map((e) => e.className).join();
    vi.advanceTimersByTime(INTERVAL * 2);
    expect(slides.map((e) => e.className).join()).toBe(before);
    expect(vi.getTimerCount()).toBe(0);
    vi.useRealTimers();
  });

  it('rebuilds the tag when a card keeps its image but changes title or link', () => {
    home();
    topHeroPass(document);
    const a = document.querySelector('.notion-collection-card__anchor') as HTMLAnchorElement;
    a.textContent = 'Alpha, renamed';
    a.setAttribute('href', '/a2');
    topHeroPass(document);
    const tag = document.querySelector('.bhd-top__tag') as HTMLAnchorElement;
    expect(tag.getAttribute('href')).toBe('/a2');
    expect(tag.textContent).toContain('Alpha, renamed');
  });

  it('does not rotate when reduced motion is set', () => {
    vi.useFakeTimers();
    window.matchMedia = vi.fn((q: string) => ({ matches: q.includes('reduce'), addEventListener: () => {} })) as never;
    home();
    topHeroPass(document);
    const first = document.querySelector('.bhd-top__slide.is-on')!.getAttribute('src');
    vi.advanceTimersByTime(INTERVAL * 2);
    expect(document.querySelector('.bhd-top__slide.is-on')!.getAttribute('src')).toBe(first);
    vi.useRealTimers();
  });
});

describe('site.css: the hero controls take clicks', async () => {
  // The layer is `pointer-events: none` so the copy and the button under it
  // stay clickable. `.bhd-top button { all: unset }` then made the buttons
  // inherit that `none`, and on the live site the dots, pause and arrows took
  // no clicks (2026-12-04). The rule that unsets them must turn the pointer
  // back on itself, since it wins over any earlier rule of equal weight.
  const { readFileSync } = await import('node:fs');
  const { resolve } = await import('node:path');
  const css = readFileSync(resolve(__dirname, '../../public/super/site.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

  it('turns pointer events back on in the rule that unsets the buttons', () => {
    const rule = css.match(/\.bhd-top button\s*\{([^}]*)\}/);
    expect(rule).not.toBeNull();
    const body = rule![1];
    expect(body).toMatch(/all:\s*unset/);
    expect(body.indexOf('pointer-events: auto')).toBeGreaterThan(body.indexOf('all: unset'));
  });
});

describe('site.css: the landing slides are tinted grey and only crossfade', async () => {
  // Katy, 2026-12-04: back to the tinted greyscale after a day in full colour,
  // and no zoom of any kind. The first no-zoom pass removed `scale: 1.35` but
  // left a drift (`transform: scale(1.03)` easing to none over 8s), which
  // still read as a slow zoom on every slide change.
  const { readFileSync } = await import('node:fs');
  const { resolve } = await import('node:path');
  const css = readFileSync(resolve(__dirname, '../../public/super/site.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const bodies = (sel: string) =>
    [...css.matchAll(new RegExp(`${sel.replace(/\./g, '\\.')}\\s*\\{([^}]*)\\}`, 'g'))].map((m) => m[1]);

  it('greys the slides and blends them into the ground', () => {
    const [slide] = bodies('.bhd-top__slide');
    expect(slide).toMatch(/filter:\s*grayscale\(1\)/);
    expect(slide).toMatch(/mix-blend-mode:\s*luminosity/);
  });

  it('shows the current slide at half strength', () => {
    expect(bodies('.bhd-top__slide.is-on')[0]).toMatch(/opacity:\s*\.5;/);
  });

  it('never scales, transforms or animates anything but opacity on a slide', () => {
    for (const b of [...bodies('.bhd-top__slide'), ...bodies('.bhd-top__slide.is-on')]) {
      expect(b).not.toMatch(/(^|[^-])(scale|transform|translate|zoom)\s*:/);
      expect(b).not.toMatch(/transition:[^;]*transform/);
    }
  });
});
