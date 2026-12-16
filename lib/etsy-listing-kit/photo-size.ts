/**
 * The Etsy photo-size page (openspec/changes/elk-photo-size-page): its figures
 * as data, each pinned to the Etsy page that states it, and the helpers the
 * page and the search files share.
 *
 * The figures come from design decision 2's reading of both Etsy pages
 * (2026-12-15). A changed figure means an edit here and a new SOURCES_READ_ON,
 * never a silent mismatch: the page shows the date.
 *
 * Relative imports only: lib/search-files.ts imports this, and middleware.ts
 * imports that (see the top of middleware.ts).
 */
import type { Metadata } from "next";
import { ELK_HOST, OWN_HOSTS } from "../own-hosts";
import type { ProductType } from "./config";

/** The day both Etsy pages were last read for these figures (ISO date). */
export const SOURCES_READ_ON = "2026-12-15";

export interface EtsySource {
  url: string;
  title: string;
  /** What the page says, in the page's own terms. */
  points: readonly string[];
}

export const ETSY_HELP: EtsySource = {
  url: "https://help.etsy.com/hc/en-us/articles/115015663347-Requirements-and-Best-Practices-for-Images-in-Your-Etsy-Shop",
  title: "Etsy Help: Requirements and Best Practices for Images",
  points: [
    "At least 2000px wide and 2000px high",
    "First photo at least 635px, landscape or square",
    "Avoid square crops",
    "Over 1 MB may not finish uploading",
  ],
};

export const ETSY_ANNOUNCEMENT: EtsySource = {
  url: "https://community.etsy.com/t5/Announcements/We-re-making-updates-to-size-and-ratio-for-listing-images/m-p/142858294",
  title: "Etsy announcement, 2023: size and ratio for listing images",
  points: [
    "2000px on the shortest side",
    "72 PPI",
    "Shop Home shows listings square",
  ],
};

/** Both sources, side by side on the page. */
export const SOURCES = [ETSY_HELP, ETSY_ANNOUNCEMENT] as const;

export interface AnswerRow {
  label: string;
  text: string;
  /** The Etsy page that states this figure. */
  source: string;
}

/** The four figures, in page order (spec: the answer shows above the fold). */
export const ANSWER_ROWS: readonly AnswerRow[] = [
  {
    label: "Size",
    text: "2000px or more on the shortest side.",
    source: ETSY_ANNOUNCEMENT.url,
  },
  {
    label: "First photo",
    text: "At least 635px wide. Landscape or square shows best in search.",
    source: ETSY_HELP.url,
  },
  {
    label: "Files",
    text: "JPG, PNG, GIF, SVG or HEIC. Files over 1 MB may not finish uploading.",
    source: ETSY_HELP.url,
  },
  {
    label: "Thumbnails",
    text: "Etsy crops thumbnails to square, portrait or landscape, depending on where they show. Leave room around your subject.",
    source: ETSY_HELP.url,
  },
];

/** The page's headline, and the ad's (outcome: they match). */
export const HEADLINE =
  "Etsy listing photos: at least 2000px on the shortest side";

export const DISAGREEMENT =
  "The help article says to avoid square crops. Shop Home shows every listing square. Keep your subject in the middle so it survives either.";

/** Banner and logo sizes, for completeness only: the ads leave them out. */
export const OTHER_SIZES =
  "Other Etsy sizes: shop banner 1600 × 400 (at least 1200 × 300) · mini banner 1600 × 213";

export type SellerTypeId = "prints" | "embroidery" | "photographed";

export interface SellerType {
  id: SellerTypeId;
  label: string;
  /** The kit type the offer presets, or null when the kit can't serve them. */
  productType: ProductType | null;
  /** The offer's heading (design decision 3: worded per choice). */
  offerHeading: string | null;
}

export const SELLER_TYPES: readonly SellerType[] = [
  {
    id: "prints",
    label: "Prints or wall art",
    productType: "wall-art",
    offerHeading: "Six 2000px listing images from your print file",
  },
  {
    id: "embroidery",
    label: "Embroidery",
    productType: "embroidery",
    offerHeading: "Six 2000px listing images from your embroidery design",
  },
  {
    id: "photographed",
    label: "Something I photograph",
    productType: null,
    offerHeading: null,
  },
];

export function sellerType(id: SellerTypeId): SellerType {
  const found = SELLER_TYPES.find((s) => s.id === id);
  if (!found) throw new Error(`Unknown seller type: ${id}`);
  return found;
}

const KIT = OWN_HOSTS.find((own) => own.host === ELK_HOST);

/**
 * The kit with a type preset, as a same-tab link. On the kit's own host its
 * root is the kit; anywhere else (the hub, previews, local dev) it sits under
 * its labs path.
 */
export function kitHref(type: ProductType, hostname: string): string {
  const onKitHost = KIT?.serves.includes(hostname) ?? false;
  return `${onKitHost ? "/" : `${KIT?.prefix ?? "/etsy-listing-kit"}`}?type=${type}`;
}

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

/** "2026-12-15" → "15 Dec 2026", the same in every time zone. */
export function formatReadOn(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

/** The page's own address: the kit host serves it at its root. */
export const PHOTO_SIZE_URL = `https://${ELK_HOST}/etsy-photo-size`;

const TITLE = "Etsy listing photo size: 2000px on the shortest side";
const DESCRIPTION =
  "What size Etsy wants your listing photos: 2000px on the shortest side, a 635px first photo, the file types and the 1 MB limit, from Etsy’s own pages.";

/**
 * The page's metadata. While it is open it is indexable at its own address
 * (the kit layout's canonical points at the kit's front door, so it is set
 * here); closed by burst 4's decision rule, it serves noindex.
 */
export function photoSizeMetadata(open: boolean): Metadata {
  return {
    title: TITLE,
    description: DESCRIPTION,
    alternates: { canonical: PHOTO_SIZE_URL },
    openGraph: {
      title: TITLE,
      description: DESCRIPTION,
      type: "article",
      siteName: "Etsy Listing Kit",
      url: PHOTO_SIZE_URL,
    },
    twitter: { card: "summary", title: TITLE, description: DESCRIPTION },
    ...(open ? {} : { robots: { index: false, follow: true } }),
  };
}
