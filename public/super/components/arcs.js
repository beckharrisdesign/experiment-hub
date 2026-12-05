/*
 * The All case studies filter on Home (openspec change home-case-study-arcs,
 * design Decision 6; styles in site.css §18).
 *
 * Super publishes only a linked gallery's first view, with no view tabs
 * (checked 2026-12-04), so Notion views cannot be the filter. This pass reads
 * the arcs Katy sets in Notion instead: each index card shows Company, Year
 * and Arcs, and site.css hides the Arcs pills visually. From those pills it
 * builds a row of buttons between the section header and the gallery:
 *
 *   All 9 · Leadership 4 · Zero to one 3 · …
 *
 * Arcs are listed in the order they first appear on the cards, which is
 * Home order. Pressing one marks it alone with aria-pressed and hides the
 * cards without that arc. Nothing about which case sits in which arc lives
 * here; changing a case's Arcs in Notion changes the filter.
 *
 * Runs on every loader pass (Super changes pages without a reload) and is
 * idempotent: an index that already has its filter is left alone, unless the
 * cards changed underneath it, in which case the filter is rebuilt.
 */

const INDEX = 'main.page__index .notion-root > .notion-collection.inline';
const ALL = 'All';

/** The card's arcs: the pills of its third select property. */
export function cardArcs(card) {
  const selects = card.querySelectorAll('.notion-property__select');
  const arcs = selects[2];
  if (!arcs) return [];
  return [...arcs.querySelectorAll('.notion-pill')]
    .map((p) => (p.textContent || '').replace(/\s+/g, ' ').trim())
    .filter(Boolean);
}

/**
 * All, then each arc in first-appearance order, with its card count.
 * @returns {{ label: string, count: number }[]}
 */
export function arcCounts(cards) {
  const counts = new Map();
  for (const card of cards) {
    for (const arc of new Set(cardArcs(card))) counts.set(arc, (counts.get(arc) || 0) + 1);
  }
  return [{ label: ALL, count: cards.length }, ...[...counts].map(([label, count]) => ({ label, count }))];
}

/** Show only the cards in `arc` (All shows every card). */
export function applyFilter(filter, arc) {
  const collection = filter.nextElementSibling;
  for (const btn of filter.querySelectorAll('button[data-f]')) {
    btn.setAttribute('aria-pressed', String(btn.dataset.f === arc));
  }
  for (const card of collection?.querySelectorAll('.notion-collection-card') ?? []) {
    const show = arc === ALL || cardArcs(card).includes(arc);
    card.hidden = !show;
    card.classList.remove('bhd-arc-in');
    if (show) {
      void card.offsetWidth; // restart the fade-up
      card.classList.add('bhd-arc-in');
    }
  }
}

function signature(cards) {
  return cards.map((c) => `${c.id}:${cardArcs(c).join(',')}`).join('|');
}

/** Build (or rebuild) the filter for one index gallery. */
export function buildFilter(collection) {
  const doc = collection.ownerDocument;
  const cards = [...collection.querySelectorAll('.notion-collection-card')];
  const sig = signature(cards);
  const prev = collection.previousElementSibling;
  if (prev?.matches('ul.bhd-arc__filter')) {
    if (prev.dataset.sig === sig) return prev;
    prev.remove();
  }
  const entries = arcCounts(cards);
  if (entries.length < 2) return null; // no arcs set in Notion yet: no filter

  const ul = doc.createElement('ul');
  ul.className = 'bhd-arc__filter';
  ul.setAttribute('aria-label', 'Show case studies in');
  ul.dataset.sig = sig;
  for (const { label, count } of entries) {
    const li = doc.createElement('li');
    const btn = doc.createElement('button');
    btn.type = 'button';
    btn.dataset.f = label;
    btn.setAttribute('aria-pressed', String(label === ALL));
    const name = doc.createElement('span');
    name.textContent = label;
    const n = doc.createElement('span');
    n.className = 'n';
    n.textContent = String(count);
    btn.append(name, n);
    btn.addEventListener('click', () => applyFilter(ul, label));
    li.append(btn);
    ul.append(li);
  }
  collection.before(ul);
  return ul;
}

/** Everything this module does; safe to run on every pass. */
export function arcsPass(doc = document) {
  for (const collection of doc.querySelectorAll(INDEX)) buildFilter(collection);
}
