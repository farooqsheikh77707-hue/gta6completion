import type { Metadata, Viewport } from "next";
import { Inter, Instrument_Serif, JetBrains_Mono } from "next/font/google";

import { BottomNav } from "@/components/BottomNav";
import { Footer } from "@/components/Chrome";
import { ConsentBanner } from "@/components/ConsentBanner";
import { GlobalHeader } from "@/components/GlobalHeader";
import { JsonLd } from "@/components/JsonLd";
import { themeInitScript } from "@/components/ThemeToggle";
import { consentInitScript, gtmLoaderScript } from "@/lib/consent";
import { getManifest } from "@/lib/content";
import { HTML_LANG } from "@/lib/locale";
import {
  COOKIES_POSSIBLE,
  GTM_CONTAINER_ID,
  GTM_ENABLED,
  siteConfig,
} from "@/lib/site-config";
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

  /*
   * Search Console ownership proof, emitted as
   * <meta name="google-site-verification"> on every page.
   *
   * Hardcoded rather than read from an env var on purpose. The token is not a
   * secret — it is served to every visitor by design — and an env var that is
   * missing in production fails silently: Search Console simply unverifies the
   * property and stops reporting, with nothing in the build to say why. That
   * failure mode already cost a deploy cycle on NEXT_PUBLIC_SITE_URL. A literal
   * cannot go missing.
   *
   * Keep it after the property is verified. Google re-checks periodically and
   * removing the tag can revoke access, taking the sitemap history with it.
   */
  verification: { google: "GI4n2nvVWCyTzRNme029Mk-NFMvl4dluhYFTyyEZcrU" },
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

        {/*
          Consent defaults and the container loader, as ONE inline script.

          One script, not two, and the container is created in code rather than
          written as <script async src>. That is not stylistic. The first
          version did write a JSX async tag here, after the consent script, and
          the built HTML put the container at byte 2376 and the consent
          defaults at 4995: Next hoists async script elements to the top of
          <head>. An async script runs as soon as it has downloaded, so on a
          warm cache the container could have executed before anything denied
          it — while the source read in exactly the right order. Concatenating
          the two into one inline script makes this program order, which no
          build step can rearrange. See lib/consent.ts.

          There is deliberately no <noscript> iframe fallback, which Google's
          stock install includes. That iframe cannot read Consent Mode: with
          scripting off there is nothing to deny with, so it would measure
          exactly the readers who never got asked. Losing the no-JS sliver of
          traffic is the correct trade.
        */}
        {GTM_ENABLED ? (
          <script
            dangerouslySetInnerHTML={{
              __html: consentInitScript + gtmLoaderScript(GTM_CONTAINER_ID),
            }}
          />
        ) : null}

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

        {/*
          Only when something on the page can actually set a cookie. In
          development, and on a preview deployment, GTM does not load, so a
          notice asking permission for cookies would be asking about something
          that is not there — and this site already has one page whose only job
          is to be true about exactly that.
        */}
        {COOKIES_POSSIBLE ? <ConsentBanner /> : null}
      </body>
    </html>
  );
}
