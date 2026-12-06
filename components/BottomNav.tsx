"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { Icon, type IconName } from "@/components/Icon";
import { cx } from "@/lib/cx";
import { activeSectionId } from "@/lib/nav";
import { PATHS, PENDING_PATHS } from "@/lib/paths";
import { ui } from "@/lib/ui";

/**
 * The mobile bottom bar, first item in the brief's mobile-first list.
 *
 * Why it earns its place rather than duplicating the header: this is a
 * companion you hold in one hand while the game runs on a television. The
 * header's section links are hidden behind a Menu button on phones, so
 * reaching the tracker from a mission page was two taps and a scroll to the
 * top of the document. Here it is one tap, at the bottom of the screen where
 * a thumb already is.
 *
 * Five destinations, matching the brief's "Home, Tracker, Map and Search (or
 * More)" with Missions added — it is the largest section on the site and
 * burying it behind Menu while surfacing Search would be the wrong trade.
 * Everything else stays in the Menu panel, which this does not replace.
 *
 * Three details that matter more than they look:
 *
 *  - `pb-[env(safe-area-inset-bottom)]` keeps the row clear of the iOS home
 *    indicator. Without it the last 34px of the bar is not tappable.
 *  - The body gets bottom padding on mobile (globals.css) so a fixed bar
 *    never covers the end of a page. A checklist whose final item sits under
 *    the navigation is worse than no navigation.
 *  - Labels are always visible. The brief asks for icons not to replace
 *    labels in primary navigation, and an icon-only bar is a guessing game.
 */

type Destination = {
  href: string;
  label: string;
  icon: IconName;
  /** Which nav section counts as "here", so deep pages light the right tab. */
  section: string;
};

/** Exported so a test can check each one is a real route, not a typo. */
export const BOTTOM_NAV: readonly Destination[] = [
  {
    href: PATHS.home,
    label: ui.nav.bottom.home,
    icon: "home",
    section: "overview",
  },
  {
    href: PATHS.completion,
    label: ui.nav.bottom.tracker,
    icon: "trophy",
    section: "tracker",
  },
  {
    href: PENDING_PATHS.missions,
    label: ui.nav.bottom.missions,
    icon: "list",
    section: "missions",
  },
  {
    href: PENDING_PATHS.map,
    label: ui.nav.bottom.map,
    icon: "map",
    section: "map",
  },
  {
    href: PENDING_PATHS.search,
    label: ui.nav.bottom.search,
    icon: "search",
    section: "search",
  },
];

export function BottomNav() {
  const pathname = usePathname() ?? "/";
  const current = activeSectionId(pathname);

  return (
    <nav
      aria-label={ui.nav.ariaMain}
      className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-bg/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-sm md:hidden"
    >
      <ul className="mx-auto flex max-w-content items-stretch">
        {BOTTOM_NAV.map((destination) => {
          // /search has no nav section of its own, so match it on the path.
          const active =
            destination.section === "search"
              ? pathname.startsWith("/search")
              : current === destination.section;

          return (
            <li key={destination.href} className="min-w-0 flex-1">
              <Link
                href={destination.href}
                aria-current={active ? "page" : undefined}
                className={cx(
                  "flex min-h-14 flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-[11px] transition-colors",
                  active ? "text-accent" : "text-muted",
                )}
              >
                <Icon name={destination.icon} className="size-5 shrink-0" />
                <span className="w-full truncate text-center">
                  {destination.label}
                </span>
                {/* The active tab is marked by colour AND by this bar. The
                    design system's rule is that colour is never the only
                    signal; `aria-current` covers assistive tech, this covers
                    anyone who cannot separate pink from grey. */}
                <span
                  aria-hidden="true"
                  className={cx(
                    "block h-0.5 w-6 rounded-full",
                    active ? "bg-accent" : "bg-transparent",
                  )}
                />
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
