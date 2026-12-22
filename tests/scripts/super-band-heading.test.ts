import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * portfolio-band-progression, task 3.14: a marked H2's band paint must not
 * reach down over the block below it. Super positions its headings, so the
 * H2's border-image paints after the next block's text and clipped its first
 * line (Use the Force, 2026-12-18). The H2 keeps its upward reach only.
 */
const CSS = readFileSync(resolve(__dirname, '../../public/super/site.css'), 'utf8')
  .replace(/\/\*[\s\S]*?\*\//g, '');

describe('site.css band paint on marked headings', () => {
  it('gives a marked H2 no downward outset', () => {
    const rule = CSS.match(/\.notion-root\s*>\s*h2\[data-bhd-band="b"\]\s*\{([^}]*)\}/);
    expect(rule).not.toBeNull();
    const outset = rule![1].match(/border-image-outset\s*:\s*([^;]+);/);
    expect(outset).not.toBeNull();
    const parts = outset![1].trim().split(/\s+/);
    expect(parts).toEqual(['var(--band-gap-half)', '100vmax', '0']);
  });

  it('comes after the general band rule, so it wins', () => {
    const general = CSS.indexOf('.notion-root > [data-bhd-band="b"]');
    const heading = CSS.indexOf('.notion-root > h2[data-bhd-band="b"]');
    expect(general).toBeGreaterThan(-1);
    expect(heading).toBeGreaterThan(general);
  });
});
