import type { Metadata, Viewport } from "next";
import { Space_Grotesk } from "next/font/google";

import { BottomNav } from "@/components/BottomNav";
import { Footer } from "@/components/Chrome";
import { GlobalHeader } from "@/components/GlobalHeader";
import { themeInitScript } from "@/components/ThemeToggle";
import { getManifest } from "@/lib/content";
import { siteConfig } from "@/lib/site-config";

import "./globals.css";

const plausibleDomain = process.env.NEXT_PUBLIC_PLAUSIBLE_DOMAIN;

/**
 * Headings only, self-hosted by next/font and subset to Latin, so there is no
 * request to Google at runtime. Body text stays on the system stack: the
 * checklist has to paint immediately on a phone next to a TV.
 */
const displayFont = Space_Grotesk({
  subsets: ["latin"],
  weight: ["500", "700"],
  display: "swap",
  variable: "--font-space-grotesk",
});

export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.baseUrl),
  // Every page supplies its own complete title.
  title: {
    default: "GTA 6 100% Completion Tracker & Checklist",
    template: "%s",
  },
  applicationName: siteConfig.brand,
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#10131d" },
    { media: "(prefers-color-scheme: light)", color: "#f7f8fb" },
  ],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const manifest = getManifest();

  return (
    // Dark by default; the inline script below applies a saved preference
    // before first paint, which is why hydration warnings are suppressed here.
    <html
      lang="en"
      data-theme="dark"
      className={displayFont.variable}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        {plausibleDomain ? (
          <script
            defer
            data-domain={plausibleDomain}
            src="https://plausible.io/js/script.js"
          />
        ) : null}
      </head>

      <body className="flex min-h-dvh flex-col">
        <GlobalHeader />

        {/* The progress provider lives in app/(tracker)/layout.tsx, not here,
            so /share never reaches a visitor's saved progress.

            No max-width here on purpose: each page picks its own via
            <Container>, since the map and a requirement page want very
            different canvases. See components/Container.tsx. */}
        <main id="main" className="w-full flex-1 px-4 pb-10">
          {children}
        </main>

        <Footer updatedAt={manifest.updatedAt} />

        {/* Fixed, so it sits outside the flex column. The body reserves the
            space it covers — see --bottom-nav-h in globals.css. */}
        <BottomNav />
      </body>
    </html>
  );
}
