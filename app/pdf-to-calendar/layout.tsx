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
 * (landing-zone-screenshot-upload design D9). "Dates to calendar" is a working
 * title until Katy's copy pass (tasks 4.5).
 */
const NAME = "Dates to calendar";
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

export default function PdfToCalendarLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
