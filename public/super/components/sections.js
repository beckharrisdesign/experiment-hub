/*
 * Alternating body sections for beckharrisdesign.com
 * (portfolio-band-progression, design.md decision 5).
 *
 * Super renders each Notion H2 and the blocks under it as flat siblings of
 * .notion-root, with no section container, so CSS alone can't tell where a
 * section starts or ends. This pass marks every block of each odd section
 * (the 2nd, 4th …) with data-bhd-band="b"; site.css paints those blocks
 * full width in --band-300 over the --band-250 page. It never moves, wraps
 * or removes a block (React owns them, §13's rule): it only sets an
 * attribute.
 *
 *   A section starts at an H2, or at the empty anchor <span> Notion puts
 *   right before it. It runs to the next H2.
 *   Blocks already painted as a band (the hero, any other border-image
 *   band) are skipped and never counted.
 *   The pass stops at the closing blocks closing.js marks
 *   ([data-bhd-related], [data-bhd-cta]).
 *   A page with no H2 is left alone.
 *
 * Idempotent: the loader runs it on every DOM pass. Each pass clears its own
 * marks first, so the band test below sees only other rules' paint.
 */

const ATTR = 'data-bhd-band';

/** Painted by another rule (hero, closing): its border-image is set. */
function paintedBand(el) {
  const view = el.ownerDocument.defaultView;
  if (!view) return false;
  const src = view.getComputedStyle(el).borderImageSource;
  return Boolean(src) && src !== 'none';
}

const isH2 = (el) => el != null && el.matches('h2');
const isAnchor = (el) => el.matches('.notion-heading__anchor');
const isClosing = (el) => el.hasAttribute('data-bhd-related') || el.hasAttribute('data-bhd-cta');

/**
 * Mark the odd body sections under `root`. Returns the number of body
 * sections found.
 * @param {Element} root  .notion-root
 * @param {(el: Element) => boolean} [isBanded]  painted by another band rule
 */
export function markSections(root, isBanded = paintedBand) {
  const kids = [...root.children];
  for (const el of kids) if (el.hasAttribute(ATTR)) el.removeAttribute(ATTR);

  // Read every block's band paint before marking any: a mark is itself
  // painted (site.css), so reading as we go would count our own paint as
  // another band and flip every section after the first mark.
  const banded = kids.map((el) => isBanded(el));

  let index = -1;
  for (let i = 0; i < kids.length; i++) {
    const el = kids[i];
    if (isClosing(el)) break;
    if (banded[i]) continue;
    const startsAtAnchor = isAnchor(el) && isH2(kids[i + 1]) && !banded[i + 1];
    const startsAtHeading = isH2(el) && !(i > 0 && isAnchor(kids[i - 1]) && !banded[i - 1]);
    if (startsAtAnchor || startsAtHeading) index++;
    if (index >= 0 && index % 2 === 1) el.setAttribute(ATTR, 'b');
  }
  return index + 1;
}

/** Loader entry point: every .notion-root on the page. */
export function sectionsPass(doc = document) {
  for (const root of doc.querySelectorAll('.super-content .notion-root')) markSections(root);
}
