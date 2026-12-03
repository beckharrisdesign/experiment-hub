/*
 * The top heroes on beckharrisdesign.com: Home, Consulting and Labs
 * (Katy, 2026-12-03, mocks "Landing page hero" and "Consulting and Labs
 * heroes"). site.css §16 sets the type, width and spacing; this file draws
 * the band behind the copy and, on Home, rotates it through case studies.
 *
 * Why a script: in Notion the hero is several sibling blocks (a heading or
 * column list, paragraphs, a button) with no box around them, so CSS alone
 * can't put one picture behind all of them. This pass:
 *
 *   1. Finds the hero: the run of blocks at the top of .notion-root up to the
 *      first divider or other non-hero block (Labs' callout).
 *   2. Writes its top and height on <main> as --top-hero-top / --top-hero-h,
 *      marks <main data-bhd-top="rotate" | "still">, and marks the first and
 *      last hero blocks, which site.css pads (96px top, 128px bottom).
 *   3. Adds one layer, <div class="bhd-top">, as the last child of <main>:
 *      the ground, the art, the scrim and (Home only) the controls.
 *
 * Where the Home images come from: the page's own Case studies gallery
 * (the first gallery on the page).
 * Each gallery card gives a picture (its card image), a title and a link, in
 * the gallery's order, so the hero follows whatever Katy shows there. No
 * gallery, no rotation: the band keeps the blueprint drawing.
 *
 * Nothing Super renders is moved or removed; the pass only adds attributes
 * and its own layer, and it is idempotent, so the loader can call it on
 * every DOM pass (Super swaps <main> on navigation without a reload).
 * Without the script, §16 falls back to painting the band per block.
 */

/** Pages with a top hero, and whether it rotates. */
const PAGES = { index: 'rotate', 'bhd-consultation': 'still', 'bhd-labs': 'still' };
/** What a top hero is made of. */
const KIND = '.notion-heading__anchor, .notion-heading, .notion-text, .notion-button, .notion-column-list';
const ART = 'https://labs.beckharrisdesign.com/super/hero/blueprint.png';
export const INTERVAL = 8000;

/** @param {Element} main */
export function topHeroKind(main) {
  const page = [...main.classList].find((c) => c.startsWith('page__'))?.slice('page__'.length);
  return (page && PAGES[page]) || null;
}

/**
 * The hero's blocks: the opening run of headings, text, buttons and (Home's
 * title) a column list, up to the first block of any other kind. A column
 * list ends the run unless it is the first block.
 * @param {Element} main
 */
export function topHeroRun(main) {
  const root = main.querySelector('.notion-root');
  const blocks = [];
  for (const child of root ? root.children : []) {
    if (!child.matches(KIND)) break;
    if (child.matches('.notion-column-list') && blocks.length) break;
    if (child.matches('.notion-heading__anchor')) continue;   // no box of its own
    blocks.push(child);
  }
  // Trailing empty spacers and anchors aren't hero: §16 hides spacers, and
  // the band must end at the last block with something in it.
  const empty = (el) => !el.matches('.notion-button, .notion-column-list') && !(el.textContent || '').trim();
  while (blocks.length && empty(blocks[blocks.length - 1])) blocks.pop();
  return blocks;
}

/**
 * The case studies to rotate through: Home's gallery cards, in order.
 * @param {ParentNode} root
 * @returns {{ href: string, title: string, src: string }[]}
 */
export function heroSlides(root) {
  const out = [];
  // The first gallery on the page: Home's Case studies. Later galleries
  // (other projects) stay out of the hero.
  const gallery = root.querySelector('.notion-collection-gallery');
  for (const card of gallery ? gallery.querySelectorAll('.notion-collection-card.gallery') : []) {
    const a = card.querySelector('a.notion-collection-card__anchor[href]');
    const img = card.querySelector('img');
    const src = img && (img.getAttribute('src') || '');
    if (!a || !src) continue;
    const title = (a.textContent || '').trim();
    out.push({ href: a.getAttribute('href') || '', title, src: bigger(src) });
  }
  return out;
}

/** Super's image URLs take ?width=; ask for one wide enough for the band. */
function bigger(src) {
  try {
    const u = new URL(src, 'https://beckharrisdesign.com');
    if (u.searchParams.has('width')) u.searchParams.set('width', '1920');
    return u.href;
  } catch {
    return src;
  }
}

const ICON = {
  pause: '<svg viewBox="0 0 12 12" aria-hidden="true"><rect x="2" y="1" width="3" height="10" rx="1"/><rect x="7" y="1" width="3" height="10" rx="1"/></svg>',
  play: '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M3 1.5v9l7.5-4.5z"/></svg>',
  prev: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
  next: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>',
};

/**
 * The layer behind the hero. Still: the blueprint drawing. Rotating: one
 * <img> per case study, plus the dots, pause, arrows and project tag.
 * @param {Document} doc
 * @param {{ href: string, title: string, src: string }[]} slides  empty for a still hero
 */
