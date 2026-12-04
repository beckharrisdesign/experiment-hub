import type { Metadata } from "next";

/**
 * Landing Zone's test surface, not a hub page (first change's design D1). Its
 * own metadata so the search result, a shared link and GA4's page title carry
 * the tool's name, not "BHD Labs". The page is a client component and can't
 * export metadata, so it lives here. Surface tagging is in lib/analytics/ga.ts.
 *
 * The name doesn't say "PDF to calendar", since the tool takes screenshots and
 * paste too; the URL keeps "pdf" for this validation run, and the description
 * still mentions PDFs so the page matches that search
 * (landing-zone-screenshot-upload design D9). "Dropzone" is the
 * experiment's name, set by Katy 2026-12-04.
 */
const NAME = "Dropzone";
const TITLE = `${NAME}: turn a school PDF, screenshot or email into calendar events`;
const DESCRIPTION =
  "Turn a school calendar PDF, a screenshot or a pasted email into calendar events. Check the dates it finds, then download a .ics file or add them to Google Calendar. Free; nothing you upload is stored.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    type: "website",
    siteName: NAME,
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
