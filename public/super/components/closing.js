/*
 * The end of a case study, and the site footer, for beckharrisdesign.com.
 *
 * A case study ends with three Notion blocks:
 *
 *   ## Related projects
 *   • optional theme line — [Title](/slug) — optional one-line description
 *   Want to talk about work like this? [Book a 30m call](calendar link)
 *
 * CSS cannot match a heading by its text or split one paragraph into a
 * heading and a button, so this module marks the blocks and site.css §13
 * draws them as two full-bleed bands: Related projects on pale mint, the
 * call to action on page green. It never moves or removes a block Super
 * rendered (React still owns them); it only adds attributes and wraps loose
 * text inside a block it already found.
 *
 *   data-bhd-related="head"  the heading (and its anchor span)
 *   data-bhd-related="list"  the bullet list right under it
 *   data-bhd-cta             the paragraph holding the calendar link
 *
 * The footer is Super's, and offers only a logo and icons. `buildFooter()`
 * adds the site's own footer inside it; site.css hides Super's content once
 * ours is there. No script: Super's footer, unchanged.
 *
 * In a Related projects item, words typed before the title link become a
 * small line above the card ("On the theme of …"); words after it, a
 * description below. Each card shows the project's own Notion thumbnail:
 * its Cover Image, read from the "Projects by company" gallery on the site
 * (COVERS). No image is stored in code; a project with no card cover there
 * shows none.
 *
 * Every function is idempotent: the loader runs them on every DOM pass,
 * including the passes their own changes trigger.
 */

const RELATED = /^related projects?$/i;
const CALENDAR = 'a[href*="calendar.app.google"]';
/** Super's list classes: current (`notion-bulleted-list`) and older (`notion-list`). */
const LIST = 'ul.notion-bulleted-list, ul.notion-list';
/** Rich text may sit in a `.notion-semantic-string` wrapper inside the block. */
const WRAP = '.notion-semantic-string';

/** A link that is the block's own child, or its rich-text wrapper's. */
function ownLink(el, sel) {
  return el.querySelector(`:scope > ${sel}, :scope > ${WRAP} > ${sel}`);
}
/** Leading separators between a title link and its description. */
const SEP = /^[\s ]*(?:[—–\-|:·•]+[\s ]*)?/;

/** A site page whose gallery shows every project's Cover Image as its card. */
export const COVERS = '/projects-by-company';

const text = (el) => (el.textContent || '').replace(/\s+/g, ' ').trim();

/**
 * The text after an item's title link becomes a description line. Notion
 * gives one rich-text run, so the description arrives as loose text nodes.
 * @param {Element} li
 */
export function wrapDescription(li) {
  if (li.querySelector('.bhd-related__desc')) return;
  const link = ownLink(li, 'a');
  if (!link) return;
  const rest = [];
  for (let n = link.nextSibling; n; n = n.nextSibling) {
    if (n.nodeType === 1 && /** @type {Element} */ (n).matches('ul, ol')) break; // nested notes stay out
    rest.push(n);
  }
  if (!rest.some((n) => (n.textContent || '').trim())) return;
  const doc = li.ownerDocument;
  const span = doc.createElement('span');
  span.className = 'bhd-related__desc';
  rest[0].before(span);
  for (const n of rest) span.append(n);
  const first = span.firstChild;
  if (first && first.nodeType === 3) first.textContent = (first.textContent || '').replace(SEP, '');
  // Super renders a soft line break as "\n" in pre-wrap text; drop it, the
  // span already starts a new line.
  if (span.firstChild && span.firstChild.nodeName === 'BR') span.firstChild.remove();
}

/** Trailing separators between a theme line and the title link. */
const SEP_END = /[\s\u00a0]*(?:[—–\-|:·•]+[\s\u00a0]*)?$/;

/**
 * The text before an item's title link becomes its theme line.
 * @param {Element} li
 */
export function wrapTheme(li) {
  if (li.querySelector('.bhd-related__theme')) return;
  const link = ownLink(li, 'a');
  if (!link) return;
  const before = [];
  for (let n = link.parentNode.firstChild; n && n !== link; n = n.nextSibling) before.push(n);
  if (!before.some((n) => (n.textContent || '').trim())) return;
  const span = li.ownerDocument.createElement('span');
  span.className = 'bhd-related__theme';
  before[0].before(span);
  for (const n of before) span.append(n);
  // A soft line break before the link stays out: the span is its own line.
  while (span.lastChild && (span.lastChild.nodeName === 'BR' || (span.lastChild.nodeType === 3 && !span.lastChild.textContent.trim()))) {
    span.lastChild.remove();
  }
  const last = span.lastChild;
  if (last && last.nodeType === 3) last.textContent = (last.textContent || '').replace(SEP_END, '');
}

