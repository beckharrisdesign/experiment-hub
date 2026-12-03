// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import {
  parseRange,
  aboutEntries,
  shortLabel,
  mapRows,
  markLinks,
  headingId,
  plotHTML,
  aboutPass,
} from '../../public/super/components/about.js';

/**
 * The About page on beckharrisdesign.com: components/about.js reads each
 * company's H2 and two-column list (story left, role/date pairs right),
 * marks them for site.css §17 and adds the career minimap. Markup below is
 * what Super emits for those Notion blocks (2026-12-03).
 */

const role = (title: string, when: string) =>
  `<p class="notion-text"><strong>${title}</strong></p><p class="notion-text">${when}</p>`;

const entry = (id: string, name: string, roles: string, body = '<p class="notion-text">Story.</p>') =>
  `<span class="notion-heading__anchor"></span>` +
  `<h2 class="notion-heading" id="${id}"><strong>${name}</strong></h2>` +
  `<div class="notion-column-list"><div class="notion-column">${body}</div>` +
  `<div class="notion-column">${roles}<div class="notion-text"></div></div></div>`;

function page(cls = 'page__katy-harris') {
  document.body.innerHTML =
    `<main class="super-content ${cls} parent-page__index"><article class="notion-root">` +
    `<p class="notion-text">Hero copy.</p><hr class="notion-divider">` +
    entry('block-bhd', 'Beck Harris Design', role('Principal', '2006 – Present')) +
    entry('block-cisco', 'Cisco',
      role('Design Partner', 'Apr 2025 – Jul 2026 (1 yr 3 mos)') + role('Product Design Manager', 'Feb 2023 – Apr 2025 (2 yrs 2 mos)'),
      '<p class="notion-text">Story.</p><p class="notion-text">Case study: <a href="/zero">Zero to one</a></p>') +
    entry('block-trill', 'Trill LLC', role('Co-Founder', 'Jun 2014 – Jun 2018')) +
    entry('block-edu', 'Education',
      role('MFA', '2006 – 2009') + role('BS', '1997 – 2001')) +
    `</article></main>`;
}

const main = () => document.querySelector('main') as HTMLElement;
const root = () => document.querySelector('.notion-root') as HTMLElement;

beforeEach(() => {
  Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, get() { return this.classList?.contains('bhd-map__plot') ? 600 : 0; } });
});

describe('parseRange', () => {
  it('reads months, bare years, Present, and drops the duration', () => {
    expect(parseRange('Apr 2025 – Jul 2026 (1 yr 3 mos)', 2027)).toEqual({ from: 2025 + 3 / 12, to: 2026 + 6 / 12, now: false });
    expect(parseRange('2006 – 2009', 2027)).toEqual({ from: 2006, to: 2009 + 11 / 12, now: false });
    expect(parseRange('Sep 2006 – Present', 2026.9)).toEqual({ from: 2006 + 8 / 12, to: 2026.9, now: true });
  });

  it('rejects anything that is not a range', () => {
    expect(parseRange('Product Design Manager')).toBeNull();
    expect(parseRange('2010 – 2008')).toBeNull();
    expect(parseRange('Foo 2010 – 2012')).toBeNull();
  });
});

describe('aboutEntries', () => {
  it('finds each company with its roles newest first, and flags Education', () => {
    page();
    const es = aboutEntries(root());
    expect(es.map((e) => e.name)).toEqual(['Beck Harris Design', 'Cisco', 'Trill LLC', 'Education']);
    expect(es[1].roles.map((r) => r.title)).toEqual(['Design Partner', 'Product Design Manager']);
    expect(es[0].roles[0].now).toBe(true);
    expect(es.map((e) => e.school)).toEqual([false, false, false, true]);
  });
});

describe('shortLabel', () => {
  it('uses the label table, else drops brackets and Inc/LLC', () => {
    expect(shortLabel('Carbonite (now OpenText)')).toBe('Carbonite');
    expect(shortLabel('Trill LLC')).toBe('Trill');
    expect(shortLabel('Acme (acquired), Inc')).toBe('Acme');
  });
});

describe('mapRows', () => {
  it('gives each company a lane, keeps overlapping degrees and drops earlier ones', () => {
    page();
    const rows = mapRows(aboutEntries(root()));
    const by = Object.fromEntries(rows.map((r) => [r.name, r]));
    expect(Object.keys(by)).toEqual(['Beck Harris Design', 'Cisco', 'Trill', 'RISD MFA']);
    expect(by['Beck Harris Design'].lane).toBe(1);
    expect(by.Trill.lane).toBe(2);
    expect(by.Cisco.lane).toBe(0);
    expect(by['RISD MFA'].school).toBe(true);
    expect(by['RISD MFA'].lane).not.toBe(by['Beck Harris Design'].lane);
    expect(by.Cisco.roles).toEqual([2023 + 1 / 12, 2025 + 3 / 12]);
  });
});