export function layerElement(doc, slides) {
  const layer = doc.createElement('div');
  layer.className = 'bhd-top';
  const art = doc.createElement('div');
  art.className = 'bhd-top__art';
  art.setAttribute('aria-hidden', 'true');
  layer.append(art);
  if (!slides.length) {
    const img = doc.createElement('img');
    img.className = 'bhd-top__still';
    img.src = ART;
    img.alt = '';
    art.append(img);
    return layer;
  }
  layer.classList.add('bhd-top--rotate');
  layer.setAttribute('role', 'region');
  layer.setAttribute('aria-roledescription', 'carousel');
  layer.setAttribute('aria-label', 'Selected work');
  slides.forEach((s, i) => {
    const img = doc.createElement('img');
    img.className = 'bhd-top__slide';
    img.src = s.src;
    img.alt = '';
    img.decoding = 'async';
    if (i) img.loading = 'lazy';
    art.append(img);
  });
  const btn = (cls, label, html) => {
    const b = doc.createElement('button');
    b.type = 'button';
    b.className = cls;
    b.setAttribute('aria-label', label);
    b.innerHTML = html;
    return b;
  };
  const dots = doc.createElement('div');
  dots.className = 'bhd-top__dots';
  dots.setAttribute('role', 'group');
  dots.setAttribute('aria-label', 'Choose a case study');
  slides.forEach((s) => dots.append(btn('bhd-top__dot', s.title, '')));
  dots.append(btn('bhd-top__pause', 'Pause rotation', ICON.pause));
  const tag = doc.createElement('a');
  tag.className = 'bhd-top__tag';
  tag.innerHTML = '<b></b><span aria-hidden="true">→</span>';
  layer.append(
    btn('bhd-top__arrow bhd-top__arrow--prev', 'Previous case study', ICON.prev),
    btn('bhd-top__arrow bhd-top__arrow--next', 'Next case study', ICON.next),
    dots,
    tag,
  );
  return layer;
}

/**
 * Rotation for one layer. Starts paused under reduced motion, and never runs
 * at 900px and below (§16 shows the first image only there). Hovering or
 * focusing a control or the tag holds it; leaving resumes it.
 * @param {HTMLElement} layer
 * @param {{ href: string, title: string, src: string }[]} slides
 * @param {Window} win
 */
export function startRotation(layer, slides, win) {
  const imgs = [...layer.querySelectorAll('.bhd-top__slide')];
  const dots = [...layer.querySelectorAll('.bhd-top__dot')];
  const pause = /** @type {HTMLButtonElement} */ (layer.querySelector('.bhd-top__pause'));
  const tag = /** @type {HTMLAnchorElement} */ (layer.querySelector('.bhd-top__tag'));
  const small = win.matchMedia('(max-width: 900px)');
  const still = win.matchMedia('(prefers-reduced-motion: reduce)');
  let i = 0;
  let timer = 0;
  let paused = still.matches;
  let held = false;
  const show = (n) => {
    i = (n + imgs.length) % imgs.length;
    imgs.forEach((e, k) => e.classList.toggle('is-on', k === i));
    dots.forEach((e, k) => e.setAttribute('aria-current', String(k === i)));
    tag.href = slides[i].href;
    tag.firstElementChild.textContent = slides[i].title;
    tag.setAttribute('aria-label', `Read the case study: ${slides[i].title}`);
  };
  const run = () => {
    win.clearInterval(timer);
    timer = 0;
    if (small.matches) {
      show(0);
      return;
    }
    if (!paused && !held) timer = win.setInterval(() => show(i + 1), INTERVAL);
  };
  const setPaused = (v) => {
    paused = v;
    pause.innerHTML = v ? ICON.play : ICON.pause;
    pause.setAttribute('aria-label', v ? 'Play rotation' : 'Pause rotation');
    run();
  };
  dots.forEach((d, k) => d.addEventListener('click', () => { show(k); run(); }));
  layer.querySelector('.bhd-top__arrow--prev').addEventListener('click', () => { show(i - 1); run(); });
  layer.querySelector('.bhd-top__arrow--next').addEventListener('click', () => { show(i + 1); run(); });
  pause.addEventListener('click', () => setPaused(!paused));
  for (const c of layer.querySelectorAll('.bhd-top__dots, .bhd-top__arrow, .bhd-top__tag')) {
    c.addEventListener('mouseenter', () => { held = true; run(); });
    c.addEventListener('mouseleave', () => { held = false; run(); });
    c.addEventListener('focusin', () => { held = true; run(); });
    c.addEventListener('focusout', () => { held = false; run(); });
  }
  small.addEventListener('change', run);
  show(0);
  setPaused(paused);
  return () => win.clearInterval(timer);
}

let stopRotation = null;

/**
 * Measure the hero and keep its layer. Safe to run on every pass.
 * @param {Document} doc
 */