/** The page path a link points to on this site, or null for another site. */
export function sitePath(href, base) {
  try {
    const u = new URL(href, base);
    if (!/(^|\.)beckharrisdesign\.com$/.test(u.hostname) && u.origin !== new URL(base).origin) return null;
    return u.pathname.replace(/\/+$/, '') || '/';
  } catch {
    return null;
  }
}

/**
 * Page path -> card cover URL, from a page holding a Notion gallery.
 * @param {Document} doc  the parsed gallery page
 * @returns {Record<string, string>}
 */
export function coversFrom(doc) {
  /** @type {Record<string, string>} */
  const map = {};
  for (const card of doc.querySelectorAll('.notion-collection-card')) {
    const a = card.querySelector('a.notion-collection-card__anchor[href]');
    const img = card.querySelector('img.notion-collection-card__cover');
    const holder = img && img.closest('[data-full-size]');
    const src = (holder && holder.getAttribute('data-full-size')) || (img && img.getAttribute('src'));
    const path = a && sitePath(a.getAttribute('href') || '', 'https://beckharrisdesign.com/');
    if (path && src && !(path in map)) map[path] = src;
  }
  return map;
}

/**
 * Put each item's cover in front of its title, linked like the title.
 * @param {Element} list  the marked Related projects list
 * @param {Record<string, string>} covers
 */
export function addThumbs(list, covers) {
  const doc = list.ownerDocument;
  for (const li of list.querySelectorAll(':scope > li')) {
    if (li.querySelector(':scope > .bhd-related__thumb')) continue;
    const link = /** @type {HTMLAnchorElement | null} */ (ownLink(li, 'a'));
    const path = link && sitePath(link.getAttribute('href') || '', doc.location ? doc.location.href : 'https://beckharrisdesign.com/');
    const src = path && covers[path];
    if (!src) continue;
    const a = doc.createElement('a');
    a.className = 'bhd-related__thumb';
    a.href = link.href;
    a.tabIndex = -1;                       // the title link is the one stop
    a.setAttribute('aria-hidden', 'true');
    const img = doc.createElement('img');
    img.alt = '';
    img.loading = 'lazy';
    img.decoding = 'async';
    const base = src.split('?')[0];
    img.src = `${base}?width=640`;
    img.srcset = `${base}?width=640 640w, ${base}?width=1080 1080w, ${base}?width=1600 1600w`;
    img.sizes = '(max-width: 900px) 100vw, 33vw';
    a.append(img);
    li.prepend(a);
  }
}

/** @type {Promise<Record<string, string>> | null} */
let coversLoad = null;
const KEY = 'bhd-related-covers';

/** Fetch the covers once per page load; reuse them across the session. */
function loadCovers(doc) {
  if (coversLoad) return coversLoad;
  const win = doc.defaultView;
  coversLoad = (async () => {
    try {
      const hit = win && win.sessionStorage.getItem(KEY);
      if (hit) return JSON.parse(hit);
    } catch {}
    if (!win || typeof win.fetch !== 'function') return {};
    const res = await win.fetch(COVERS, { credentials: 'same-origin' });
    if (!res.ok) return {};
    const map = coversFrom(new win.DOMParser().parseFromString(await res.text(), 'text/html'));
    try {
      win.sessionStorage.setItem(KEY, JSON.stringify(map));
    } catch {}
    return map;
  })().catch(() => ({}));
  return coversLoad;
}

/** Test hook: forget the fetched covers. */
export function resetCovers() {
  coversLoad = null;
}

/**
 * Mark the Related projects heading and its list.
 * @param {Element} root  .notion-root
 * @returns {Element | null}  the list, if found
 */
export function markRelated(root) {
  const heading = [...root.querySelectorAll(':scope > h2, :scope > h3')].find((h) => RELATED.test(text(h)));
  if (!heading) return null;
  if (heading.getAttribute('data-bhd-related') !== 'head') heading.setAttribute('data-bhd-related', 'head');
  const anchor = heading.previousElementSibling;
  if (anchor && anchor.matches('.notion-heading__anchor') && anchor.getAttribute('data-bhd-related') !== 'anchor') {
    anchor.setAttribute('data-bhd-related', 'anchor');
  }
  const list = heading.nextElementSibling;
  if (!list || !list.matches(LIST)) return null;
  if (list.getAttribute('data-bhd-related') !== 'list') list.setAttribute('data-bhd-related', 'list');
  for (const li of list.querySelectorAll(':scope > li')) {
    wrapTheme(li);
    wrapDescription(li);
  }
  return list;
}

/**
 * Mark the call to action: the last top-level paragraph with a calendar
 * link. The words before the link become its heading; the link, its button.
 * @param {Element} root  .notion-root
 */
