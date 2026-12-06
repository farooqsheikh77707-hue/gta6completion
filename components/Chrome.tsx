import Link from "next/link";

import { LogoLockup } from "@/components/Logo";
import { LEGAL_PAGES } from "@/lib/legal";
import { NAV_SECTIONS } from "@/lib/nav";
import { PENDING_PATHS } from "@/lib/paths";
import { formatDate } from "@/lib/seo";
import { fill, ui } from "@/lib/ui";

/**
 * The header moved to components/GlobalHeader.tsx in M2, because marking the
 * active section needs the current path and so has to run on the client. The
 * footer stays a server component: it is pure markup.
 *
 * It used to be three lines of disclaimer and no links at all.
 */
export function Footer({ updatedAt }: { updatedAt: string }) {
  // Only sections with children earn a footer column. The rest are a single
  // link, already one tap away in the header.
  const columns = NAV_SECTIONS.filter((section) => section.children.length > 0);

  return (
    <footer className="mt-12 border-t border-line">
      <div className="mx-auto w-full max-w-wide px-4 py-8">
        {/*
         * Column flow, not a grid.
         *
         * There are five blocks and the grid was four wide, so "Explore"
         * dropped onto a second row by itself with three empty columns
         * beside it. At two columns the same thing happened vertically: the
         * Map block has two links and sat next to Guides, which has five, so
         * grid row alignment left a gap you could park a car in. Both only
         * show up in a screenshot — the markup is identical either way.
         *
         * CSS columns pack the blocks instead of aligning them into rows,
         * and balance the height themselves. `break-inside-avoid` keeps a
         * heading from being orphaned from its links. DOM order is
         * unchanged, so the reading order is still the one that makes sense.
         */}
        <nav
          aria-label={ui.nav.ariaSite}
          className="columns-2 gap-6 sm:columns-3 lg:columns-4"
        >
          {columns.map((section) => (
            <div key={section.id} className="mb-6 break-inside-avoid">
              {/* Not <h2>. These are navigation labels, and as headings they
                  appeared in the outline of every page on the site — four of
                  the Prologue page's seven h2 elements were footer columns,
                  which buries the page's real structure. */}
              <p className="text-xs font-semibold tracking-wide text-ink uppercase">
                {section.label}
              </p>
              <ul className="mt-2 space-y-1.5">
                {section.children.map((child) => (
                  <li key={child.href}>
                    <Link
                      href={child.href}
                      className="text-sm text-muted hover:text-ink hover:underline"
                    >
                      {child.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}

          <div className="mb-6 break-inside-avoid">
            <p className="text-xs font-semibold tracking-wide text-ink uppercase">
              {ui.footer.explore}
            </p>
            <ul className="mt-2 space-y-1.5">
              {[
                { href: PENDING_PATHS.missions, label: ui.nav.links.missions },
                { href: PENDING_PATHS.map, label: ui.nav.links.map },
                { href: PENDING_PATHS.search, label: ui.footer.search },
                { href: PENDING_PATHS.changelog, label: ui.footer.changelog },
              ].map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="text-sm text-muted hover:text-ink hover:underline"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Legal. A site that carries ads has to be able to show a reviewer
              — and a reader — where its policies are, from any page. The
              columns above come from NAV_SECTIONS; these pages are
              deliberately not in the header nav, so they are listed here. */}
          <div className="mb-6 break-inside-avoid">
            <p className="text-xs font-semibold tracking-wide text-ink uppercase">
              {ui.footer.legal}
            </p>
            <ul className="mt-2 space-y-1.5">
              {LEGAL_PAGES.map((page) => (
                <li key={page.path}>
                  <Link
                    href={page.path}
                    className="text-sm text-muted hover:text-ink hover:underline"
                  >
                    {page.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </nav>

        <div className="mt-8 space-y-2 border-t border-line pt-6 text-xs text-muted">
          {/* The mark signs the page off. It is the one place the footer says
              who made this, which is also what the three notes below are
              about. */}
          <LogoLockup
            className="mb-3"
            wordmarkClassName="text-[0.9375rem]"
          />
          {/* Not "verificado": see components/InfoSections.tsx. Nothing here
              has been tested in game by us, and the Spanish must not claim
              more than the English did — "revisadas", not "verificadas". */}
          <p>{fill(ui.footer.reviewed, { date: formatDate(updatedAt) })}</p>

          {/* Required disclaimer. No Rockstar branding, logos or official art. */}
          <p>{ui.footer.disclaimer}</p>

          {/* This used to read "written from our own play", which stopped
              being true the moment we published guides compiled from other
              people's. A false provenance claim is worse than a modest one,
              and it is the kind of thing that destroys trust when a reader
              notices. */}
          <p>{ui.footer.provenance}</p>
        </div>
      </div>
    </footer>
  );
}
