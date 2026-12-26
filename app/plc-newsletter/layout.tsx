import type { Metadata, Viewport } from "next";
import { BotIdClient } from "botid/client";
import { SITE_NAME } from "@/lib/plc-newsletter/brand";
import { SEND_PATH } from "@/lib/plc-newsletter/config";
import "./plc-theme.css";

/**
 * Peace Love & Compost's newsletter signup (openspec/changes/plc-newsletter-resend),
 * served at news.peaceloveandcompost.com (lib/own-hosts.ts). The blog's look
 * comes from the brand preset in plc-theme.css. The bot check loads on these
 * pages only, and watches the one request that sends email.
 */
export const metadata: Metadata = {
  title: SITE_NAME,
  description: "Garden emails for Central Texas, about once a week.",
  robots: { index: false, follow: false },
  // The hub's icon isn't the blog's, and the blog's isn't ours to copy here (lib/plc-newsletter/brand.ts).
  icons: { icon: "data:," },
  openGraph: { title: SITE_NAME, description: "Garden emails for Central Texas, about once a week." },
};

export const viewport: Viewport = { themeColor: "#000000" };

interface PlcNewsletterLayoutProps {
  children: React.ReactNode;
}

export default function PlcNewsletterLayout({ children }: PlcNewsletterLayoutProps) {
  return (
    <div data-brand="plc">
      <BotIdClient protect={[{ path: SEND_PATH, method: "POST" }]} />
      {children}
    </div>
  );
}
