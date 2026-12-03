import { NextRequest, NextResponse } from 'next/server';
import { getOrder, signedOutputUrl, downloadOutput } from '../../../../lib/etsy-listing-kit/orders';
import { PACK_ITEMS, DOWNLOAD_TTL_DAYS, orderProductType } from '../../../../lib/etsy-listing-kit/config';
import type { KitManifest } from '../../../../lib/etsy-listing-kit/kit-fulfillment';

/** Listing-kit orders store a manifest beside the images; upload-era orders don't. */
async function readManifest(orderId: string): Promise<KitManifest | null> {
  try {
    return JSON.parse((await downloadOutput(`${orderId}/manifest.json`)).toString()) as KitManifest;
  } catch {
    return null;
  }
}

export const runtime = 'nodejs';

/**
 * GET /etsy-listing-kit/api/order?order=<id>
 * Returns order status and — only once fulfilled — short-lived signed download
 * URLs for the 6 clean images. No account: possession of the order id (from the
 * paid success URL / email) is the capability.
 */
export async function GET(request: NextRequest) {
  const orderId = request.nextUrl.searchParams.get('order');
  if (!orderId) return NextResponse.json({ error: 'Missing order id.' }, { status: 400 });

  let order;
  try { order = await getOrder(orderId); }
  catch { return NextResponse.json({ error: 'Order lookup unavailable.' }, { status: 500 }); }
  if (!order) return NextResponse.json({ error: 'Order not found.' }, { status: 404 });

  const status = order.status as string;
  if (status !== 'fulfilled' || !order.output_ref) {
    // Listing-kit orders identify themselves pre-fulfillment so the result
    // page can render the GENERATING state (3.4c) with the listing's name.
    if (order.listing_id) {
      return NextResponse.json({ status, isListingKit: true, listingTitle: order.listing_title ?? null });
    }
    return NextResponse.json({ status });
  }

  const ttl = DOWNLOAD_TTL_DAYS * 86400;
  const manifest = order.listing_id ? await readManifest(orderId) : null;
  if (manifest) {
    const sign = (file: string) => signedOutputUrl(`${orderId}/${file}`, ttl);
    const images = await Promise.all(
      [...manifest.images, manifest.template].map(async (item) => ({
        id: item.id,
        label: item.label,
        url: await sign(item.file),
      })),
    );
    // kitText is null when no composer ran — the page says unavailable, honestly.
    return NextResponse.json({ status, images, kitText: manifest.kitText, listingTitle: order.listing_title ?? null });
  }
  const images = await Promise.all(
    PACK_ITEMS[orderProductType(order.product_type)].map(async (item) => ({
      id: item.id,
      label: item.label,
      url: await signedOutputUrl(`${orderId}/${item.id}.jpg`, ttl),
    })),
  );
  return NextResponse.json({ status, images });
}
