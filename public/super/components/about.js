/*
 * The About page on beckharrisdesign.com (the Notion page "Katy Harris",
 * /katy-harris): career track and minimap.
 *
 * The page's copy lives in Notion. Each company is an H2, then a two-column
 * list: the description and bullets on the left, and on the right one bold
 * role title and one date line per role, newest first ("Apr 2025 – Jul 2026
 * (1 yr 3 mos)", "2006 – Present"). The last H2, "Education", lists degrees
 * the same way.
 *
 * This pass reads that structure and only adds attributes, classes and its
 * own layer; it never moves or removes Super's nodes. site.css §17 does the
 * layout.
 *
 * - Roles: each title is marked data-bhd-role and its date data-bhd-when,
 *   with first/last/now flags, so §17 can draw the vertical track. A
 *   duration in brackets is wrapped in .bhd-dur (hidden).
 * - Related work: a paragraph or bullet in the left column that starts with
 *   a label (Case study, Talk, Course, Thesis), then a colon or dash, then a
 *   link, becomes a link block: data-bhd-lk, the label wrapped in .bhd-lk__k.
 * - Minimap: <aside class="bhd-map"> appended to <main>. A year spine with a
 *   dot per year and a label every 5 years; a bar per company in its own
 *   lane; dots where roles change; a filled cap on the current role. Labels
 *   link to their entry, and the entry in view lights its bar.
 *
 * The dates come from the page. LABEL and LANE below are presentation only:
 * a short map label and a lane for each known company. A company not listed
 * gets its own name (less any "(…)" and Inc/LLC) and the first free lane.
 */

const PAGE = 'page__katy-harris';
const LINK_KINDS = ['Case study', 'Talk', 'Course', 'Thesis'];
const LINK_RE = new RegExp(`^\\s*(${LINK_KINDS.join('|')})\\s*[:—–-]\\s*`, 'i');

const LABEL = {
  'Atlas Document Management': 'Atlas',
  'Carbonite (now OpenText)': 'Carbonite',
  'Northeastern University': 'Northeastern',
  'Fathom Information Design': 'Fathom',
  'Rhode Island School of Design': 'RISD critic',
  'Memento Security': 'Memento',
  MFA: 'RISD MFA',
};
const LANE = {
  'Beck Harris Design': 1,
  'Trill LLC': 2,
  'Trill Inc': 2,
  'Rhode Island School of Design': 2,
  MFA: 2,
  'Northeastern University': 3,
};

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const DATE = /^(?:([A-Za-z]{3})[a-z]*\.?\s+)?(\d{4})$/;

/** A year with its month as a fraction: Sep 2006 → 2006.667. */
const at = (y, m = 1) => y + (m - 1) / 12;

/** Today, as a fractional year. */
export function nowYear(date = new Date()) {
  return at(date.getFullYear(), date.getMonth() + 1);
}

/**
 * "Apr 2025 – Jul 2026 (1 yr 3 mos)", "2006 – Present", "2006 – 2009".
 * @returns {{ from: number, to: number, now: boolean } | null}
 */
export function parseRange(text, now = nowYear()) {
  const clean = String(text ?? '').replace(/\(.*?\)/g, '').trim();
  const parts = clean.split(/\s*[–—-]\s*/);
  if (parts.length !== 2) return null;
  const one = (s, end) => {
    if (/^present$/i.test(s)) return { v: now, now: true };
    const m = s.match(DATE);
    if (!m) return null;
    const month = m[1] ? MONTHS.indexOf(m[1].toLowerCase()) + 1 : end ? 12 : 1;
    if (month < 1) return null;
    return { v: at(Number(m[2]), month), now: false };
  };
  const a = one(parts[0], false);
  const b = one(parts[1], true);
  if (!a || !b || a.v > b.v) return null;
  return { from: a.v, to: b.v, now: b.now };
}

const text = (el) => (el?.textContent || '').replace(/\s+/g, ' ').trim();
const isTitle = (el) => el.matches('p') && !!el.querySelector('strong, b') && text(el) === text(el.querySelector('strong, b'));

/**
 * The page's entries: one per H2 that is followed by a column list whose
 * second column holds role/date pairs.
 * @param {Element} root  .notion-root
 */
