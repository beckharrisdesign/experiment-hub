import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

// Katy, 2026-12-04: case-study heroes are served from the Notion page cover,
// not swapped in by code. /rebuilding-a-design-function used to draw
// hero/rebuilding.png over its cover and hide the Notion image.
const css = readFileSync(resolve(__dirname, '../../public/super/site.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

describe('site.css: case-study heroes come from Notion', () => {
  it('has no per-page cover override for Rebuilding', () => {
    expect(css).not.toMatch(/page__rebuilding-a-design-function[^{]*\.notion-header__cover/);
    expect(css).not.toContain('hero/rebuilding.png');
  });
});