export function markCta(root) {
  const paras = [...root.querySelectorAll(':scope > p')].filter((p) => ownLink(p, CALENDAR));
  const p = paras[paras.length - 1];
  if (!p) return null;
  if (!p.hasAttribute('data-bhd-cta')) p.setAttribute('data-bhd-cta', '');
  const link = /** @type {HTMLAnchorElement} */ (ownLink(p, CALENDAR));
  if (!p.querySelector('.bhd-cta__heading')) {
    const before = [];
    // Split inside whatever holds the link: the paragraph, or its wrapper.
    for (let n = link.parentNode.firstChild; n && n !== link; n = n.nextSibling) before.push(n);
    if (before.some((n) => (n.textContent || '').trim())) {
      const span = p.ownerDocument.createElement('span');
      span.className = 'bhd-cta__heading';
      span.setAttribute('role', 'heading');
      span.setAttribute('aria-level', '2');
      before[0].before(span);
      for (const n of before) span.append(n);
      const last = span.lastChild;
      if (last && last.nodeType === 3) last.textContent = (last.textContent || '').replace(/\s+$/, '');
    }
  }
  // "30m" reads as a unit code; spell it out (the navbar keeps its short label).
  const label = link.textContent || '';
  const spelled = label.replace(/\b(\d+)\s?m(?:in)?\b/i, '$1-minute');
  if (spelled !== label) link.textContent = spelled;
  return p;
}

/** @param {Document} doc */
export function markClosing(doc) {
  const root = doc.querySelector('main.super-content .notion-root');
  if (!root) return;
  const list = markRelated(root);
  if (list) {
    loadCovers(doc).then((covers) => {
      const live = doc.querySelector('[data-bhd-related="list"]');
      if (live) addThumbs(live, covers);
    });
  }
  markCta(root);
}

/* ---------------------------------------------------------------- footer */

export const FOOTER = {
  name: 'Beck Harris Design',
  groups: [
    {
      label: 'Work',
      links: [
        ['Design Leadership', '/'],
        ['Consultation', '/bhd-consultation'],
        ['Labs', '/bhd-labs'],
      ],
    },
    {
      label: 'Contact',
      links: [
        ['Email', 'mailto:katy@beckharrisdesign.com'],
        ['LinkedIn', 'https://www.linkedin.com/in/katybeck/'],
        ['GitHub', 'https://github.com/beckharrisdesign'],
      ],
    },
  ],
  legal: (year) => `© ${year} Beck Harris Design, Austin TX`,
};

/**
 * The BHD mark (Katy's Icon / BHD.svg), redrawn as primitives: a disc in
 * the footer's aqua (currentColor) with two half-moons cut out in the
 * footer ground, each holding a small aqua dot.
 */
const MARK =
  `<svg class="bhd-footer__mark" viewBox="0 0 500 500" aria-hidden="true" focusable="false">` +
  `<circle cx="250" cy="250" r="250" fill="currentColor"/>` +
  `<path class="bhd-footer__mark-cut" d="M95.58 124.2a154.42 154.42 0 0 0 308.84 0Z"/>` +
  `<path class="bhd-footer__mark-cut" d="M95.58 275.38a154.42 154.42 0 0 0 308.84 0Z"/>` +
  `<circle cx="250" cy="198.57" r="33.4" fill="currentColor"/>` +
  `<circle cx="250" cy="343.43" r="33.4" fill="currentColor"/>` +
  `</svg>`;

/** @param {Document} doc */
export function footerElement(doc, year = new Date().getFullYear()) {
  const el = doc.createElement('div');
  el.className = 'bhd-footer';
  el.setAttribute('data-bhd-footer', '');
  const groups = FOOTER.groups
    .map((g, i) => {
      const id = `bhd-footer-${i}`;
      const items = g.links
        .map(([label, href]) => {
          const ext = /^https?:/.test(href) ? ' target="_blank" rel="noopener noreferrer"' : '';
          return `<li><a href="${href}"${ext}>${label}</a></li>`;
        })
        .join('');
      return `<nav class="bhd-footer__group" aria-labelledby="${id}"><p class="bhd-footer__label" id="${id}">${g.label}</p><ul>${items}</ul></nav>`;
    })
    .join('');
  el.innerHTML =
    `<a class="bhd-footer__brand" href="/">` +
    MARK +
    `<span>${FOOTER.name}</span></a>` +
    groups +
    `<p class="bhd-footer__legal">${FOOTER.legal(year)}</p>`;
  return el;
}

/** Add the site footer inside Super's, once. @param {Document} doc */
export function buildFooter(doc) {
  const footer = doc.querySelector('footer.super-footer');
  if (!footer || footer.querySelector(':scope > [data-bhd-footer]')) return;
  footer.append(footerElement(doc));
}

/** Everything this module does; safe to run on every pass. */
export function closingPass(doc = document) {
  markClosing(doc);
  buildFooter(doc);
}
