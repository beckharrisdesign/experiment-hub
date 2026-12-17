import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * portfolio-band-progression, spec requirement 4: one named set of band
 * tokens. Every colour lives once in site.css §1 (the first :root block);
 * outside it, rules and section sets (--close-*, --rb-*, --th-*, --ab-*,
 * --arc-*, --ex-*) only point at those tokens.
 */
const CSS = readFileSync(resolve(__dirname, '../../public/super/site.css'), 'utf8');
const stripComments = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, '');
const code = stripComments(CSS);
const rootStart = code.indexOf(':root {');
const rootEnd = code.indexOf('\n}', rootStart);
const tokens = code.slice(rootStart, rootEnd);
const rest = code.slice(0, rootStart) + code.slice(rootEnd);

/** Black and white are not band colours: shadows, scrims, image grounds. */
const NEUTRAL = /^#(000|fff|000000|ffffff)$/i;

describe('site.css colour tokens', () => {
  it('has no hex colour outside §1 except black and white', () => {
    const found = [...rest.matchAll(/#[0-9a-f]{3,8}\b/gi)].map((m) => m[0]).filter((h) => !NEUTRAL.test(h));
    expect(found).toEqual([]);
  });

  it('has no literal rgb() triple outside §1 except black and white', () => {
    const found = [...rest.matchAll(/rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/g)]
      .map((m) => m.slice(1, 4).join(' '))
      .filter((t) => t !== '0 0 0' && t !== '255 255 255');
    expect(found).toEqual([]);
  });

  it('retires the old greens and aquas from §1 too', () => {
    for (const hex of ['#ADDFE3', '#A3DADF', '#2F3636', '#173638', '#143639', '#163031', '#204243', '#102D2F', '#1E474B']) {
      expect(tokens.toUpperCase()).not.toContain(hex);
    }
  });

  it('points every section-set colour at a token', () => {
    const decls = [...code.matchAll(/--(close|rb|th|ab|arc|ex)-[\w-]+\s*:\s*([^;]+);/g)];
    const colourish = decls.filter(([, , v]) => /#|rgb|var\(--(band|ink|card|accent)/.test(v));
    expect(colourish.length).toBeGreaterThan(20);
    const literal = colourish.filter(([, , v]) => /#[0-9a-f]{3,8}\b|rgba?\(\s*\d/i.test(v) && !/var\(/.test(v));
    expect(literal.map((m) => m[0])).toEqual([]);
  });
});
