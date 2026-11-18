import type { Metadata, Viewport } from "next";

import { Footer, Nav } from "@/components/Chrome";
import { StorageBanner, UndoToast } from "@/components/Notices";
import { ProgressProvider } from "@/components/ProgressProvider";
import { themeInitScript } from "@/components/ThemeToggle";
import { getManifest } from "@/lib/content";
import { siteConfig } from "@/lib/site-config";

import "./globals.css";

const plausibleDomain = process.env.NEXT_PUBLIC_PLAUSIBLE_DOMAIN;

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
    { media: "(prefers-color-scheme: dark)", color: "#0a0d12" },
    { media: "(prefers-color-scheme: light)", color: "#f6f7f9" },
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
    <html lang="en" data-theme="dark" suppressHydrationWarning>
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
        <ProgressProvider contentVersion={manifest.contentVersion}>
          <StorageBanner />
          <Nav />

          <main className="mx-auto w-full max-w-3xl flex-1 px-4 pb-10">
            {children}
          </main>

          <Footer updatedAt={manifest.updatedAt} />
          <UndoToast />
        </ProgressProvider>
      </body>
    </html>
  );
}
