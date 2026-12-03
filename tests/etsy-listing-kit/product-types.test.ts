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

  it('refuses wall art until its scenes ship (PR 2)', () => {
    const r = requireProductType('wall-art');
    expect('error' in r && r.error).toMatch(/isn’t available yet/i);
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
  it('throws for a type with no scenes yet', async () => {
    await expect(generatePack(Buffer.from('x'), 'wall-art')).rejects.toThrow(/wall-art/);
  });
});
