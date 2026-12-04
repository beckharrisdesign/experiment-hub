import type { Metadata } from "next";

/**
 * PDF to calendar is Landing Zone's test surface, not a hub page
 * (openspec/changes/archive/2026-12-04-landing-zone-pdf-to-calendar, design D1).
 *
 * Its own metadata so the search result, a shared link and GA4's page title all
 * say "PDF to calendar", not "BHD Labs". The page is a client component and
 * can't export metadata, so it lives here. Surface tagging is in
 * lib/analytics/ga.ts.
 *
 * Copy is a placeholder until Katy's pass (tasks 4.5).
 */
const TITLE = "PDF to calendar: turn a school calendar PDF into calendar events";
const DESCRIPTION =
  "Upload a school calendar, sports schedule or any PDF with dates. Check the events it finds, then download a .ics file or add them to Google Calendar. Free; your file is never stored.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    type: "website",
    siteName: "PDF to calendar",
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
  },
};

interface PdfToCalendarLayoutProps {
  children: React.ReactNode;
}

export default function PdfToCalendarLayout({ children }: PdfToCalendarLayoutProps) {
  return <>{children}</>;
}
