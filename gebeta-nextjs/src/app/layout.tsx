import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import { Providers } from "./providers";

export const dynamic = "force-dynamic";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#42104F",
};

const SITE_URL = (process.env.NEXT_PUBLIC_APP_URL || "https://gebetamarket.vercel.app").replace(/\/+$/, "");

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Gebeta | Ethiopian Food & Drinks Marketplace",
    template: "%s | Gebeta",
  },
  description:
    "Discover and shop food, groceries, coffee, juices, and drinks through Gebeta, an online Ethiopian food marketplace connecting customers with local stores in Addis Ababa.",
  keywords: [
    "Gebeta",
    "Gebeta Ethiopia",
    "Gebeta Food Marketplace",
    "Ethiopian food marketplace",
    "order food online Ethiopia",
    "buy drinks online Ethiopia",
    "online food ordering Addis Ababa",
    "food delivery marketplace Ethiopia",
  ],
  authors: [{ name: "Gebeta" }],
  alternates: {
    canonical: "/",
  },
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [{ url: "/favicon.svg", type: "image/svg+xml" }],
    apple: "/gebeta-app-icon.svg",
  },
  openGraph: {
    title: "Gebeta | Ethiopian Food & Drinks Marketplace",
    description:
      "One online marketplace for local Ethiopian food, drinks, and delivery across Addis Ababa.",
    url: SITE_URL,
    siteName: "Gebeta",
    locale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Gebeta | Ethiopian Food & Drinks Marketplace",
    description:
      "Discover and order food, groceries, and drinks from local Addis Ababa stores on Gebeta.",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  ...(process.env.GOOGLE_SITE_VERIFICATION
    ? { verification: { google: process.env.GOOGLE_SITE_VERIFICATION } }
    : {}),
};

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": `${SITE_URL}/#organization`,
      name: "Gebeta",
      url: SITE_URL,
      logo: `${SITE_URL}/gebeta-app-icon.svg`,
      description:
        "Ethiopian food and drinks marketplace connecting customers with local restaurants, cafes, and stores in Addis Ababa.",
    },
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      url: SITE_URL,
      name: "Gebeta Food Marketplace",
      publisher: { "@id": `${SITE_URL}/#organization` },
      inLanguage: "en",
    },
  ],
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link
          rel="preload"
          href="/assets/dm-sans-latin.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
        <link
          rel="preload"
          href="/assets/manrope-latin.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </head>
      <body suppressHydrationWarning>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
