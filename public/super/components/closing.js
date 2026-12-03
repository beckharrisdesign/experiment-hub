/*
 * The end of a case study, and the site footer, for beckharrisdesign.com.
 *
 * A case study ends with three Notion blocks:
 *
 *   ## Related projects
 *   • [Title](/slug) — optional one-line description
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
  for (const li of list.querySelectorAll(':scope > li')) wrapDescription(li);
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
  markRelated(root);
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
