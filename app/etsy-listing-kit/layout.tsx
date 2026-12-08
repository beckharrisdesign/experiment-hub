import type { Metadata } from "next";

/**
 * Etsy Listing Kit is its own product surface, not a hub page.
 *
 * Without this segment layout it inherits the root "BHD Labs — Manage product
 * experiments from idea to prototype" metadata, which is wrong three ways:
 *  1. it misdescribes the product to visitors arriving cold from a Google ad,
 *  2. it renders the wrong OG/Twitter card whenever the link is shared, and
 *  3. GA4 reads `document.title`, so every ELK pageview reported as "BHD Labs".
 *
 * The landing page itself is a client component and cannot export metadata, so
 * it lives here. Surface tagging for analytics is in lib/analytics/ga.ts.
 */
export const metadata: Metadata = {
  title: "Etsy Listing Kit: six listing photos from one design file",
  // Its official address: the Search Console property, where labs /etsy-listing-kit
  // redirects on production (lib/own-hosts.ts). Pages under it set their own.
  alternates: { canonical: "https://listingkit.beckharrisdesign.com/" },
  description:
    "Upload one design file and get six styled, 2000px Etsy listing photos. See every image before you pay. $3, one time, no subscription.",
  openGraph: {
    title: "Etsy Listing Kit: six listing photos from one design file",
    description:
      "Six styled, Etsy-ready listing photos from one design file. See every image before you pay. $3, one time.",
    type: "website",
    siteName: "Etsy Listing Kit",
  },
  twitter: {
    card: "summary_large_image",
    title: "Etsy Listing Kit: six listing photos from one design file",
    description:
      "Six styled, Etsy-ready listing photos from one design file. See every image before you pay. $3, one time.",
  },
};

interface EtsyListingKitLayoutProps {
  children: React.ReactNode;
}

export default function EtsyListingKitLayout({
  children,
}: EtsyListingKitLayoutProps) {
  return <>{children}</>;
}