export function aboutEntries(root) {
  const out = [];
  const kids = [...root.children];
  kids.forEach((h, i) => {
    if (!h.matches('h2')) return;
    const list = kids.slice(i + 1).find((el) => !el.matches('.notion-heading__anchor'));
    if (!list || !list.matches('.notion-column-list')) return;
    const cols = [...list.querySelectorAll(':scope > .notion-column')];
    if (cols.length < 2) return;
    const [body, track] = cols;
    const roles = [];
    const lines = [...track.children];
    lines.forEach((el, k) => {
      if (!isTitle(el)) return;
      const next = lines.slice(k + 1).find((n) => text(n));
      const when = next && !isTitle(next) ? parseRange(text(next)) : null;
      if (when) roles.push({ title: text(el), titleEl: el, whenEl: next, ...when });
    });
    if (!roles.length) return;
    const name = text(h);
    out.push({ name, heading: h, list, body, track, roles, school: /^education$/i.test(name) });
  });
  return out;
}

/** A heading's id, or that of the anchor Super puts just before it. */
export function headingId(h) {
  if (h.id) return h.id;
  const a = h.previousElementSibling;
  return a && a.matches('.notion-heading__anchor') ? a.id : '';
}

/** The short map label for a company (or a degree). */
export function shortLabel(name) {
  return LABEL[name] ?? name.replace(/\s*\(.*?\)\s*/g, ' ').replace(/,?\s+(Inc\.?|LLC)$/i, '').trim();
}

/**
 * The bars for the map: one per company, one per degree that overlaps the
 * working years. Lanes come from LANE, else the first lane that is free.
 */
export function mapRows(entries) {
  const rows = [];
  for (const e of entries) {
    if (e.school) {
      for (const r of e.roles) rows.push({ id: headingId(e.heading), name: shortLabel(r.title), key: r.title, from: r.from, to: r.to, roles: [r.from], now: r.now, school: true });
      continue;
    }
    const from = Math.min(...e.roles.map((r) => r.from));
    const to = Math.max(...e.roles.map((r) => r.to));
    // Role changes: every start but the first, oldest first.
    const starts = e.roles.map((r) => r.from).sort((a, b) => a - b);
    rows.push({ id: headingId(e.heading), name: shortLabel(e.name), key: e.name, from, to, roles: starts, now: e.roles.some((r) => r.now), school: false });
  }
  const work = rows.filter((r) => !r.school);
  if (!work.length) return [];
  const start = Math.min(...work.map((r) => r.from));
  const kept = rows.filter((r) => !r.school || r.to > start);
  const lanes = [];
  const fits = (l, r) => !(lanes[l] || []).some((o) => r.from < o.to - 1e-6 && o.from < r.to - 1e-6);
  for (const r of kept) {
    let l = LANE[r.key];
    if (l === undefined || !fits(l, r)) {
      l = 0;
      while (!fits(l, r)) l += 1;
    }
    r.lane = l;
    (lanes[l] ||= []).push(r);
  }
  return kept;
}

/** Wrap "(4 yrs 1 mo)" at the end of a date line in .bhd-dur. */
function wrapDuration(el) {
  if (el.querySelector('.bhd-dur')) return;
  const walker = el.ownerDocument.createTreeWalker(el, 4);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const m = (n.textContent || '').match(/^(.*?)(\s*\([^)]*\)\s*)$/);
    if (!m) continue;
    n.textContent = m[1];
    const span = el.ownerDocument.createElement('span');
    span.className = 'bhd-dur';
    span.textContent = m[2];
    n.after(span);
    return;
  }
}

/** Mark "Case study: <link>" paragraphs and bullets as link blocks. */
export function markLinks(body) {
  for (const el of body.querySelectorAll(':scope > p, :scope > ul > li, :scope > ol > li')) {
    if (el.hasAttribute('data-bhd-lk')) continue;
    const links = el.querySelectorAll('a[href]');
    if (links.length !== 1) continue;
    // The label's text node: directly in the block, or inside Super's
    // rich-text wrapper (.notion-semantic-string).
    let first = el.firstChild;
    while (first && first.nodeType === 1 && !first.matches('a')) first = first.firstChild;
    const m = first && first.nodeType === 3 ? (first.textContent || '').match(LINK_RE) : null;
    if (!m) continue;
    // The label, then the link and nothing else.
    if (text(el).slice(m[0].trim().length).replace(/^[:—–-]?\s*/, '') !== text(links[0])) continue;
    first.textContent = (first.textContent || '').slice(m[0].length);
    const k = el.ownerDocument.createElement('span');
    k.className = 'bhd-lk__k';
    k.textContent = m[1].charAt(0).toUpperCase() + m[1].slice(1).toLowerCase();
    el.prepend(k);
    el.setAttribute('data-bhd-lk', '');
  }
  // A list becomes a stack of link blocks only when every bullet is one;
  // a mixed list keeps its bullets and styles its link items one by one.
  for (const list of body.querySelectorAll(':scope > ul, :scope > ol')) {
    const items = [...list.children].filter((li) => li.matches('li'));
    setAttr(list, 'data-bhd-lks', items.length > 0 && items.every((li) => li.hasAttribute('data-bhd-lk')));
  }
}

