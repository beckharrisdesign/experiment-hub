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
 * draws them as two full-bleed bands: Related projects on deep green
 * (#204243), the call to action on page green. It never moves or removes a block Super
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
 * A Related projects item is one card: cover, title, themes. The title link
 * is the card's only link. Words typed before it in Notion ("On the theme
 * of …") are hidden (Katy, 2026-12-04); words after it stay as a
 * description. Cover and themes come from the linked page itself: its
 * "Cover Image" file and its "Themes" multi-select, every tag in Notion's
 * order, read from the page data Super ships with that page (projectFrom).
 * Nothing is stored in code; a page with no Cover Image shows no cover, a
 * page with no Themes shows no row.
 *
 * Until 2026-12-04 the covers came from the /projects-by-company gallery.
 * Super rebuilds that page only when it is itself edited, so a changed
 * Cover Image (Atlas, 2026-12-04) kept showing the old file there.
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

/** Trailing separators between the typed line and the title link. */
const SEP_END = /[\s\u00a0]*(?:[—–\-|:·•]+[\s\u00a0]*)?$/;

/**
 * Hide the words typed before an item's title link ("On the theme of …").
 * They are wrapped, not removed: React owns the text nodes.
 * @param {Element} li
 */
export function hideTyped(li) {
  if (li.querySelector('.bhd-related__typed')) return;
  const link = ownLink(li, 'a');
  if (!link) return;
  const before = [];
  for (let n = link.parentNode.firstChild; n && n !== link; n = n.nextSibling) before.push(n);
  if (!before.some((n) => (n.textContent || '').trim())) return;
  const span = li.ownerDocument.createElement('span');
  span.className = 'bhd-related__typed';
  span.hidden = true;
  before[0].before(span);
  for (const n of before) span.append(n);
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
 * The text of Super's page data: the React Server Components payload it
 * ships as `self.__next_f.push([1, "…"])` string literals.
 * @param {string} html
 */
export function rscText(html) {
  const re = /self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/g;
  let out = '';
  for (let m; (m = re.exec(html)); ) {
    try {
      out += JSON.parse(m[1]);
    } catch {}
  }
  return out;
}

/** The JSON value starting at `i` (an object or array), or null. */
function jsonAt(text, i) {
  if (i < 0 || (text[i] !== '{' && text[i] !== '[')) return null;
  let depth = 0;
  let str = false;
  for (let j = i; j < text.length; j++) {
    const c = text[j];
    if (str) {
      if (c === '\\') j++;
      else if (c === '"') str = false;
    } else if (c === '"') str = true;
    else if (c === '{' || c === '[') depth++;
    else if (c === '}' || c === ']') {
      if (--depth === 0) {
        try {
          return JSON.parse(text.slice(i, j + 1));
        } catch {
          return null;
        }
      }
    }
  }
  return null;
}

/**
 * A project page's Cover Image and Themes, from its own HTML.
 * Super describes the page as one block: `"propertySort"` (each property's
 * id and Notion name), then `"uri":"<path>"`, then `"propertyValues"`.
 * @param {string} html  the page's HTML
 * @param {string} path  its path, e.g. "/atlas-document-governance"
 * @returns {{ cover: string | null, themes: string[] } | null}
 */
export function projectFrom(html, path) {
  const t = rscText(html);
  const key = `"uri":${JSON.stringify(path)},`;
  for (let at = t.indexOf(key); at >= 0; at = t.indexOf(key, at + 1)) {
    const ps = t.lastIndexOf('"propertySort":', at);
    const pv = t.indexOf('"propertyValues":', at);
    if (ps < 0 || pv < 0) continue;
    // Both must belong to this block: no other block's uri in between.
    if (t.indexOf('"uri":', ps) !== at || t.slice(at + key.length, pv).includes('"uri":')) continue;
    const sort = jsonAt(t, ps + '"propertySort":'.length);
    const values = jsonAt(t, pv + '"propertyValues":'.length);
    if (!Array.isArray(sort) || !values || typeof values !== 'object') continue;
    const id = (name) => (sort.find((p) => p && p.name === name) || {}).property;
    const list = (name) => {
      const v = values[id(name)];
      return Array.isArray(v) ? v : [];
    };
    const themes = list('Themes')
      .map((v) => v && typeof v.value === 'string' && v.value.trim())
      .filter(Boolean);
    const file = list('Cover Image').find((f) => f && typeof f.imgSrc === 'string');
    return { cover: file ? file.imgSrc : null, themes };
  }
  return null;
}

/**
 * Give each item its cover (before the title, not a link) and its themes
 * (right after the title).
 * @param {Element} list  the marked Related projects list
 * @param {Record<string, { cover: string | null, themes: string[] } | null>} projects  by page path
 */
export function addCards(list, projects) {
  const doc = list.ownerDocument;
  const base = doc.location && /^https?:/.test(doc.location.href) ? doc.location.href : 'https://beckharrisdesign.com/';
  for (const li of list.querySelectorAll(':scope > li')) {
    const link = /** @type {HTMLAnchorElement | null} */ (ownLink(li, 'a'));
    const path = link && sitePath(link.getAttribute('href') || '', base);
    const p = path && projects[path];
    if (!p) continue;
    if (p.cover && !li.querySelector(':scope > .bhd-related__thumb')) {
      const thumb = doc.createElement('div');
      thumb.className = 'bhd-related__thumb';
      thumb.setAttribute('aria-hidden', 'true');
      const img = doc.createElement('img');
      img.alt = '';
      img.loading = 'lazy';
      img.decoding = 'async';
      const src = p.cover.split('?')[0];
      img.src = `${src}?width=640`;
      img.srcset = `${src}?width=640 640w, ${src}?width=1080 1080w, ${src}?width=1600 1600w`;
      img.sizes = '(max-width: 900px) 8rem, 33vw';
      thumb.append(img);
      li.prepend(thumb);
    }
    if (p.themes.length && !li.querySelector('.bhd-related__themes')) {
      const ul = doc.createElement('ul');
      ul.className = 'bhd-related__themes';
      ul.setAttribute('aria-label', 'Themes');
      for (const name of p.themes) {
        const tag = doc.createElement('li');
        tag.textContent = name;
        ul.append(tag);
      }
      link.after(ul);
    }
  }
}

/** @type {Map<string, Promise<{ cover: string | null, themes: string[] } | null>>} */
const loads = new Map();
const KEY = 'bhd-related:v2:';

/** Fetch one project page once per page load; reuse it across the session. */
function loadProject(doc, path) {
  let hit = loads.get(path);
  if (hit) return hit;
  const win = doc.defaultView;
  hit = (async () => {
    try {
      const kept = win && win.sessionStorage.getItem(KEY + path);
      if (kept) return JSON.parse(kept);
    } catch {}
    if (!win || typeof win.fetch !== 'function') return null;
    const res = await win.fetch(path, { credentials: 'same-origin' });
    if (!res.ok) return null;
    const p = projectFrom(await res.text(), path);
    try {
      if (p) win.sessionStorage.setItem(KEY + path, JSON.stringify(p));
    } catch {}
    return p;
  })().catch(() => null);
  loads.set(path, hit);
  return hit;
}

/** Test hook: forget the fetched projects. */
export function resetProjects() {
  loads.clear();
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
    hideTyped(li);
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
    const base = doc.location && /^https?:/.test(doc.location.href) ? doc.location.href : 'https://beckharrisdesign.com/';
    for (const li of list.querySelectorAll(':scope > li')) {
      const link = ownLink(li, 'a');
      const path = link && sitePath(link.getAttribute('href') || '', base);
      if (!path || path === sitePath(base, base)) continue;
      loadProject(doc, path).then((p) => {
        const live = doc.querySelector('[data-bhd-related="list"]');
        if (live && p) addCards(live, { [path]: p });
      });
    }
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
