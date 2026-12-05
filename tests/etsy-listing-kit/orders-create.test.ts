/**
 * createOrder is the storage boundary for an upload-path order
 * (elk-wall-art-pack 1.10, 1.14): it writes the product type and, for wall
 * art only, the vibe; it leaves the vibe out entirely otherwise, so an
 * embroidery insert never names the column; and it surfaces insert and
 * upload failures rather than returning an order id.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

const state = vi.hoisted(() => ({
  inserted: [] as Record<string, unknown>[],
  updated: [] as Record<string, unknown>[],
  uploads: [] as { path: string; contentType: string }[],
  insertError: null as null | { message: string },
  uploadError: null as null | { message: string },
  /** A database without migration 038: an insert naming traffic_type fails. */
  noTrafficColumn: false,
}));

vi.mock('@/lib/etsy-listing-kit/supabase-admin', () => ({
  createAdminSupabaseClient: () => ({
    from: () => ({
      insert: (row: Record<string, unknown>) => {
        state.inserted.push(row);
        const error = state.insertError
          ?? (state.noTrafficColumn && 'traffic_type' in row
            ? { message: "Could not find the 'traffic_type' column of 'elk_orders' in the schema cache" }
            : null);
        return { select: () => ({ single: async () => (error ? { data: null, error } : { data: { id: 'ord-1' }, error: null }) }) };
      },
      update: (row: Record<string, unknown>) => { state.updated.push(row); return { eq: async () => ({ error: null }) }; },
    }),
    storage: {
      from: () => ({
        upload: async (path: string, _b: Buffer, o: { contentType: string }) => {
          state.uploads.push({ path, contentType: o.contentType });
          return { error: state.uploadError };
        },
      }),
    },
  }),
}));

import { createOrder, createListingOrder } from '@/lib/etsy-listing-kit/orders';

const base = { amountTotal: 300, currency: 'usd' };

beforeEach(() => {
  state.inserted = []; state.updated = []; state.uploads = [];
  state.insertError = null; state.uploadError = null; state.noTrafficColumn = false;
});

describe('createOrder', () => {
  it('stores a wall-art order with its type and vibe, then the design', async () => {
    const id = await createOrder(Buffer.from('x'), 'image/png', { ...base, productType: 'wall-art', vibe: 'dark-academia' });
    expect(id).toBe('ord-1');
    expect(state.inserted[0]).toMatchObject({ product_type: 'wall-art', vibe: 'dark-academia', amount_total: 300, status: 'created' });
    expect(state.uploads).toEqual([{ path: 'ord-1/design.png', contentType: 'image/png' }]);
    expect(state.updated).toEqual([{ input_ref: 'ord-1/design.png' }]);
  });

  it.each([
    ['embroidery with no vibe', { productType: 'embroidery' as const }],
    ['embroidery with a null vibe', { productType: 'embroidery' as const, vibe: null }],
    ['a legacy order with no type', {}],
  ])('leaves the vibe column out for %s', async (_label, o) => {
    await createOrder(Buffer.from('x'), 'image/jpeg', { ...base, ...o });
    expect(state.inserted[0]).not.toHaveProperty('vibe');
    expect(state.uploads[0].path).toBe('ord-1/design.jpg');
  });

  it('throws when the insert fails, and uploads nothing', async () => {
    state.insertError = { message: 'violates check constraint "elk_orders_vibe_check"' };
    await expect(createOrder(Buffer.from('x'), 'image/png', { ...base, productType: 'wall-art', vibe: 'japandi' }))
      .rejects.toThrow(/createOrder failed: .*vibe_check/);
    expect(state.uploads).toHaveLength(0);
  });

  it('throws when the design upload fails, and records no input', async () => {
    state.uploadError = { message: 'bucket not found' };
    await expect(createOrder(Buffer.from('x'), 'image/svg+xml', { ...base, productType: 'embroidery' }))
      .rejects.toThrow(/input upload failed: bucket not found/);
    expect(state.uploads[0].path).toBe('ord-1/design.svg');
    expect(state.updated).toHaveLength(0);
  });
});

// instrument-from-day-one 3.18: the buyer's class is stored on the order, and a
// missing column (038 not applied yet) never blocks a sale.
describe('the order’s traffic class', () => {
  it.each([
    ['createOrder', () => createOrder(Buffer.from('x'), 'image/png', { ...base, productType: 'embroidery', trafficType: 'internal' })],
    ['createListingOrder', () => createListingOrder(7, 'Pet keychain', { ...base, trafficType: 'internal' })],
  ])('%s stores it', async (_label, make) => {
    expect(await make()).toBe('ord-1');
    expect(state.inserted[0]).toMatchObject({ traffic_type: 'internal' });
  });

  it('leaves the column out when there is no class', async () => {
    await createListingOrder(7, 'Pet keychain', { ...base, trafficType: null });
    expect(state.inserted[0]).not.toHaveProperty('traffic_type');
  });

  it('stores the order unlabelled when the database has no traffic_type column yet', async () => {
    state.noTrafficColumn = true;
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(await createOrder(Buffer.from('x'), 'image/png', { ...base, productType: 'embroidery', trafficType: 'visitor' })).toBe('ord-1');
    expect(state.inserted).toHaveLength(2);
    expect(state.inserted[1]).not.toHaveProperty('traffic_type');
    expect(state.uploads).toHaveLength(1);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('traffic_type'));
    warn.mockRestore();
  });

  it('does not retry an unrelated insert failure', async () => {
    state.insertError = { message: 'permission denied' };
    await expect(createListingOrder(7, 'x', { ...base, trafficType: 'visitor' })).rejects.toThrow(/createListingOrder failed: permission denied/);
    expect(state.inserted).toHaveLength(1);
  });
});
