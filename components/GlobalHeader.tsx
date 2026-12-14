"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useId, useState } from "react";

import { GlobalSearch } from "@/components/GlobalSearch";
import { LogoLockup } from "@/components/Logo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { cx } from "@/lib/cx";
import { NAV_SECTIONS, activeSectionId, isActiveLink } from "@/lib/nav";
import { siteConfig } from "@/lib/site-config";
import { fill, ui } from "@/lib/ui";

/**
 * One header, on every route. There has only ever been one — the thing that
 * changed in M2 is its contents: 13 flat items in a horizontal scroller
 * became six sections with a contextual secondary row.
 *
 * Sticky behaviour, and why only the first row sticks:
 *
 * Three components (Tracker, Requirements, Trophies) each have their own
 * sticky progress header at `top-0`. If this header also stuck at `top-0`
 * they would overlap. So the primary row is a fixed height — `--header-h`,
 * set in globals.css — and those three stick just below it on desktop. The
 * secondary row deliberately does NOT stick: it is contextual, and a
 * two-row sticky header eats too much of a laptop screen.
 *
 * On mobile nothing here is sticky. Vertical space is scarcer than the
 * convenience of a persistent nav, and the progress header is the one worth
 * keeping on screen.
 */
export function GlobalHeader() {
  const pathname = usePathname() ?? "/";
  const [menuOpen, setMenuOpen] = useState(false);
  const menuId = useId();

  const currentId = activeSectionId(pathname);
  const current = NAV_SECTIONS.find((section) => section.id === currentId);
  const secondary = current?.children ?? [];

  // A tap that navigates closes the menu from the click itself rather than by
  // reacting to the new path. Same outcome, no effect, and it still closes
  // when the destination is the page already open.
  const closeMenu = () => setMenuOpen(false);

  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded focus:bg-surface focus:px-3 focus:py-2 focus:text-sm focus:text-ink"
      >
        {ui.common.skipToContent}
      </a>

      <header className="relative z-30 border-b border-line bg-[var(--header-bg)] backdrop-blur-xl backdrop-saturate-150 md:sticky md:top-0">
        <div className="mx-auto flex h-[var(--header-h)] w-full max-w-wide items-center gap-3 px-4">
          {/* The lockup, not the brand string in a bold weight. The display
              face has one weight, so `font-bold` here was asking the browser
              to synthesise one — which thickens the serifs unevenly. */}
          <Link
            href="/"
            className="shrink-0"
            aria-label={fill(ui.nav.ariaHome, { brand: siteConfig.brand })}
          >
            <LogoLockup />
          </Link>

          <nav aria-label={ui.nav.ariaSections} className="hidden min-w-0 md:block">
            <ul className="flex items-center gap-0.5 text-sm">
              {NAV_SECTIONS.map((section) => (
                <li key={section.id}>
                  <Link
                    href={section.href}
                    aria-current={
                      section.id === currentId ? "page" : undefined
                    }
                    className={cx(
                      // The brief asks for the active section in pink. It is
                      // the underline that does the work, not the colour:
                      // pink against grey is the kind of distinction the
                      // design system forbids relying on alone, and
                      // aria-current only helps a screen reader.
                      "row-tap relative flex items-center rounded-lg px-3 font-medium transition-colors",
                      section.id === currentId
                        ? "font-semibold text-ink after:absolute after:inset-x-2.5 after:bottom-1 after:h-[3px] after:rounded-full after:bg-[image:var(--gradient-sunset)] after:shadow-[0_0_12px_var(--glow)] after:content-['']"
                        : "text-muted hover:bg-surface-2 hover:text-ink",
                    )}
                  >
                    {section.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div className="ml-auto flex min-w-0 flex-1 items-center justify-end gap-2">
            <GlobalSearch />
            <ThemeToggle />

            <button
              type="button"
              aria-expanded={menuOpen}
              aria-controls={menuId}
              onClick={() => setMenuOpen((value) => !value)}
              className="row-tap shrink-0 rounded-lg border border-line-strong px-3 text-sm font-medium text-ink md:hidden"
            >
              {menuOpen ? ui.nav.close : ui.nav.menu}
            </button>
          </div>
        </div>
        <div
          aria-hidden="true"
          className="absolute inset-x-0 -bottom-px h-px opacity-70"
          style={{ backgroundImage: "var(--gradient-sunset)" }}
        />
      </header>

      {/* Contextual, and not sticky. Desktop only — on mobile these links
          live in the menu panel, so they are not duplicated. */}
      {secondary.length > 0 ? (
        <div className="hidden border-b border-line bg-surface/80 md:block">
          <nav
            aria-label={fill(ui.nav.ariaSectionPages, {
              section: current?.label ?? "",
            })}
            className="mx-auto w-full max-w-wide px-4"
          >
            <ul className="flex flex-wrap items-center gap-x-1 gap-y-0.5 py-1.5 text-sm">
              {secondary.map((child) => (
                <li key={child.href}>
                  <Link
                    href={child.href}
                    aria-current={
                      isActiveLink(pathname, child.href) ? "page" : undefined
                    }
                    className={cx(
                      "row-tap flex items-center rounded-full px-3 transition-colors",
                      isActiveLink(pathname, child.href)
                        ? "bg-accent/15 font-medium text-accent"
                        : "text-muted hover:bg-surface-2 hover:text-ink",
                    )}
                  >
                    {child.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      ) : null}

      {/* Mobile panel: every section and every child, so nothing is reachable
          only on desktop. */}
      <div
        id={menuId}
        hidden={!menuOpen}
        className="border-b border-line bg-surface md:hidden"
      >
        <nav aria-label={ui.nav.ariaAllSections} className="px-4 py-2">
          <ul className="space-y-1">
            {NAV_SECTIONS.map((section) => (
              <li key={section.id}>
                <Link
                  href={section.href}
                  onClick={closeMenu}
                  aria-current={section.id === currentId ? "page" : undefined}
                  className={cx(
                    "row-tap flex items-center rounded px-2 font-medium",
                    section.id === currentId
                      ? "bg-surface-2 text-ink"
                      : "text-ink",
                  )}
                >
                  {section.label}
                </Link>

                {section.children.length > 0 ? (
                  <ul className="mt-0.5 mb-1 ml-3 border-l border-line pl-2">
                    {section.children.map((child) => (
                      <li key={child.href}>
                        <Link
                          href={child.href}
                          onClick={closeMenu}
                          aria-current={
                            isActiveLink(pathname, child.href)
                              ? "page"
                              : undefined
                          }
                          className={cx(
                            "row-tap flex items-center rounded px-2 text-sm",
                            isActiveLink(pathname, child.href)
                              ? "text-accent"
                              : "text-muted",
                          )}
                        >
                          {child.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </>
  );
}
