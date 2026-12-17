#!/usr/bin/env node
/**
 * Contrast check for the portfolio band tokens (portfolio-band-progression,
 * spec requirement 3, design.md decision 9).
 *
 * Reads the §1 tokens from public/super/site.css and checks every text
 * colour (headings 1000, body, accent 900, muted 800) against every ground:
 * the four bands (100, 200, 250, 300) and a card (--card-overlay) over each
 * body step (250, 300). Anything under 4.5:1 is a failure.
 *
 *   node scripts/super-css/contrast.mjs          # table + exit 1 on a failure
 *   node scripts/super-css/contrast.mjs --json
 *
 * check.mjs runs the same check (contrastProblems) with its other checks.
 */
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
export const CSS_PATH = resolve(HERE, '../../public/super/site.css');
export const AA = 4.5;

const TEXT = ['ink-1000', 'ink-body', 'ink-900', 'ink-800'];
const BANDS = ['band-100', 'band-200', 'band-250', 'band-300'];
const CARD_GROUNDS = ['band-250', 'band-300'];

/** The first :root block, comments removed. */
function rootBlock(css) {
  const code = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const start = code.indexOf(':root {');
  return start < 0 ? '' : code.slice(start, code.indexOf('\n}', start));
}

/**
 * Hex band and ink tokens, plus the card overlay's colour and alpha.
 * @returns {Record<string, string|number>}
 */
export function readTokens(css) {
  const root = rootBlock(css);
  const out = {};
  for (const [, name, hex] of root.matchAll(/--((?:band|ink)-[\w]+)\s*:\s*(#[0-9a-fA-F]{6})\s*;/g)) {
    out[name] = hex.toUpperCase();
  }
  const card = root.match(/--card-overlay\s*:\s*rgb\(\s*var\(--([\w-]+)-rgb\)\s*\/\s*([\d.]+)\s*\)/);
  if (card) {
    out['card-overlay-colour'] = out[card[1]];
    out['card-overlay-alpha'] = Number(card[2]);
  }
  return out;
}

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const lin = (c) => ((c /= 255) <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const lum = (hex) => {
  const [r, g, b] = rgb(hex).map(lin);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/** WCAG contrast ratio of two opaque hex colours. */
export function ratio(a, b) {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** `fg` at `alpha` composited over `bg`, as hex. */
export function over(fg, alpha, bg) {
  const f = rgb(fg);
  const g = rgb(bg);
  return '#' + f.map((c, i) => Math.round(alpha * c + (1 - alpha) * g[i]).toString(16).padStart(2, '0')).join('');
}

/** Every text × ground pair with its ratio. */
export function contrastPairs(tokens) {
  const grounds = BANDS.map((b) => ({ name: b, hex: tokens[b] }));
  for (const b of CARD_GROUNDS) {
    grounds.push({
      name: `card over ${b}`,
      hex:
        tokens['card-overlay-colour'] && tokens[b]
          ? over(tokens['card-overlay-colour'], tokens['card-overlay-alpha'], tokens[b])
          : undefined,
    });
  }
  const pairs = [];
  for (const t of TEXT) {
    for (const g of grounds) {
      if (!tokens[t] || !g.hex) {
        pairs.push({ text: t, ground: g.name, ratio: 0, missing: true });
        continue;
      }
      pairs.push({ text: t, ground: g.name, ratio: ratio(tokens[t], g.hex) });
    }
  }
  return pairs;
}

/** Human-readable problems, for check.mjs. */
export function contrastProblems(css) {
  return contrastPairs(readTokens(css))
    .filter((p) => p.ratio < AA)
    .map((p) =>
      p.missing
        ? `contrast: token missing for --${p.text} on ${p.ground}`
        : `contrast: --${p.text} on ${p.ground} is ${p.ratio.toFixed(2)}:1, under ${AA}:1`,
    );
}

function main() {
  const pairs = contrastPairs(readTokens(readFileSync(CSS_PATH, 'utf8')));
  if (process.argv.includes('--json')) console.log(JSON.stringify(pairs, null, 2));
  else {
    for (const p of [...pairs].sort((a, b) => a.ratio - b.ratio)) {
      console.log(`${p.ratio >= AA ? '✓' : '✗'} ${p.ratio.toFixed(2).padStart(5)}  --${p.text.padEnd(9)} on ${p.ground}`);
    }
  }
  process.exit(pairs.some((p) => p.ratio < AA) ? 1 : 0);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
