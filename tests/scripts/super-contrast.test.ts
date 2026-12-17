import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { readTokens, contrastPairs, ratio, over } from '../../scripts/super-css/contrast.mjs';

/**
 * portfolio-band-progression, spec requirement 3: every text colour passes
 * AA (4.5:1) on every band and on a 6% card over each body step. The check
 * reads the real §1 tokens from site.css, so a token edit that breaks
 * contrast fails here before it ships.
 */
const CSS = readFileSync(resolve(__dirname, '../../public/super/site.css'), 'utf8');

describe('contrast math', () => {
  it('matches WCAG for known pairs', () => {
    expect(ratio('#000000', '#FFFFFF')).toBeCloseTo(21, 1);
    expect(ratio('#99C9CC', '#1A3233')).toBeCloseTo(7.48, 1);
  });
  it('composites a translucent card over a ground', () => {
    expect(over('#D6E6E4', 0.06, '#264A4D').toUpperCase()).toBe('#315356');
  });
});

describe('band tokens in site.css §1', () => {
  const tokens = readTokens(CSS);

  it('defines the round 7 scale', () => {
    expect(tokens).toMatchObject({
      'band-100': '#0B191A',
      'band-200': '#1A3233',
      'band-250': '#203E40',
      'band-300': '#264A4D',
      'ink-800': '#99C9CC',
      'ink-900': '#B8E3E5',
      'ink-1000': '#D9FDFF',
      'ink-body': '#D6E6E4',
    });
    expect(tokens['card-overlay-alpha']).toBe(0.06);
  });

  it('passes AA for every text colour on every ground and card', () => {
    const pairs = contrastPairs(tokens);
    expect(pairs.length).toBe(4 * 6);
    const failing = pairs.filter((p) => p.ratio < 4.5);
    expect(failing).toEqual([]);
  });

  it('has muted on a card over 300 as the lowest pair, about 4.63:1', () => {
    const lowest = contrastPairs(tokens).sort((a, b) => a.ratio - b.ratio)[0];
    expect(lowest.text).toBe('ink-800');
    expect(lowest.ground).toBe('card over band-300');
    expect(lowest.ratio).toBeCloseTo(4.63, 1);
  });
});
