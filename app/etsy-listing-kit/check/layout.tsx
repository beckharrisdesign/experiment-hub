import type { Metadata } from "next";

/**
 * Not the landing page's canonical, which the segment layout sets: each
 * ?listing=<id> check is its own page, so this one names none.
 */
export const metadata: Metadata = {
  alternates: { canonical: null },
};

export default function EtsyListingKitCheckLayout({ children }: { children: React.ReactNode }) {
  return children;
}
