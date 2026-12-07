import type { Metadata, Viewport } from "next";
import { Inter, Instrument_Serif, JetBrains_Mono } from "next/font/google";

import { BottomNav } from "@/components/BottomNav";
import { Footer } from "@/components/Chrome";
import { GlobalHeader } from "@/components/GlobalHeader";
import { JsonLd } from "@/components/JsonLd";
import { themeInitScript } from "@/components/ThemeToggle";
import { getManifest } from "@/lib/content";
import { HTML_LANG } from "@/lib/locale";
import { siteConfig } from "@/lib/site-config";
import { siteGraphJsonLd } from "@/lib/structured-data";

import "./globals.css";

const plausibleDomain = process.env.NEXT_PUBLIC_PLAUSIBLE_DOMAIN;

/*
 * Three faces, all self-hosted by next/font and subset to Latin, so nothing
 * here makes a runtime request to Google. See globals.css for which face does
 * which job.
 *
 * Why body text now pays for a webfont, having previously stayed on the
 * system stack: next/font emits a preloaded, same-origin, subset woff2, so the
 * cost is one render-blocking file from this domain rather than a round trip
 * to someone else's. Against that, headings in a serif over body text in
 * Segoe UI on Windows and -apple-system on a Mac meant the site had a
 * different voice on every machine, which is the opposite of what a design
 * system is for.
 */
const displayFont = Instrument_Serif({
  subsets: ["latin"],
  weight: ["400"], // the family ships one weight; see globals.css
  style: ["normal", "italic"],
  display: "swap",
  variable: "--font-instrument-serif",
});

const bodyFont = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-inter",
});

/* Figures only — counts, percentages, table columns. */
const monoFont = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "700"],
  display: "swap",
  variable: "--font-jetbrains-mono",
});

export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.baseUrl),
  // Every page supplies its own complete title. This default only shows if a
  // page forgets to, which tests/seo.test.ts does not allow.
  title: {
    default: "GTA 6: rastreador y lista del 100%",
    template: "%s",
  },
  applicationName: siteConfig.brand,
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // Literal hex because a manifest cannot read a custom property. Kept in step
  // with --bg in both themes by tests/contrast.test.ts.
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#0d0d10" },
    { media: "(prefers-color-scheme: light)", color: "#faf8f3" },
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
      lang={HTML_LANG}
      data-theme="dark"
      className={`${displayFont.variable} ${bodyFont.variable} ${monoFont.variable}`}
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

        {/*
          The site-wide entity nodes: the WebSite, who publishes it, and the
          game the whole thing is about.

          Here rather than in each page because they are byte-identical on all
          774 of them, and because a node defined in one place cannot drift
          from itself. Each page then emits only its own WebPage node, which
          points back at these by @id — that reference is what turns a pile of
          valid-but-unrelated scripts into one graph.
        */}
        <JsonLd data={siteGraphJsonLd()} />

        {/* Fixed, so it sits outside the flex column. The body reserves the
            space it covers — see --bottom-nav-h in globals.css. */}
        <BottomNav />
      </body>
    </html>
  );
}
