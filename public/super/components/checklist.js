/*
 * ::checklist — a list of steps or principles, each with a check mark.
 *
 * Notion source: a marker paragraph and the bulleted list under it.
 *
 *   ::checklist
 *   • **Frame the change.** Define what it is, what it isn't, and what …
 *   • **Make it visible early.** Generate a rough flow, diagram, or …
 *
 * Copy is kept exactly as written, bold and italics included. The marker's
 * title, if any, becomes the list's accessible name (it is not shown).
 *
 * Layout comes from the space the list gets, not the window (container
 * queries in checklist.css): 6 across at 70rem and wider, 3 across below
 * that, one column at 52rem and narrower. No numbers: a checklist is not
 * a sequence.
 */

const KEEP = new Set(['STRONG', 'B', 'EM', 'I', 'CODE', 'A', 'BR', 'S', 'U']);

/** Copy an item's inline content, keeping only plain formatting. */
export function inline(node, doc = document) {
  const frag = doc.createDocumentFragment();
  for (const child of node.childNodes) {
    if (child.nodeType === 3) {
      frag.append(doc.createTextNode(child.textContent ?? ''));
    } else if (child.nodeType === 1) {
      const tag = /** @type {Element} */ (child).tagName;
      if (tag === 'UL' || tag === 'OL') continue;
      if (!KEEP.has(tag)) {
        frag.append(inline(child, doc)); // unwrap spans and the like
        continue;
      }
      const copy = doc.createElement(tag.toLowerCase());
      if (tag === 'A') {
        const href = /** @type {Element} */ (child).getAttribute('href') ?? '';
        if (/^(https?:|mailto:|\/)/i.test(href)) copy.setAttribute('href', href);
        if (/^https?:/i.test(href)) {
          copy.setAttribute('target', '_blank');
          copy.setAttribute('rel', 'noopener noreferrer');
        }
      }
      copy.append(inline(child, doc));
      frag.append(copy);
    }
  }
  return frag;
}

const CHECK =
  '<svg class="bhd-checklist__mark" viewBox="0 0 20 20" aria-hidden="true" focusable="false">' +
  '<circle cx="10" cy="10" r="9.5"/><path d="M6 10.4l2.6 2.6L14.2 7.4"/></svg>';

/**
 * @param {Element} _source
 * @param {{ title: string, items: { raw: string, node?: Element }[], css: string }} opts
 */
export function render(_source, opts) {
  const host = document.createElement('div');
  host.className = 'bhd-component bhd-checklist';
  const root = host.attachShadow({ mode: 'open' });
  if (opts.css) {
    const style = document.createElement('style');
    style.textContent = opts.css;
    root.append(style);
  }
  const wrap = document.createElement('div');
  wrap.className = 'wrap';
  const list = document.createElement('ul');
  list.className = 'list';
  if (opts.title) list.setAttribute('aria-label', opts.title);
  for (const item of opts.items) {
    const li = document.createElement('li');
    li.innerHTML = CHECK;
    const text = document.createElement('p');
    text.className = 'text';
    if (item.node) text.append(inline(item.node));
    else text.textContent = item.raw;
    li.append(text);
    list.append(li);
  }
  wrap.append(list);
  root.append(wrap);
  return host;
}
