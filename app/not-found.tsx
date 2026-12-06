import Link from "next/link";
import type { Metadata } from "next";

import { PATHS, PENDING_PATHS } from "@/lib/paths";
import { ui } from "@/lib/ui";

/**
 * No canonical link here on purpose: a 404 should not nominate itself, or any
 * other page, as the canonical version of a URL that does not exist. `follow`
 * stays on so the links out are still crawled.
 *
 * This is the one page nobody chooses to visit, which is why it was still in
 * English after the rest of the chrome was translated — nothing links to it,
 * so reading the site never shows it. It is reached by every mistyped or
 * retired URL, so it is as much a first impression as the header.
 */
export const metadata: Metadata = {
  title: ui.notFound.title,
  description: `${ui.notFound.heading}. ${ui.notFound.body}`,
  robots: { index: false, follow: true },
};

export default function NotFound() {
  // Paths, not literals: a retired English URL redirects, but a slug that
  // moves again should not leave three dead links on the 404 page itself.
  const ways = [
    { href: PATHS.home, label: ui.nav.sections.overview },
    { href: PENDING_PATHS.search, label: ui.search.label },
    { href: PATHS.completion, label: ui.search.kinds.requirement },
  ];

  return (
    <div className="py-16 text-center">
      <h1 className="text-page-title">{ui.notFound.heading}</h1>
      <p className="mt-2 text-sm text-muted">{ui.notFound.body}</p>

      <nav aria-label={ui.notFound.ariaNav} className="mt-5">
        <ul className="flex flex-wrap justify-center gap-2 text-sm">
          {ways.map((entry) => (
            <li key={entry.href}>
              <Link
                href={entry.href}
                className="row-tap inline-flex items-center rounded border border-line bg-surface px-4 font-medium transition-colors hover:border-accent/50 hover:text-accent"
              >
                {entry.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
