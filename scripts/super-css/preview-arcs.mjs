#!/usr/bin/env node
/**
 * Preview the home-case-study-arcs styles before Notion changes.
 *
 * Loads a live beckharrisdesign.com page, serves public/super/* from this
 * checkout in place of labs.beckharrisdesign.com/super/*, swaps in a fixture
 * of the target Notion markup, and screenshots it at each width.
 *
 *   node scripts/super-css/preview-arcs.mjs [outDir]
 *
 * Writes home-<width>.png, home-<width>-filtered.png (first arc pressed)
 * and arc-<width>.png. Fixtures:
 * tests/fixtures/super/home-arcs.html, tests/fixtures/super/arc-page.html.
 */
import { createRequire } from 'node:module';
import { readFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const require = createRequire(join(root, 'package.json'));
const { chromium } = require('@playwright/test');

const out = resolve(process.argv[2] ?? join(tmpdir(), 'preview-arcs'));
mkdirSync(out, { recursive: true });
const WIDTHS = [1440, 1100, 820, 560, 390];

const article = (file) => {
  const html = readFileSync(join(root, 'tests/fixtures/super', file), 'utf8');
  return {
    main: html.match(/<main class="([^"]+)"/)[1],
    inner: html.match(/<article[^>]*>([\s\S]*)<\/article>/)[1],
    title: html.match(/<h1 class="notion-header__title">([^<]*)</)?.[1] ?? null,
  };
};

async function page(browser, width) {
  const p = await browser.newPage({ viewport: { width, height: 900 } });
  await p.route('https://labs.beckharrisdesign.com/super/**', (route) => {
    const path = new URL(route.request().url()).pathname.replace(/^\/super\//, '');
    try {
      const body = readFileSync(join(root, 'public/super', path));
      const type = path.endsWith('.css') ? 'text/css' : path.endsWith('.js') ? 'text/javascript' : undefined;
      return route.fulfill({ body, contentType: type });
    } catch {
      return route.continue();
    }
  });
  return p;
}

// Load every image (lazy ones included) before the screenshot.
async function settle(p) {
  await p.evaluate(async () => {
    const imgs = [...document.querySelectorAll('img')];
    imgs.forEach((i) => (i.loading = 'eager'));
    await Promise.all(imgs.map((i) => (i.complete ? null : new Promise((r) => { i.onload = i.onerror = r; setTimeout(r, 5000); }))));
  });
  await p.waitForTimeout(400);
}

const browser = await chromium.launch();
const home = article('home-arcs.html');
const arc = article('arc-page.html');

for (const width of WIDTHS) {
  // Home: replace the live "Case studies" section with the target markup.
  const p = await page(browser, width);
  await p.goto('https://beckharrisdesign.com/', { waitUntil: 'networkidle' });
  const box = await p.evaluate((inner) => {
    const h = [...document.querySelectorAll('h4')].find((e) => e.textContent.trim() === 'Case studies');
    let start = h;
    while (start && !start.classList.contains('notion-divider')) start = start.previousElementSibling;
    let end = h;
    while (end && !end.classList.contains('notion-column-list')) end = end.nextElementSibling;
    const tpl = document.createElement('template');
    tpl.innerHTML = inner;
    const first = tpl.content.firstElementChild;
    const nodes = [];
    for (let n = start; n; n = n.nextElementSibling) {
      nodes.push(n);
      if (n === end) break;
    }
    start.before(tpl.content);
    nodes.forEach((n) => n.remove());
    const top = document.getElementById(first.id).getBoundingClientRect().top + scrollY;
    const last = document.getElementById('block-gall').getBoundingClientRect();
    return { top, bottom: last.bottom + scrollY };
  }, home.inner);
  await settle(p);
  await p.screenshot({
    path: join(out, `home-${width}.png`),
    fullPage: true,
    clip: { x: 0, y: Math.max(0, box.top - 48), width, height: box.bottom - box.top + 96 },
  });
  // The same section with the filter on its second entry (the first arc).
  const pressed = await p.evaluate(() => {
    const b = document.querySelectorAll('ul.bhd-arc__filter button')[1];
    b?.click();
    return b?.dataset.f ?? null;
  });
  if (pressed) {
    await p.waitForTimeout(500);
    const all = await p.evaluate(() => {
      const f = document.querySelector('ul.bhd-arc__filter').getBoundingClientRect();
      const g = document.getElementById('block-gall').getBoundingClientRect();
      return { top: f.top + scrollY, bottom: g.bottom + scrollY };
    });
    await p.screenshot({
      path: join(out, `home-${width}-filtered.png`),
      fullPage: true,
      clip: { x: 0, y: Math.max(0, all.top - 120), width, height: all.bottom - all.top + 168 },
    });
  }
  await p.close();

  // Arc page: a Home child page with its content replaced.
  const q = await page(browser, width);
  await q.goto('https://beckharrisdesign.com/projects-by-theme', { waitUntil: 'networkidle' });
  await q.evaluate(({ main, inner, title }) => {
    document.querySelector('main').className = main;
    document.querySelector('.notion-root').innerHTML = inner;
    if (title) document.querySelector('.notion-header__title').textContent = title;
  }, arc);
  await settle(q);
  await q.screenshot({ path: join(out, `arc-${width}.png`), fullPage: true });
  await q.close();
}
await browser.close();
console.log(`wrote ${WIDTHS.length * 2} screenshots to ${out}`);
