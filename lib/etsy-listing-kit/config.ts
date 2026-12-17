/**
 * Etsy Listing Kit — single source of truth for experiment identity, price,
 * and the revenue acceptance target. Versioned + auditable: change the target
 * here (in git), not in the database or ad hoc.
 *
 * See docs/REVENUE_MODEL.md and openspec/changes/etsy-listing-kit/.
 */

export const EXPERIMENT_ID = 'etsy-listing-kit' as const;

/** Fixed one-time price, in minor units (cents). $3.00. Reviewable (REVIEW_QUEUE #3). */
export const PRICE_CENTS = 300;
export const CURRENCY = 'usd' as const;

/**
 * Product types (change elk-wall-art-pack, spec kit-product-types). A seller
 * picks one before uploading; preview and checkout require it, and the order
 * row stores it (`elk_orders.product_type`, migration 036).
 */
export const PRODUCT_TYPES = ['embroidery', 'wall-art'] as const;
export type ProductType = (typeof PRODUCT_TYPES)[number];

/**
 * Types the generator can build today. Preview and checkout refuse a known
 * type that isn't here, so no one can pay for a pack that can't be made.
 * Wall art joins in PR 2, once its scenes exist.
 */
export const AVAILABLE_PRODUCT_TYPES: readonly ProductType[] = ['embroidery', 'wall-art'];

/**
 * Wall-art vibes (design decision 11): each is a room style with its own full
 * template set in assets/mockups/wall-art/<vibe>/. The first is preselected on
 * the page. A wall-art preview and checkout carry one; the order row stores it
 * (`elk_orders.vibe`, migration 037).
 */
export const VIBES = ['japandi', 'dark-academia', 'woodsy-apothecary'] as const;
export type Vibe = (typeof VIBES)[number];
export const VIBE_LABELS: Record<Vibe, string> = {
  japandi: 'Japandi',
  'dark-academia': 'Dark academia',
  'woodsy-apothecary': 'Woodsy apothecary',
};

/** A vibe from untrusted input, or null if unknown. */
export function parseVibe(value: unknown): Vibe | null {
  return typeof value === 'string' && (VIBES as readonly string[]).includes(value) ? (value as Vibe) : null;
}

/**
 * The vibe a request carries for its type. Wall art needs a known vibe;
 * embroidery has none, and any vibe sent with it is ignored.
 */
export function requireVibe(type: ProductType, value: unknown): { vibe: Vibe | null } | { error: string } {
  if (type !== 'wall-art') return { vibe: null };
  const vibe = parseVibe(value);
  return vibe ? { vibe } : { error: 'Choose a room style for your wall-art photos.' };
}

/** The vibe a stored wall-art order renders in; a missing one falls back to the first. */
export function orderVibe(value: unknown): Vibe {
  return parseVibe(value) ?? VIBES[0];
}

/** A product type from untrusted input (form field, link), or null if unknown. */
export function parseProductType(value: unknown): ProductType | null {
  return typeof value === 'string' && (PRODUCT_TYPES as readonly string[]).includes(value)
    ? (value as ProductType)
    : null;
}

/**
 * The product type a preview or checkout request carries, or the plain error
 * to refuse it with. Missing and unknown types are refused; so is a known type
 * the generator can't build yet, so no one pays for a pack that can't be made.
 */
export function requireProductType(value: unknown): { type: ProductType } | { error: string } {
  const type = parseProductType(value);
  if (!type) return { error: 'Choose what you’re selling first: embroidery or wall art.' };
  if (!AVAILABLE_PRODUCT_TYPES.includes(type)) return { error: 'That product type isn’t available yet.' };
  return { type };
}

/**
 * The Etsy photo-size page (change elk-photo-size-page, task 3.7). Open, it is
 * in the kit's sitemap and indexable. Burst 4's decision rule can close it:
 * set false, and it drops out of the sitemap and serves noindex. The page
 * itself keeps working for anyone with the link.
 */
export const PHOTO_SIZE_PAGE_OPEN = true;

/** Six images per type, all 2000px square (no video/hero/alt-sizes). */
export const PACK_IMAGE_PX = 2000;
export const PACK_ITEMS = {
  embroidery: [
    { id: 'flat', label: 'Hoop on linen' },
    { id: 'framed', label: 'Styled hoop photo' },
    { id: 'in-hoop', label: 'In-hoop mockup' },
    { id: 'scale', label: 'Hoop on terracotta' },
    { id: 'floss', label: 'Hoop with floss' },
    { id: 'sewn', label: 'Stitched preview' },
  ],
  'wall-art': [
    { id: 'wall', label: 'Framed on a wall' },
    { id: 'room', label: 'In a room' },
    { id: 'close-up', label: 'Frame close-up' },
    { id: 'size-guide', label: 'Size guide' },
    { id: 'on-paper', label: 'Print on paper' },
    { id: 'digital', label: 'Digital download card' },
  ],
} as const satisfies Record<ProductType, readonly { id: string; label: string }[]>;

/**
 * The type an existing order is fulfilled, shown and zipped as. Upload-era
 * rows written before migration 036 have null and were all embroidery.
 */
export function orderProductType(value: unknown): ProductType {
  return parseProductType(value) ?? 'embroidery';
}

/**
 * Business acceptance target. Starts RED and only turns green on real, live,
 * post-launch, refund-adjusted Stripe revenue. Never faked. See revenue:test.
 */
export const REVENUE_TARGET = {
  targetCents: 100_00, // $100
  windowDays: 14,
  currency: CURRENCY,
  /**
   * Production launch timestamp (ISO 8601). Revenue only counts AFTER this.
   * Set at go-live (task 6.2). Null until then — revenue:test treats a null
   * launch as "not launched" and counts nothing.
   */
  launchedAt: null as string | null,
  /** Only live-mode payments count toward the real target. */
  requireLivemode: true,
} as const;

/** Signed-download validity for paid buyers (no account). */
export const DOWNLOAD_TTL_DAYS = 7;

/** Upload limits (client + server enforced). */
export const UPLOAD = {
  maxBytes: 20 * 1024 * 1024, // 20 MB
  acceptedMime: ['image/png', 'image/jpeg', 'image/svg+xml'] as const,
};
