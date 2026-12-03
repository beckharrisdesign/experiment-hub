/*
 * Image captions on beckharrisdesign.com: placement markers.
 *
 * site.css §15 puts every Notion image caption below its image, in the left
 * third of the image's width. To place one in the middle or right third,
 * start the caption in Notion with a marker:
 *
 *   [middle] One set of principles, projected into code, Figma and …
 *   [right] Verified releases on public npm.
 *
 * This pass removes the marker from the caption (and from the image's alt
 * text, which Super fills from the caption) and adds .bhd-caption--middle or
 * .bhd-caption--right. `[left]` is accepted and only removed. It runs on
 * every loader pass, so client-side navigation is covered, and it is
 * idempotent: a caption without a marker is left alone.
 */

const MARK = /^\s*\[(left|middle|right)\]\s*/i;

/** @param {Element} cap  figcaption.notion-caption */
export function placeCaption(cap) {
  const walker = cap.ownerDocument.createTreeWalker(cap, 4 /* NodeFilter.SHOW_TEXT */);
  let first = /** @type {Text | null} */ (walker.nextNode());
  while (first && !(first.textContent || '').trim()) first = /** @type {Text | null} */ (walker.nextNode());
  if (!first) return null;
  const m = (first.textContent || '').match(MARK);
  if (!m) return null;
  const where = m[1].toLowerCase();
  first.textContent = (first.textContent || '').replace(MARK, '');
  cap.classList.remove('bhd-caption--middle', 'bhd-caption--right');
  if (where !== 'left') cap.classList.add(`bhd-caption--${where}`);
  const img = cap.parentElement?.querySelector('img[alt]');
  if (img && MARK.test(img.getAttribute('alt') || '')) {
    img.setAttribute('alt', (img.getAttribute('alt') || '').replace(MARK, ''));
  }
  return where;
}

/** Everything this module does; safe to run on every pass. */
export function captionsPass(doc = document) {
  for (const cap of doc.querySelectorAll('.notion-image > figcaption.notion-caption')) placeCaption(cap);
}