describe('markLinks', () => {
  it('marks "Label: link" paragraphs and bullets, and leaves prose with links alone', () => {
    const body = document.createElement('div');
    body.innerHTML =
      '<p>Talk — <a href="/t">Design ops</a></p>' +
      '<p>See <a href="/x">this</a> for more.</p>' +
      '<ul><li>course: <a href="/c">Typography</a></li></ul>';
    markLinks(body);
    const marked = body.querySelectorAll('[data-bhd-lk]');
    expect(marked).toHaveLength(2);
    expect([...marked].map((e) => e.querySelector('.bhd-lk__k')!.textContent)).toEqual(['Talk', 'Course']);
    expect(marked[0].textContent).toBe('TalkDesign ops');
    expect(body.querySelector('ul')!.hasAttribute('data-bhd-lks')).toBe(true);
    const html = body.innerHTML;
    markLinks(body);
    expect(body.innerHTML).toBe(html);
  });

  it("reads the label inside Super's rich-text wrapper", () => {
    const body = document.createElement('div');
    body.innerHTML = '<p><span class="notion-semantic-string">Thesis: <a href="/t">Type and time</a></span></p>';
    markLinks(body);
    const p = body.querySelector('[data-bhd-lk]')!;
    expect(p.querySelector('.bhd-lk__k')!.textContent).toBe('Thesis');
    expect(p.textContent).toBe('ThesisType and time');
  });

  it('marks a list as link blocks only when every bullet is a link', () => {
    const body = document.createElement('div');
    body.innerHTML = '<ul><li>Shipped the thing.</li><li>Talk: <a href="/t">Ops</a></li></ul><ul><li>Talk: <a href="/a">A</a></li><li>Course: <a href="/b">B</a></li></ul>';
    markLinks(body);
    const [mixed, all] = body.querySelectorAll('ul');
    expect(mixed.hasAttribute('data-bhd-lks')).toBe(false);
    expect(mixed.querySelectorAll('[data-bhd-lk]')).toHaveLength(1);
    expect(all.hasAttribute('data-bhd-lks')).toBe(true);
  });
});

describe('headingId', () => {
  it("uses the heading's id, else the anchor Super puts before it", () => {
    document.body.innerHTML = '<span class="notion-heading__anchor" id="block-a"></span><h2>A</h2><h2 id="block-b">B</h2>';
    const [a, b] = document.querySelectorAll('h2');
    expect(headingId(a)).toBe('block-a');
    expect(headingId(b)).toBe('block-b');
  });

  it('links map labels through the anchor when the heading has no id', () => {
    page();
    for (const h of document.querySelectorAll('h2')) { (h.previousElementSibling as HTMLElement).id = h.id; h.removeAttribute('id'); }
    const rows = mapRows(aboutEntries(root()));
    expect(rows.map((r) => r.id)).toEqual(['block-bhd', 'block-cisco', 'block-trill', 'block-edu']);
  });
});

describe('plotHTML', () => {
  it('draws a bar per row, role-change dots, a cap for now, and linked labels', () => {
    page();
    const rows = mapRows(aboutEntries(root()));
    const box = document.createElement('div');
    box.innerHTML = plotHTML(rows, 600, 16, 2026.9);
    expect(box.querySelectorAll('.bhd-map__bar')).toHaveLength(4);
    expect(box.querySelectorAll('.bhd-map__bar--school')).toHaveLength(1);
    expect(box.querySelectorAll('.bhd-map__dot:not(.bhd-map__dot--now)')).toHaveLength(1);
    expect(box.querySelectorAll('.bhd-map__dot--now')).toHaveLength(1);
    expect([...box.querySelectorAll('.bhd-map__yl')].map((e) => e.textContent)).toEqual(['2010', '2015', '2020', '2025']);
    expect(box.querySelector('a.bhd-map__label[href="#block-cisco"]')!.textContent).toBe('Cisco');
    const tops = [...box.querySelectorAll<HTMLElement>('.bhd-map__label')].map((e) => parseFloat(e.style.top)).sort((a, b) => a - b);
    tops.slice(1).forEach((t, i) => expect(t - tops[i]).toBeGreaterThanOrEqual(19.99));
  });
});

describe('aboutPass', () => {
  it('marks roles and adds one map; Education draws no track line', () => {
    page();
    aboutPass(document);
    expect(main().hasAttribute('data-bhd-about')).toBe(true);
    expect(document.querySelectorAll('[data-bhd-role]')).toHaveLength(6);
    expect(document.querySelectorAll('[data-bhd-role][data-bhd-now]')).toHaveLength(1);
    expect(document.querySelectorAll('[data-bhd-track][data-bhd-school]')).toHaveLength(1);
    expect(document.querySelector('.bhd-dur')!.textContent).toContain('1 yr 3 mos');
    expect(document.querySelectorAll('aside.bhd-map')).toHaveLength(1);
    expect(document.querySelectorAll('.bhd-map__bar').length).toBeGreaterThan(0);
    expect(document.querySelector('[data-bhd-lk] .bhd-lk__k')!.textContent).toBe('Case study');
  });

  it('hides only empty lines in the story column', () => {
    page();
    aboutPass(document);
    const body = document.querySelector('[data-bhd-xp-body]')!;
    body.insertAdjacentHTML('beforeend', '<div class="notion-text"></div>');
    aboutPass(document);
    expect(body.querySelectorAll('[data-bhd-spacer]')).toHaveLength(1);
    expect(body.querySelector('p.notion-text')!.hasAttribute('data-bhd-spacer')).toBe(false);
  });

  it('is idempotent', () => {
    page();
    aboutPass(document);
    const before = document.body.innerHTML;
    aboutPass(document);
    expect(document.body.innerHTML).toBe(before);
  });

  it('removes the map when the page changes', () => {
    page();
    aboutPass(document);
    main().className = 'super-content page__atlas';
    aboutPass(document);
    expect(document.querySelector('.bhd-map')).toBeNull();
    expect(main().hasAttribute('data-bhd-about')).toBe(false);
    expect(main().style.getPropertyValue('--about-top')).toBe('');
  });
});