export function topHeroPass(doc = document) {
  const main = /** @type {HTMLElement | null} */ (doc.querySelector('main.super-content'));
  if (!main) return;
  const kind = topHeroKind(main);
  const blocks = kind ? topHeroRun(main) : [];
  const old = /** @type {HTMLElement | null} */ (main.querySelector(':scope > .bhd-top'));
  for (const el of main.querySelectorAll('[data-bhd-top-first], [data-bhd-top-last]')) {
    if (el !== blocks[0]) el.removeAttribute('data-bhd-top-first');
    if (el !== blocks[blocks.length - 1]) el.removeAttribute('data-bhd-top-last');
  }
  if (!blocks.length) {
    if (stopRotation) stopRotation();
    stopRotation = null;
    if (old) old.remove();
    delete main.dataset.bhdTop;
    main.style.removeProperty('--top-hero-top');
    main.style.removeProperty('--top-hero-h');
    main.style.removeProperty('--top-hero-cta-y');
    main.style.removeProperty('--top-hero-cta-x');
    main.style.removeProperty('--top-hero-dots-w');
    main.removeAttribute('data-bhd-top-row');
    return;
  }
  if (!blocks[0].hasAttribute('data-bhd-top-first')) blocks[0].setAttribute('data-bhd-top-first', '');
  const last = blocks[blocks.length - 1];
  if (!last.hasAttribute('data-bhd-top-last')) last.setAttribute('data-bhd-top-last', '');
  if (main.dataset.bhdTop !== kind) main.dataset.bhdTop = kind;

  const slides = kind === 'rotate' ? heroSlides(main) : [];
  // Rebuild when any slide's image, title or link changes.
  const want = JSON.stringify(slides);
  if (!old || old.dataset.slides !== want) {
    if (stopRotation) stopRotation();
    stopRotation = null;
    if (old) old.remove();
    const layer = layerElement(doc, slides);
    layer.dataset.slides = want;
    main.append(layer);
    if (slides.length && doc.defaultView) stopRotation = startRotation(layer, slides, doc.defaultView);
  }

  const origin = main.getBoundingClientRect().top;
  const top = Math.round(blocks[0].getBoundingClientRect().top - origin);
  const h = Math.round(last.getBoundingClientRect().bottom - origin - top);
  if (main.style.getPropertyValue('--top-hero-top') !== `${top}px`) main.style.setProperty('--top-hero-top', `${top}px`);
  if (main.style.getPropertyValue('--top-hero-h') !== `${h}px`) main.style.setProperty('--top-hero-h', `${h}px`);

  // The controls sit on the button's line: its middle (from the band's top)
  // and its right edge (from main's left). No button, no row: the controls
  // fall back to the band's bottom edge.
  const pill = last.matches('.notion-button') ? last.querySelector('.notion-button__content, a') : null;
  const box = pill && pill.getBoundingClientRect();
  const left = main.getBoundingClientRect().left;
  setVar(main, '--top-hero-cta-y', box && box.height ? `${Math.round(box.top + box.height / 2 - origin - top)}px` : null);
  setVar(main, '--top-hero-cta-x', box && box.height ? `${Math.round(box.right - left)}px` : null);
  // The dots' width, so the tag can sit just left of them on that row.
  const dots = main.querySelector(':scope > .bhd-top .bhd-top__dots');
  const dw = dots ? Math.round(dots.getBoundingClientRect().width) : 0;
  setVar(main, '--top-hero-dots-w', dw ? `${dw}px` : null);
  const row = !!(box && box.height);
  if (row !== main.hasAttribute('data-bhd-top-row')) main.toggleAttribute('data-bhd-top-row', row);
}

function setVar(el, name, value) {
  if (value === null) { if (el.style.getPropertyValue(name)) el.style.removeProperty(name); return; }
  if (el.style.getPropertyValue(name) !== value) el.style.setProperty(name, value);
}

/**
 * Re-measure when the window or the fonts change the layout; the loader's
 * MutationObserver only sees DOM changes. Call once.
 * @param {Window} win
 */
export function startTopHero(win = window) {
  let ticking = false;
  const again = () => {
    if (ticking) return;
    ticking = true;
    win.requestAnimationFrame(() => { ticking = false; topHeroPass(win.document); });
  };
  win.addEventListener('resize', again, { passive: true });
  // The arrows show while the pointer is over the band: by position, since
  // the band is a layer that ignores the pointer.
  const hover = (e) => {
    const layer = win.document.querySelector('main.super-content > .bhd-top');
    if (!layer) return;
    const r = layer.getBoundingClientRect();
    const inside = e.type !== 'pointerleave' && e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    if (inside !== layer.hasAttribute('data-hover')) layer.toggleAttribute('data-hover', inside);
  };
  win.addEventListener('pointermove', hover, { passive: true });
  win.document.documentElement.addEventListener('pointerleave', hover);
  win.addEventListener('load', again);
  if (win.document.fonts) win.document.fonts.ready.then(again);
  topHeroPass(win.document);
}
