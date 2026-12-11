import type { Metadata } from 'next';

/**
 * The listing copilot (openspec/changes/elk-listing-copilot). Hidden from
 * search and linked from nowhere until PR 2 hands the confirmed fields to the
 * text writer, so no stranger reaches a page that ends at "saved".
 */
export const metadata: Metadata = {
  title: 'Listing copilot · Etsy Listing Kit',
  description: 'Show it your product photos. It says what it sees, and you check it before anything is written.',
  robots: { index: false, follow: false },
};

export default function CopilotLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