function setAttr(el, name, on) {
  if (on && !el.hasAttribute(name)) el.setAttribute(name, '');
  if (!on && el.hasAttribute(name)) el.removeAttribute(name);
}

/** Mark one entry's blocks for site.css §17. */
export function markEntry(e) {
  setAttr(e.heading, 'data-bhd-xp-name', true);
  setAttr(e.list, 'data-bhd-xp', true);
  setAttr(e.body, 'data-bhd-xp-body', true);
  setAttr(e.track, 'data-bhd-track', true);
  setAttr(e.track, 'data-bhd-school', e.school);
  e.roles.forEach((r, i) => {
    setAttr(r.titleEl, 'data-bhd-role', true);
    setAttr(r.whenEl, 'data-bhd-when', true);
    for (const el of [r.titleEl, r.whenEl]) {
      setAttr(el, 'data-bhd-first', i === 0);
      setAttr(el, 'data-bhd-last', i === e.roles.length - 1);
      setAttr(el, 'data-bhd-now', r.now);
    }
    wrapDuration(r.whenEl);
  });
  // Notion's empty lines between blocks; only these are hidden.
  for (const el of e.body.querySelectorAll(':scope > .notion-text')) {
    setAttr(el, 'data-bhd-spacer', !text(el) && !el.querySelector('img, svg, iframe, video'));
  }
  markLinks(e.body);
}

/* ---------- the minimap ---------- */

const LINE = 20;   // px between map labels
const GAP = 4;     // px break at each end of a bar, so back-to-back bars part

/**
 * The map's markup for a plot `h` px tall.
 * @param {ReturnType<typeof mapRows>} rows
 */
export function plotHTML(rows, h, rem, now = nowYear()) {
  const top = Math.floor(now) + 1.2;
  const bottom = Math.floor(Math.min(...rows.map((r) => r.from))) + 0.5;
  const y = (v) => ((top - v) / (top - bottom)) * h;
  const laneX = (l) => (3.75 + l * 1.125) * rem;
  const labelX = 8.5 * rem;
  const esc = (s) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
  let out = '<div class="bhd-map__spine"></div>';
  for (let yr = Math.ceil(bottom); yr <= Math.floor(top); yr += 1) {
    out += `<div class="bhd-map__year" style="top:${y(yr)}px"></div>`;
    if (yr % 5 === 0) out += `<span class="bhd-map__yl" style="top:${y(yr)}px">${yr}</span>`;
  }
  // Labels sit at each bar's top, pushed apart so they never overlap.
  const labels = rows.map((r) => ({ r, want: y(r.to) + 6 })).sort((a, b) => a.want - b.want);
  let prev = -1e9;
  for (const l of labels) { l.at = Math.max(l.want, prev + LINE); prev = l.at; }
  if (prev > h - LINE / 2) { const d = prev - (h - LINE / 2); labels.forEach((l) => { l.at -= d; }); }
  for (const { r, at: ly } of labels) {
    const x = laneX(r.lane);
    const t = y(r.to);
    const b = y(r.from);
    const id = esc(r.id);
    out += `<div class="bhd-map__bar${r.school ? ' bhd-map__bar--school' : ''}" data-id="${id}" style="left:${x}px;top:${t + GAP}px;height:${Math.max(b - t - 2 * GAP, 4)}px"></div>`;
    for (const v of r.roles.slice(1)) out += `<div class="bhd-map__dot" data-id="${id}" style="left:${x}px;top:${y(v)}px"></div>`;
    if (r.now) out += `<div class="bhd-map__dot bhd-map__dot--now" data-id="${id}" style="left:${x}px;top:${t + GAP}px"></div>`;
    out += `<div class="bhd-map__lead" style="left:${x + 4}px;top:${ly}px;width:${Math.max(labelX - x - 8, 0)}px"></div>`;
    out += `<a class="bhd-map__label" href="#${id}" data-id="${id}" style="top:${ly}px">${esc(r.name)}</a>`;
  }
  return out;
}

