/**
 * elk-wall-art-pack 3.6: fulfillment builds the pack for the type stored on
 * the order row, never a guess. Null (pre-036 upload rows) stays embroidery.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

const { order, generatePack, trackPurchaseServer, trackServerEvent } = vi.hoisted(() => ({
  order: { current: {} as Record<string, unknown> },
  generatePack: vi.fn(),
  trackPurchaseServer: vi.fn(),
  trackServerEvent: vi.fn(),
}));

vi.mock('@/lib/etsy-listing-kit/supabase-admin', () => ({
  createAdminSupabaseClient: () => ({
    from: () => ({
      select: () => ({ eq: () => ({ single: () => Promise.resolve({ data: order.current }) }) }),
      update: () => ({ eq: () => Promise.resolve({ data: null, error: null }) }),
    }),
  }),
}));
vi.mock('@/lib/etsy-listing-kit/orders', () => ({
  downloadInput: vi.fn().mockResolvedValue(Buffer.from('design')),
  storeOutput: vi.fn().mockResolvedValue(undefined),
}));
vi.mock('@/lib/etsy-listing-kit/generator', () => ({ generatePack }));
vi.mock('@/lib/etsy-listing-kit/analytics', () => ({ trackPurchaseServer, trackServerEvent }));
// The listing (evaluation) path, for generation_completed.
vi.mock('@/lib/etsy-listing-kit/listing-fetch', () => ({
  fetchListingRaw: vi.fn().mockResolvedValue({ listing_id: 7, title: 'Pet keychain', images: [{}] }),
  fetchListingPhotos: vi.fn().mockResolvedValue([Buffer.from('photo')]),
}));
vi.mock('@/lib/etsy-listing-kit/kit-fulfillment', () => ({
  generateListingKit: vi.fn().mockResolvedValue({
    images: [{ id: 'hero', buffer: Buffer.from('i') }],
    template: { id: 'template', buffer: Buffer.from('t') },
    kitText: null,
    brief: { wordingThin: false },
  }),
  buildManifest: vi.fn().mockReturnValue({}),
}));
vi.mock('@/lib/etsy-listing-kit/composer', () => ({ composerFromEnv: () => null }));
vi.mock('@/lib/etsy-listing-kit/email', () => ({ sendResultEmail: vi.fn() }));

import { fulfillOrder } from '@/lib/etsy-listing-kit/fulfillment';

beforeEach(() => {
  trackPurchaseServer.mockReset();
  trackServerEvent.mockReset();
  generatePack.mockReset().mockResolvedValue([
    { id: 'flat', label: 'Hoop on linen', clean: Buffer.from('c'), watermarked: Buffer.from('w') },
  ]);
});

function row(product_type: string | null, vibe: string | null = null) {
  order.current = { id: 'o1', status: 'paid', input_ref: 'o1/design.png', product_type, vibe, amount_total: 300, currency: 'usd' };
}

describe('fulfillOrder uses the order’s product type', () => {
  it.each([
    ['embroidery', 'embroidery'],
    ['wall-art', 'wall-art'],
    [null, 'embroidery'],
  ])('product_type %s → generatePack(…, %s)', async (stored, expected) => {
    row(stored);
    await fulfillOrder('o1');
    expect(generatePack).toHaveBeenCalledWith(expect.any(Buffer), expected, expect.anything());
  });

  // elk-wall-art-pack: "Order keeps its vibe"
  it.each([
    ['dark-academia', 'dark-academia'],
    ['woodsy-apothecary', 'woodsy-apothecary'],
    [null, 'japandi'],
  ])('wall-art vibe %s → renders %s', async (stored, expected) => {
    row('wall-art', stored);
    await fulfillOrder('o1');
    expect(generatePack).toHaveBeenCalledWith(expect.any(Buffer), 'wall-art', { vibe: expected });
  });

  it('passes no vibe for embroidery, whatever the row holds', async () => {
    row('embroidery', 'japandi');
    await fulfillOrder('o1');
    expect(generatePack).toHaveBeenCalledWith(expect.any(Buffer), 'embroidery', { vibe: null });
  });
});

// instrument-from-day-one 3.18: the buyer's class, stored at checkout, rides
// on the server-side events. A pre-038 order has none and passes none.
describe('fulfillOrder passes the order’s traffic class to its server events', () => {
  it.each(['visitor', 'internal', null])('upload order with traffic_type %s → purchase carries it', async (traffic_type) => {
    order.current = { id: 'o1', status: 'paid', input_ref: 'o1/design.png', product_type: 'embroidery', amount_total: 300, currency: 'usd', traffic_type };
    await fulfillOrder('o1');
    expect(trackPurchaseServer).toHaveBeenCalledWith(expect.objectContaining({ id: 'o1', traffic_type }));
  });

  it.each(['visitor', 'internal', null])('listing order with traffic_type %s → generation_completed and purchase carry it', async (traffic_type) => {
    order.current = { id: 'o2', status: 'paid', listing_id: 7, amount_total: 300, currency: 'usd', traffic_type };
    await fulfillOrder('o2');
    expect(trackServerEvent).toHaveBeenCalledWith('o2', 'generation_completed', expect.any(Object), traffic_type);
    expect(trackPurchaseServer).toHaveBeenCalledWith(expect.objectContaining({ id: 'o2', traffic_type }));
  });
});
