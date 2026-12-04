/**
 * elk-wall-art-pack, spec kit-product-types: the type helpers every route uses,
 * and the generator refusing a type it has no scenes for.
 */
import { describe, it, expect } from 'vitest';
import {
  PRODUCT_TYPES,
  PACK_ITEMS,
  parseProductType,
  requireProductType,
  orderProductType,
  VIBES,
  parseVibe,
  requireVibe,
  orderVibe,
} from '@/lib/etsy-listing-kit/config';
import { generatePack } from '@/lib/etsy-listing-kit/generator';

describe('parseProductType', () => {
  it('accepts the two known types', () => {
    expect(parseProductType('embroidery')).toBe('embroidery');
    expect(parseProductType('wall-art')).toBe('wall-art');
  });

  it('returns null for anything else', () => {
    for (const v of [null, undefined, '', 'Embroidery', 'wall_art', 'print', 3, {}]) {
      expect(parseProductType(v)).toBeNull();
    }
  });
});

describe('requireProductType', () => {
  it('passes embroidery through', () => {
    expect(requireProductType('embroidery')).toEqual({ type: 'embroidery' });
  });

  it('refuses a missing or unknown type with a plain error', () => {
    for (const v of [null, '', 'canvas']) {
      const r = requireProductType(v);
      expect('error' in r && r.error).toMatch(/choose what you’re selling/i);
    }
  });

  it('passes wall art through now its scenes exist (PR 2)', () => {
    expect(requireProductType('wall-art')).toEqual({ type: 'wall-art' });
  });
});

describe('orderProductType', () => {
  it('reads the stored type, and treats null (pre-036 upload rows) as embroidery', () => {
    expect(orderProductType('wall-art')).toBe('wall-art');
    expect(orderProductType('embroidery')).toBe('embroidery');
    expect(orderProductType(null)).toBe('embroidery');
  });
});

describe('PACK_ITEMS', () => {
  it('lists six items for every type', () => {
    for (const t of PRODUCT_TYPES) expect(PACK_ITEMS[t]).toHaveLength(6);
  });
});

describe('generatePack', () => {
  it('refuses a wall-art pack without a vibe', async () => {
    await expect(generatePack(Buffer.from('x'), 'wall-art')).rejects.toThrow(/vibe/);
  });
});

describe('vibes', () => {
  it('parses the three launch vibes and nothing else', () => {
    for (const v of VIBES) expect(parseVibe(v)).toBe(v);
    for (const v of [null, undefined, '', 'Japandi', 'boho', 'warm-cozy', 1]) expect(parseVibe(v)).toBeNull();
  });

  it('preselects Japandi first, as decision 11 orders them', () => {
    expect(VIBES[0]).toBe('japandi');
  });

  it('requires a known vibe for wall art and ignores one for embroidery', () => {
    expect(requireVibe('wall-art', 'dark-academia')).toEqual({ vibe: 'dark-academia' });
    expect('error' in requireVibe('wall-art', null)).toBe(true);
    expect('error' in requireVibe('wall-art', 'boho')).toBe(true);
    expect(requireVibe('embroidery', 'japandi')).toEqual({ vibe: null });
    expect(requireVibe('embroidery', undefined)).toEqual({ vibe: null });
  });

  it('renders a stored vibe, and the first vibe for a wall-art row without one', () => {
    expect(orderVibe('woodsy-apothecary')).toBe('woodsy-apothecary');
    expect(orderVibe(null)).toBe('japandi');
  });
});