let state = null;  // { main, aside, plot, rows, key, active, off }

function draw() {
  if (!state) return;
  const { plot, rows } = state;
  const h = plot.clientHeight;
  const rem = parseFloat(getComputedStyle(plot.ownerDocument.documentElement).fontSize) || 16;
  const sig = `${state.key}|${h}|${rem}`;
  if (!h || state.drawn === sig) return;
  state.drawn = sig;
  plot.innerHTML = plotHTML(rows, h, rem);
  light(state.active, true);
}

function light(id, force = false) {
  if (!state || (!force && id === state.active)) return;
  state.active = id;
  for (const el of state.plot.querySelectorAll('[data-id]')) setAttr(el, 'data-on', el.getAttribute('data-id') === id);
}

/** The entry whose heading was last passed by a line 35% down the window. */
function track() {
  if (!state) return;
  const win = state.main.ownerDocument.defaultView;
  const line = win.innerHeight * 0.35;
  let id = null;
  for (const r of state.rows) {
    if (r.school) continue;
    const h = state.main.ownerDocument.getElementById(r.id);
    if (h && h.getBoundingClientRect().top <= line) id = r.id;
  }
  light(id ?? state.rows[0]?.id ?? null);
}

function teardown() {
  if (!state) return;
  state.off();
  state.aside.remove();
  state.main.removeAttribute('data-bhd-about');
  state.main.style.removeProperty('--about-top');
  state.main.style.removeProperty('--about-h');
  state = null;
}

/**
 * Mark the page and keep the map. Safe to run on every pass.
 * @param {Document} doc
 */
export function aboutPass(doc = document) {
  const main = /** @type {HTMLElement | null} */ (doc.querySelector('main.super-content'));
  const root = main?.querySelector('.notion-root');
  if (!main || !root || !main.classList.contains(PAGE)) {
    if (state && state.main !== main) teardown();
    if (state && main && !main.classList.contains(PAGE)) teardown();
    return;
  }
  const entries = aboutEntries(root);
  if (!entries.length) { if (state) teardown(); return; }
  entries.forEach(markEntry);
  setAttr(main, 'data-bhd-about', true);

  const rows = mapRows(entries);
  const key = JSON.stringify(rows.map((r) => [r.id, r.name, r.lane, r.from, r.to, r.roles, r.now, r.school]));
  if (state && (state.main !== main || !state.aside.isConnected)) teardown();
  if (!state) {
    const aside = doc.createElement('aside');
    aside.className = 'bhd-map';
    aside.setAttribute('aria-label', 'Career timeline');
    const plot = doc.createElement('div');
    plot.className = 'bhd-map__plot';
    aside.append(plot);
    main.append(aside);
    const win = doc.defaultView;
    const onScroll = () => win.requestAnimationFrame(track);
    const onResize = () => win.requestAnimationFrame(() => { measure(); draw(); track(); });
    win.addEventListener('scroll', onScroll, { passive: true });
    win.addEventListener('resize', onResize, { passive: true });
    // A late font swap moves the headings: measure again once fonts load.
    let live = true;
    if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(() => { if (live) onResize(); });
    state = { main, aside, plot, rows, key, active: null, drawn: '', off: () => { live = false; win.removeEventListener('scroll', onScroll); win.removeEventListener('resize', onResize); } };
  }
  if (state.key !== key) { state.rows = rows; state.key = key; }
  measure();
  draw();
  track();
}

/** Where the experience runs: from the first entry to the Education entry. */
function measure() {
  if (!state) return;
  const { main } = state;
  const entries = aboutEntries(main.querySelector('.notion-root'));
  const work = entries.filter((e) => !e.school);
  if (!work.length) return;
  const origin = main.getBoundingClientRect().top;
  const top = Math.round(work[0].heading.getBoundingClientRect().top - origin);
  const last = work[work.length - 1].list;
  const h = Math.round(last.getBoundingClientRect().bottom - origin - top);
  if (main.style.getPropertyValue('--about-top') !== `${top}px`) main.style.setProperty('--about-top', `${top}px`);
  if (main.style.getPropertyValue('--about-h') !== `${h}px`) main.style.setProperty('--about-h', `${h}px`);
}
