import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { SITE_URL, SITE_NAME, SITE_DESCRIPTION, SITE_TAGLINE } from "@/lib/site";
import { siteGraphLd } from "@/lib/structured-data";
import { OG_IMAGE } from "@/lib/seo";
import JsonLd from "@/components/JsonLd";
import AnalyticsTracker from "@/components/AnalyticsTracker";
import GoogleAnalytics from "@/components/GoogleAnalytics";
import ConsentBanner from "@/components/ConsentBanner";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#2563eb",
  colorScheme: "light",
};

// The fonts are stored in ./fonts, not fetched with next/font/google: a build that has to ask
// Google for them fails now and then (four times in December 2026). These are the Latin files,
// which every page preloads; globals.css adds the ones for letters like Ł or ễ. Next.js wants
// the unicode-range written out in every call. "Stand-in" is what a browser shows until they are
// there (globals.css).
const jakarta = localFont({
  src: "./fonts/plus-jakarta-sans-latin.woff2",
  variable: "--font-jakarta",
  weight: "400 800",
  adjustFontFallback: false,
  fallback: ['"Stand-in"', '"Stand-in Android"'],
  declarations: [
    { prop: "font-family", value: "Plus Jakarta Sans" },
    {
      prop: "unicode-range",
      value:
        "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD",
    },
  ],
});

const geistMono = localFont({
  src: "./fonts/geist-mono-latin.woff2",
  variable: "--font-geist-mono",
  weight: "100 900",
  declarations: [
    { prop: "font-family", value: "Geist Mono" },
    {
      prop: "unicode-range",
      value:
        "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD",
    },
  ],
});

// Distinctive display face for hero headlines (ui-ux-pro-max "Tech Startup"
// pairing). Plus Jakarta Sans stays the body/UI workhorse.
const spaceGrotesk = localFont({
  src: "./fonts/space-grotesk-latin.woff2",
  variable: "--font-space-grotesk",
  weight: "500 700",
  adjustFontFallback: false,
  fallback: ['"Stand-in"', '"Stand-in Android"'],
  declarations: [
    { prop: "font-family", value: "Space Grotesk" },
    {
      prop: "unicode-range",
      value:
        "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD",
    },
  ],
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: `${SITE_NAME} — ${SITE_TAGLINE}`,
    template: `%s | ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  keywords: [
    "VIN check",
    "VIN lookup",
    "vehicle history report",
    "NMVTIS report",
    "salvage title check",
    "free VIN check",
    "car history report",
    "odometer check",
    "stolen car check",
  ],
  alternates: {
    canonical: "/",
  },
  manifest: "/manifest.webmanifest",
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    title: `${SITE_NAME} — ${SITE_TAGLINE}`,
    description: SITE_DESCRIPTION,
    url: SITE_URL,
    locale: "en_US",
    // Fallback preview for any page that doesn't build its own metadata via
    // pageMetadata() (src/lib/seo.ts) — Next.js merges openGraph shallowly.
    images: [{ ...OG_IMAGE, alt: `${SITE_NAME} — ${SITE_TAGLINE}` }],
  },
  twitter: {
    card: "summary_large_image",
    title: `${SITE_NAME} — ${SITE_TAGLINE}`,
    description: SITE_DESCRIPTION,
    images: [OG_IMAGE.url],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
  category: "automotive",
};

// Site-wide identity graph (Organization + WebSite + Service). Pricing in the
// Service offer comes from pricing.ts, so it never goes stale. Page-specific
// schema (FAQPage, HowTo, BreadcrumbList) is added by the individual pages.
function StructuredData() {
  return <JsonLd data={siteGraphLd()} />;
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en-US">
      <body
        className={`${jakarta.variable} ${geistMono.variable} ${spaceGrotesk.variable} antialiased`}
      >
        <StructuredData />
        <GoogleAnalytics />
        <AnalyticsTracker />
        {children}
        <ConsentBanner />
      </body>
    </html>
  );
}
