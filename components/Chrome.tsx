import Link from "next/link";

import { ThemeToggle } from "@/components/ThemeToggle";
import { formatDate } from "@/lib/seo";
import { siteConfig } from "@/lib/site-config";

const NAV = [
  { href: "/", label: "Overview" },
  { href: "/search", label: "Search" },
  { href: "/gta-6-100-percent-completion", label: "100% requirements" },
  { href: "/what-next", label: "What next?" },
  { href: "/stuck-at-99", label: "Stuck at 99%?" },
  { href: "/missions", label: "Missions" },
  { href: "/missables", label: "Missables" },
  { href: "/collectibles", label: "Collectibles" },
  { href: "/catalogue", label: "Catalogue" },
  { href: "/activities", label: "Activities" },
  { href: "/trophies", label: "Trophies" },
  { href: "/map", label: "Map" },
  { href: "/how-it-works", label: "How it works" },
] as const;

/** Deliberately not sticky: the progress header owns the top of the screen. */
export function Nav() {
  return (
    <header className="border-b border-line">
      <div className="mx-auto flex max-w-reading items-center gap-3 px-4 py-3">
        <Link href="/" className="shrink-0 font-semibold tracking-tight">
          {siteConfig.brand}
        </Link>

        <nav aria-label="Sections" className="min-w-0 flex-1">
          <ul className="flex gap-1 overflow-x-auto text-sm">
            {NAV.map((entry) => (
              <li key={entry.href}>
                <Link
                  href={entry.href}
                  className="row-tap flex items-center rounded px-2.5 text-muted transition-colors hover:bg-surface-2 hover:text-ink"
                >
                  {entry.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <ThemeToggle />
      </div>
    </header>
  );
}

export function Footer({ updatedAt }: { updatedAt: string }) {
  return (
    <footer className="mt-12 border-t border-line">
      <div className="mx-auto max-w-reading space-y-2 px-4 py-6 text-xs text-muted">
        <p>Content last verified {formatDate(updatedAt)}.</p>

        {/* Required disclaimer. No Rockstar branding, logos or official art. */}
        <p>{siteConfig.disclaimer}</p>

        <p>
          All item names, hints and notes here are written from our own play.
          No leaked or datamined content.
        </p>
      </div>
    </footer>
  );
}
