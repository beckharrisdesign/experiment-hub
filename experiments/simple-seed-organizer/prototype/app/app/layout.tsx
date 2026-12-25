import type { Metadata, Viewport } from "next";
import { Fraunces } from "next/font/google";
import Script from "next/script";
import "./globals.css";
import { AuthProvider } from "@/lib/auth-context";
import { AppShell } from "@/components/AppShell";
import { AnalyticsTag } from "@/components/AnalyticsTag";
import { AW_ID } from "@/lib/analytics";
import { getSiteUrl } from "@/lib/site-url";

// Served from our own site. `opsz` lets the letters adjust to their size, as on
// Peace Love & Compost.
const fraunces = Fraunces({
  subsets: ["latin"],
  axes: ["opsz"],
  variable: "--font-fraunces",
});

const GA_ID = process.env.NEXT_PUBLIC_GOOGLE_ANALYTICS_ID;
const siteUrl = getSiteUrl();

export const metadata: Metadata = {
  title: {
    default: "Simple Seed Organizer",
    template: "%s | Simple Seed Organizer",
  },
  description:
    "The simplest way to track your seed collection. Know what you own, what's still viable, and avoid rebuying seeds you already have.",
  keywords: [
    "seed organizer",
    "seed inventory",
    "seed tracker",
    "home gardening",
    "seed collection",
  ],
  metadataBase: new URL(siteUrl),
  openGraph: {
    type: "website",
    siteName: "Simple Seed Organizer",
    title: "Simple Seed Organizer",
    description:
      "The simplest way to track your seed collection. Know what you own, what's still viable, and avoid rebuying seeds you already have.",
    url: siteUrl,
  },
  twitter: {
    card: "summary",
    title: "Simple Seed Organizer",
    description:
      "The simplest way to track your seed collection. Know what you own, what's still viable, and avoid rebuying seeds you already have.",
  },
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Seed Organizer",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // Matches the header on the signed-out pages.
  themeColor: "#000000",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={fraunces.variable}>
      <body>
        <Script
          src={`https://www.googletagmanager.com/gtag/js?id=${AW_ID}`}
          strategy="afterInteractive"
        />
        <AnalyticsTag gaId={GA_ID} />
        <AuthProvider>
          <AppShell>
            <div id="app-container" className="flex-1 flex flex-col">
              {children}
            </div>
          </AppShell>
        </AuthProvider>
      </body>
    </html>
  );
}
